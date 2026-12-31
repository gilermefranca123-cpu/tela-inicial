// Servidor de jogo dedicado do "Tela Inicial" (versão baixável).
// Salas por código de 5 caracteres, sinalização WebRTC (apresentação dos
// aparelhos; STUN liberado no cliente) e relay WebSocket de reserva em
// conexão permanente. Sem banco: salas vivem na memória (TTL de 1h vazias).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 8080;
const MAX_PLAYERS = 5;
const ROOM_TTL_MS = 60 * 60 * 1000; // sala vazia dura 1h (dá tempo de mandar o código)
const HEARTBEAT_MS = 15000;
const STATE_MIN_INTERVAL_MS = 8; // teto ~125 envios/s por jogador; acima, descarta
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem 0/O/1/I/L

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

const rooms = new Map(); // code -> { code, players: Map<id, player>, emptySince }

function makeCode() {
  let code;
  do {
    code = Array.from({ length: 5 }, () =>
      CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
  } while (rooms.has(code));
  return code;
}

// Aceita o código puro ou a mensagem inteira colada ("entra na sala: ABC12").
function parseCode(raw) {
  if (typeof raw !== 'string') return null;
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, ' ');
  const tokens = clean.split(/\s+/).filter(Boolean).filter((t) => t.length === 5);
  // Mensagem colada tem palavras de 5 letras ("entra na sala: ABC12"):
  // código de verdade quase sempre tem dígito; sem dígito, vale o último.
  const withDigit = tokens.find((t) => /\d/.test(t));
  if (withDigit) return withDigit;
  if (tokens.length) return tokens[tokens.length - 1];
  const joined = clean.replace(/\s/g, '');
  const m = joined.match(/[A-Z0-9]{5}/);
  return m ? m[0] : null;
}

function sanitizePlayer(p, fallbackId) {
  const str = (v, d, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : d);
  return {
    id: str(p && p.id, fallbackId, 64),
    name: str(p && p.name, 'Gregory', 24),
    character: /^personagem-[1-8]$/.test(p && p.character) ? p.character : 'personagem-1',
    hair: ['cabelo-1', 'cabelo-2', 'cabelo-3', 'cabelo-4'].includes(p && p.hair) ? p.hair : 'cabelo-1',
    // Modificações de todos os personagens, 4 opções por item
    // (cliente antigo não manda: fica a original).
    top: ['blusa-1', 'blusa-2', 'blusa-3', 'blusa-4'].includes(p && p.top) ? p.top : 'blusa-1',
    pants: ['calca-1', 'calca-2', 'calca-3', 'calca-4'].includes(p && p.pants) ? p.pants : 'calca-1',
    shoes: ['sapato-1', 'sapato-2', 'sapato-3', 'sapato-4'].includes(p && p.shoes) ? p.shoes : 'sapato-1',
    state: null,
    lastSeq: -1,
    lastStateAt: 0,
    ws: null,
    alive: true,
  };
}

function publicPlayer(p) {
  return { id: p.id, name: p.name, character: p.character, hair: p.hair,
    top: p.top, pants: p.pants, shoes: p.shoes, state: p.state };
}

function send(ws, obj) {
  if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(obj));
}

function broadcast(room, obj, exceptId) {
  for (const p of room.players.values()) {
    if (p.id !== exceptId) send(p.ws, obj);
  }
}

function leaveRoom(player) {
  const room = player.room;
  if (!room) return;
  player.room = null;
  // Só remove se esta conexão ainda é a dona da vaga (reentrada com mesmo id
  // não é derrubada pela saída atrasada da conexão antiga).
  if (room.players.get(player.id) === player) {
    room.players.delete(player.id);
    broadcast(room, { type: 'player-left', id: player.id });
    if (room.players.size === 0) room.emptySince = Date.now();
  }
}

function joinRoom(ws, room, rawPlayer) {
  const player = sanitizePlayer(rawPlayer, 'p-' + Math.random().toString(36).slice(2, 10));
  const existing = room.players.get(player.id);
  if (!existing && room.players.size >= MAX_PLAYERS) {
    send(ws, { type: 'error', error: 'full' });
    return null;
  }
  if (existing && existing.ws && existing.ws !== ws) {
    try { existing.ws.close(4000, 'replaced'); } catch {}
  }
  player.ws = ws;
  player.room = room;
  if (existing) { player.state = existing.state; player.lastSeq = existing.lastSeq; }
  room.players.set(player.id, player);
  room.emptySince = null;
  ws.player = player;
  send(ws, {
    type: 'joined',
    code: room.code,
    selfId: player.id,
    iceServers: ICE_SERVERS,
    players: [...room.players.values()].map(publicPlayer),
  });
  broadcast(room, { type: 'player-joined', player: publicPlayer(player) }, player.id);
  return player;
}

// --- HTTP: serve o pacote instalável (client/) e /health ---
const CLIENT_DIR = path.join(__dirname, '..', 'client');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };

const httpServer = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
  }
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  const rel = urlPath === '/' ? 'index.html' : urlPath.slice(1);
  const file = path.join(CLIENT_DIR, rel);
  if (!file.startsWith(CLIENT_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    // SPA/PWA: rota desconhecida volta pro index (atualização simples ao abrir)
    const index = path.join(CLIENT_DIR, 'index.html');
    res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-cache' });
    return res.end(fs.readFileSync(index));
  }
  const ext = path.extname(file);
  res.writeHead(200, {
    'content-type': MIME[ext] || 'application/octet-stream',
    'cache-control': ext === '.html' || rel === 'sw.js' ? 'no-cache' : 'public, max-age=3600',
  });
  res.end(fs.readFileSync(file));
});

const wss = new WebSocketServer({ server: httpServer });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; if (ws.player) ws.player.alive = true; });

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg.type !== 'string') return;
    const player = ws.player;

    switch (msg.type) {
      case 'create': {
        if (player) leaveRoom(player);
        const room = { code: makeCode(), players: new Map(), emptySince: null };
        rooms.set(room.code, room);
        joinRoom(ws, room, msg.player);
        break;
      }
      case 'join': {
        const code = parseCode(msg.code);
        if (!code) return send(ws, { type: 'error', error: 'bad-code' });
        const room = rooms.get(code);
        if (!room) return send(ws, { type: 'error', error: 'not-found' });
        if (player && player.room !== room) leaveRoom(player);
        joinRoom(ws, room, msg.player);
        break;
      }
      case 'signal': {
        // Apresentação WebRTC: repassa offer/answer/ICE só pra quem está na sala.
        if (!player || !player.room || typeof msg.to !== 'string') return;
        const target = player.room.players.get(msg.to);
        if (target) send(target.ws, { type: 'signal', from: player.id, data: msg.data });
        break;
      }
      case 'state': {
        // Relay de reserva: movimento pela conexão permanente.
        if (!player || !player.room) return;
        const now = Date.now();
        if (now - player.lastStateAt < STATE_MIN_INTERVAL_MS) return;
        const seq = Number(msg.seq);
        if (!Number.isFinite(seq) || seq <= player.lastSeq) return; // atrasado não sobrescreve
        player.lastSeq = seq;
        player.lastStateAt = now;
        // Repassa a pose EXATA que o cliente desenha (índice na folha,
        // espelho, pulo, agachamento): sem isso o outro aparelho só via
        // o personagem parado de frente na reserva.
        const num = (v, a, b, d) => {
          const n = Number(v);
          return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d;
        };
        player.state = {
          seq, sentAt: Number(msg.sentAt) || now,
          x: +msg.x || 0, y: +msg.y || 0,
          poseIdx: Math.round(num(msg.poseIdx, 0, 33, 0)),
          mirror: msg.mirror === -1 ? -1 : 1,
          jumpH: num(msg.jumpH, 0, 1, 0),
          crouchAmt: num(msg.crouchAmt, 0, 1, 0),
          size: num(msg.size, 20, 120, 35),
          character: player.character, hair: player.hair, name: player.name,
          top: player.top, pants: player.pants, shoes: player.shoes,
        };
        broadcast(player.room, { type: 'state', id: player.id, state: player.state }, player.id);
        break;
      }
      case 'identity': {
        // Troca de personagem/cabelo/roupa com a sala ativa.
        if (!player || !player.room) return;
        const clean = sanitizePlayer({ ...player, ...msg.player, id: player.id }, player.id);
        player.name = clean.name; player.character = clean.character; player.hair = clean.hair;
        player.top = clean.top; player.pants = clean.pants; player.shoes = clean.shoes;
        broadcast(player.room, { type: 'player-joined', player: publicPlayer(player) }, player.id);
        break;
      }
      case 'leave':
        if (player) leaveRoom(player);
        break;
      case 'ping':
        send(ws, { type: 'pong', t: msg.t });
        break;
    }
  });

  ws.on('close', () => { if (ws.player) leaveRoom(ws.player); });
  ws.on('error', () => { if (ws.player) leaveRoom(ws.player); });
});

// Heartbeat: conexão morta não segura vaga.
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (room.players.size === 0 && room.emptySince && now - room.emptySince > ROOM_TTL_MS) {
      rooms.delete(code);
    }
  }
}, HEARTBEAT_MS);
heartbeat.unref();

if (require.main === module) {
  httpServer.listen(PORT, () => console.log(`Tela Inicial server on :${PORT}`));
}

module.exports = { httpServer, rooms, parseCode, ICE_SERVERS, MAX_PLAYERS };
