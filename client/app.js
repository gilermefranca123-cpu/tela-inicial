'use strict';
/* Tela Inicial — pacote instalável com a arte final portada do jogo atual.
   Ant bug: folha de poses única por personagem/variante (animar é só mover
   o background-position de um elemento), só o selecionado (e quem está na
   sala) carrega, mapa em imagem única que a câmera só desliza,
   carregamento real conferindo as 34 poses antes de entrar.
   Online: movimento direto entre aparelhos (WebRTC, STUN liberado);
   reserva pelo servidor em conexão permanente (WebSocket).
   Outro personagem: desliza só entre posições reais, nunca passa do ponto. */
const CHARACTERS = [
  { id: 'personagem-1', name: 'Gregory' },
  { id: 'personagem-2', name: 'Jinx' },
  { id: 'personagem-3', name: 'Bartolomeu' },
  { id: 'personagem-4', name: 'Ekko' },
  { id: 'personagem-5', name: 'Miracula' },
];
const HAIRS = ['Preso', 'Curto', 'Solto'];
// Roupas do Gregory: 3 opções por categoria (a 1ª é a original).
// Ant bug: nada de 81 folhas (cabelo x blusa x calça x sapato). Cada
// cabelo x casaco já vem desenhado numa folha base própria (9 bases,
// sem repintar o casaco por cima, que tingia rosto/cabelo); calça e
// sapato variantes são sobreposições derivadas da própria base, só
// abaixo da cintura, compostas UMA vez numa folha única ao carregar.
// O jogo anima sempre uma imagem só.
const CLOTHING = [
  { key: 'top', label: 'Blusa/casaco', options: [['blusa-1', 'Colete'], ['blusa-2', 'Casaco vinho'], ['blusa-3', 'Casaco verde']] },
  { key: 'pants', label: 'Calça', options: [['calca-1', 'Preta'], ['calca-2', 'Marrom'], ['calca-3', 'Azul escura']] },
  { key: 'shoes', label: 'Sapato', options: [['sapato-1', 'Bota preta'], ['sapato-2', 'Bota marrom'], ['sapato-3', 'Bota vinho']] },
];
const outfitOf = (src) => ({
  top: CLOTHING[0].options.some(([id]) => id === src?.top) ? src.top : 'blusa-1',
  pants: CLOTHING[1].options.some(([id]) => id === src?.pants) ? src.pants : 'calca-1',
  shoes: CLOTHING[2].options.some(([id]) => id === src?.shoes) ? src.shoes : 'sapato-1',
});
// Casaco nunca é sobreposição: ele já está desenhado na folha base do
// cabelo x casaco escolhido. Só calça/sapato entram por cima, derivados
// daquela base (alinhamento perfeito, cabeça protegida).
const outfitOverlays = (hair, outfit) => [outfit.pants, outfit.shoes]
  .filter((id) => !id.endsWith('-1'))
  .map((id) => `clothing/gregory-${hair}-${outfit.top}-${id}.webp`);
const outfitName = (key, id) =>
  (CLOTHING.find((c) => c.key === key)?.options.find(([o]) => o === id) || [])[1] || '';
const SHEETS = {
  'personagem-1:cabelo-1': 'character-sheet.webp',
  'personagem-1:cabelo-2': 'character-hair2-sheet.webp',
  'personagem-1:cabelo-3': 'character-hair3-sheet.webp',
  'personagem-2': 'character2-sheet.webp',
  'personagem-3': 'character3-sheet.webp',
  'personagem-4': 'character4-sheet.webp',
  'personagem-5': 'character5-sheet.webp',
};
const THUMBS = {
  'personagem-1:cabelo-1': 'gregory-preso.webp',
  'personagem-1:cabelo-2': 'gregory-curto.webp',
  'personagem-1:cabelo-3': 'gregory-solto.webp',
  'personagem-2': 'jinx.webp',
  'personagem-3': 'bartolomeu.webp',
  'personagem-4': 'ekko.webp',
  'personagem-5': 'miracula.webp',
};
// Folhas/miniaturas desenhadas por cabelo x casaco (blusa-1 é a original).
const HAIR_NAMES = { 'cabelo-1': 'preso', 'cabelo-2': 'curto', 'cabelo-3': 'solto' };
const COAT_NAMES = { 'blusa-2': 'vinho', 'blusa-3': 'verde' };
const sheetFile = (character, hair, outfit) =>
  (character === 'personagem-1' && COAT_NAMES[outfit?.top] && HAIR_NAMES[hair])
    ? `character-hair${hair.slice(-1)}-casaco-${COAT_NAMES[outfit.top]}-sheet.webp`
    : SHEETS[character + ':' + hair] || SHEETS[character] || SHEETS['personagem-1:cabelo-1'];
const thumbFile = (character, hair, outfit) =>
  (character === 'personagem-1' && COAT_NAMES[outfit?.top] && HAIR_NAMES[hair])
    ? `gregory-${HAIR_NAMES[hair]}-casaco-${COAT_NAMES[outfit.top]}.webp`
    : THUMBS[character + ':' + hair] || THUMBS[character] || THUMBS['personagem-1:cabelo-1'];
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Configurações por jogador, guardadas no aparelho (app próprio: liberado).
const store = {
  get(k, d) { try { const v = localStorage.getItem('ti-' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ti-' + k, JSON.stringify(v)); } catch {} },
};
const settings = Object.assign(
  { character: 'personagem-1', hair: 'cabelo-1', top: 'blusa-1', pants: 'calca-1', shoes: 'sapato-1', charSize: 35, speed: 80, joySize: 120,
    crouchSize: 80, jumpSize: 80,
    joy: [0.12, 0.78], crouch: [0.75, 0.82], jump: [0.9, 0.83] },
  store.get('settings', {}));
Object.assign(settings, outfitOf(settings));
settings.charSize = clamp(+settings.charSize || 35, 20, 120);
settings.speed = clamp(+settings.speed || 80, 50, 200);
settings.joySize = clamp(+settings.joySize || 120, 96, 224);
settings.crouchSize = clamp(+settings.crouchSize || 80, 56, 160);
settings.jumpSize = clamp(+settings.jumpSize || 80, 56, 160);
for (const k of ['joy', 'crouch', 'jump']) {
  const p = settings[k];
  settings[k] = [clamp(+p?.[0] || 0.5, 0, 1), clamp(+p?.[1] || 0.5, 0, 1)];
}
const saveSettings = () => store.set('settings', settings);
const myId = store.get('playerId', null) || (() => {
  const id = 'p-' + Math.random().toString(36).slice(2, 12); store.set('playerId', id); return id;
})();
const me = () => CHARACTERS.find((c) => c.id === settings.character) || CHARACTERS[0];

// ---------- geometria (assets.json exportado do jogo; valores de reserva) ----------
const WORLD = { w: 10.4, h: 13.25 };
let COLLIDERS = [];
let assetsReady = null;
function loadAssetsJson() {
  if (!assetsReady) {
    assetsReady = fetch('assets/assets.json').then((r) => {
      if (!r.ok) throw new Error('assets.json ' + r.status);
      return r.json();
    }).then((d) => {
      if (d && d.mapa) {
        WORLD.w = d.mapa.mundo.largura; WORLD.h = d.mapa.mundo.altura;
        COLLIDERS = (d.mapa.colisores || []).map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h }));
      }
      return d;
    }).catch((e) => { assetsReady = null; throw e; });
  }
  return assetsReady;
}

// ---------- carregamento real das imagens (folha/mapa), com progresso ----------
const imageCache = new Map(); // arquivo -> {img, promise}
function loadImage(file, onProgress) {
  const hit = imageCache.get(file);
  if (hit && hit.img) { if (onProgress) onProgress(1); return Promise.resolve(hit.img); }
  if (hit && hit.promise) return hit.promise;
  const entry = { img: null, promise: null };
  entry.promise = (async () => {
    const url = 'assets/' + file;
    let blob = null;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(file + ' ' + res.status);
      const total = +res.headers.get('content-length') || 0;
      if (res.body && total > 0) {
        const reader = res.body.getReader(); const chunks = []; let got = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value); got += value.length;
          if (onProgress) onProgress(Math.min(0.9, got / total * 0.9));
        }
        blob = new Blob(chunks, { type: 'image/webp' });
      } else blob = await res.blob();
    } catch (e) {
      imageCache.delete(file); throw e;
    }
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    try { await img.decode(); } catch { /* decode falhou: onload abaixo decide */ }
    if (!img.naturalWidth) {
      await new Promise((resolve, reject) => {
        img.onload = resolve; img.onerror = () => reject(new Error(file));
        if (img.complete && img.naturalWidth) resolve();
      });
    }
    entry.img = img;
    if (onProgress) onProgress(1);
    return img;
  })();
  imageCache.set(file, entry);
  return entry.promise;
}
// Folha composta (base + roupas escolhidas) guardada por combinação:
// compõe uma vez ao carregar, depois é uma imagem só, como sempre foi.
const composedCache = new Map(); // chave -> {url, promise}
const composedKey = (character, hair, outfit) =>
  [character, hair, outfit.top, outfit.pants, outfit.shoes].join('|');
async function composeSheet(character, hair, outfit, onProgress) {
  const base = sheetFile(character, hair, outfit);
  const overlays = character === 'personagem-1' ? outfitOverlays(hair, outfit) : [];
  if (!overlays.length) {
    await loadImage(base, onProgress);
    return 'assets/' + base;
  }
  const key = composedKey(character, hair, outfit);
  const hit = composedCache.get(key);
  if (hit && hit.url) { if (onProgress) onProgress(1); return hit.url; }
  if (hit && hit.promise) return hit.promise;
  const entry = { url: null, promise: null };
  entry.promise = (async () => {
    const files = [base, ...overlays];
    let done = 0;
    const imgs = await Promise.all(files.map((f) =>
      loadImage(f, (p) => { if (onProgress) onProgress((done + p) / files.length); })
        .then((img) => { done++; if (onProgress) onProgress(done / files.length); return img; })));
    const canvas = document.createElement('canvas');
    canvas.width = imgs[0].naturalWidth; canvas.height = imgs[0].naturalHeight;
    const ctx = canvas.getContext('2d');
    for (const img of imgs) ctx.drawImage(img, 0, 0);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.92));
    if (!blob) throw new Error('compor folha');
    const url = URL.createObjectURL(blob);
    const check = new Image(); check.src = url;
    try { await check.decode(); } catch { /* onload decide abaixo */ }
    if (!check.naturalWidth) throw new Error('folha composta');
    entry.url = url;
    if (onProgress) onProgress(1);
    return url;
  })().catch((e) => { composedCache.delete(key); throw e; });
  composedCache.set(key, entry);
  return entry.promise;
}
// Miniatura composta (avatar/quadradinho/prévia): base do cabelo +
// sobreposições de roupa da miniatura, composta uma vez por combinação.
const thumbCache = new Map();
function composeThumb(hair, outfit) {
  const overlays = outfitOverlays(hair, outfit)
    .map((f) => f.replace('clothing/', 'clothing/thumbs/'));
  if (!overlays.length) return Promise.resolve('assets/thumbs/' + thumbFile('personagem-1', hair, outfit));
  const key = composedKey('personagem-1', hair, outfit);
  if (!thumbCache.has(key)) {
    thumbCache.set(key, (async () => {
      const files = ['thumbs/' + thumbFile('personagem-1', hair, outfit), ...overlays];
      const imgs = await Promise.all(files.map((f) => loadImage(f)));
      const canvas = document.createElement('canvas');
      canvas.width = imgs[0].naturalWidth; canvas.height = imgs[0].naturalHeight;
      const ctx = canvas.getContext('2d');
      for (const img of imgs) ctx.drawImage(img, 0, 0);
      return canvas.toDataURL('image/webp', 0.9);
    })().catch(() => 'assets/thumbs/' + thumbFile('personagem-1', hair, outfit)));
  }
  return thumbCache.get(key);
}
// Aplica a miniatura com a roupa escolhida; mostra a base na hora e troca
// pela composta quando pronta (sem piscar nem ficar vazia).
function applyThumb(img, hair, outfit) {
  const key = composedKey('personagem-1', hair, outfit);
  img.dataset.thumbKey = key;
  img.src = 'assets/thumbs/' + thumbFile('personagem-1', hair, outfit);
  composeThumb(hair, outfit).then((url) => {
    if (img.isConnected && img.dataset.thumbKey === key) img.src = url;
  });
}
// Pré-carrega no menu só o selecionado (+ mapa), reaproveitando o cache.
function preloadSelected() {
  loadAssetsJson().catch(() => {});
  composeSheet(settings.character, settings.hair, outfitOf(settings)).catch(() => {});
  loadImage('casa.webp').catch(() => {});
}

// ---------- poses (folha 6x6, 34 poses; ordem do jogo atual) ----------
const POSES = {
  idleFront: 0,
  walk: { front: [1, 2, 3, 4], side: [5, 6, 7, 8], back: [9, 10, 11, 12] },
  crouchWalk: { front: [14, 15, 16, 15], side: [18, 19, 20, 19], back: [22, 23, 24, 23] },
  crouchIdle: { front: 13, side: 17, back: 21 },
  idle: { front: 0, side: 6, back: 10 },
  jump: { front: [25, 26, 27], side: [28, 29, 30], back: [31, 32, 33] },
};
const posePos = (idx) => `${(idx % 6) * 20}% ${Math.floor(idx / 6) * 20}%`;

// ---------- estado do jogo ----------
const player = {
  x: 5.2, y: 10.59, dirKind: 'front', facing: 1, phase: 0,
  crouch: false, crouchAmt: 0, jumpT: -1, jumpMove: 1,
  poseIdx: 0, mirror: 1, jumpH: 0, moving: false,
};
const remotes = new Map(); // id -> {name, character, hair, samples, lastSeq, el, sheet}
let mode = 'menu'; // menu | loading | solo | online
let seq = 0;
const cam = { x: 0, y: 0, init: false };

// ---------- elementos dos personagens (um elemento por personagem) ----------
function makeCharEl() {
  const root = document.createElement('div'); root.className = 'char';
  const shadow = document.createElement('div'); shadow.className = 'shadow';
  const sprite = document.createElement('div'); sprite.className = 'sprite';
  const name = document.createElement('div'); name.className = 'name';
  root.append(shadow, sprite, name);
  $('chars').appendChild(root);
  return { root, shadow, sprite, name, sheet: null, poseIdx: -1 };
}
let myEl = null;
function setSheet(el, character, hair, outfitSrc) {
  const outfit = outfitOf(outfitSrc);
  const key = composedKey(character, hair, outfit);
  if (el.sheet === key) return;
  el.sheet = key;
  // Base na hora (nunca vazio); folha composta troca uma vez, já pronta.
  el.sprite.style.backgroundImage = `url('assets/${sheetFile(character, hair, outfit)}')`;
  composeSheet(character, hair, outfit).then((url) => {
    if (el.sheet === key) el.sprite.style.backgroundImage = `url('${url}')`;
  }).catch(() => {});
}
function setPose(el, idx) {
  if (el.poseIdx === idx) return;
  el.poseIdx = idx;
  el.sprite.style.backgroundPosition = posePos(idx);
}

// ---------- medidas / câmera ----------
function stageSize() {
  const g = $('stage');
  return { w: g.clientWidth || innerWidth, h: g.clientHeight || innerHeight };
}
function charHFor(sizeCfg) {
  const { w, h } = stageSize();
  const vmin = Math.min(w, h);
  return Math.min(clamp(220, 0.72 * vmin, 384) * (sizeCfg / 100), 0.88 * vmin);
}
function layoutWorld() {
  const { h } = stageSize();
  const unitPx = h / 4.5;
  const world = $('world');
  world.style.width = WORLD.w * unitPx + 'px';
  world.style.height = WORLD.h * unitPx + 'px';
  return unitPx;
}
function sizeCharEl(el, sizeCfg) {
  const charH = charHFor(sizeCfg);
  const sheetW = charH * 820 / 760;
  el.sprite.style.width = sheetW + 'px';
  el.sprite.style.height = charH + 'px';
  el.sprite.style.left = -sheetW / 2 + 'px';
  el.sprite.style.top = -charH + 'px';
  const sw = charH * 500 / 760 * 0.72, sh = sw * 0.3;
  el.shadow.style.width = sw + 'px';
  el.shadow.style.height = sh + 'px';
  el.shadow.style.left = -sw / 2 + 'px';
  el.shadow.style.top = -sh / 2 + 'px';
  el.name.style.bottom = charH + 4 + 'px';
  return charH;
}

// ---------- colisão (caixa dos pés, um eixo por vez, desliza na parede) ----------
function collides(x, y, hw, hd) {
  for (const r of COLLIDERS) {
    if (x - hw < r.x + r.w && x + hw > r.x && y - hd < r.y + r.h && y + hd > r.y) return true;
  }
  return false;
}
function movePlayer(dx, dy, unitPx) {
  const charUnits = charHFor(settings.charSize) / unitPx;
  const hw = charUnits * 0.11, hd = charUnits * 0.055;
  for (let s = 0; s < 2; s++) {
    const nx = player.x + dx / 2, ny = player.y + dy / 2;
    if (!collides(nx, player.y, hw, hd)) player.x = nx;
    if (!collides(player.x, ny, hw, hd)) player.y = ny;
  }
  player.x = clamp(player.x, hw, WORLD.w - hw);
  player.y = clamp(player.y, hd, WORLD.h - hd);
}

// ---------- rede ----------
let ws = null, roomCode = null, iceServers = [];
const peers = new Map(); // id -> {pc, dc, open}
let directCount = 0;

function wsUrl() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return proto + '//' + location.host;
}
function connect() {
  return new Promise((resolve, reject) => {
    if (ws && ws.readyState === WebSocket.OPEN) return resolve(ws);
    ws = new WebSocket(wsUrl());
    const timer = setTimeout(() => reject(new Error('timeout')), 10000);
    ws.onopen = () => { clearTimeout(timer); resolve(ws); };
    ws.onerror = () => { clearTimeout(timer); reject(new Error('conexão')); };
    ws.onmessage = onWsMessage;
    ws.onclose = () => {
      if (mode === 'online') { setMsg('Conexão caiu. Você continua sozinho.'); updatePill(); }
    };
  });
}
const wsSend = (obj) => { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj)); };

function onWsMessage(ev) {
  let msg; try { msg = JSON.parse(ev.data); } catch { return; }
  if (msg.type === 'joined') {
    roomCode = msg.code; iceServers = msg.iceServers || [];
    for (const r of remotes.values()) r.el.root.remove();
    remotes.clear();
    for (const p of msg.players) if (p.id !== myId) addRemote(p);
    setMsg('Sala ' + roomCode + ' — passe o código pra quem for jogar.');
    enterGame('online');
    for (const id of remotes.keys()) startPeer(id, myId < id); // um lado oferece
  } else if (msg.type === 'player-joined') {
    const isNew = !remotes.has(msg.player.id);
    addRemote(msg.player);
    if (isNew && mode === 'online') startPeer(msg.player.id, myId < msg.player.id);
    updatePill();
  } else if (msg.type === 'player-left') {
    const r = remotes.get(msg.id);
    if (r) r.el.root.remove();
    remotes.delete(msg.id); closePeer(msg.id); updatePill();
  } else if (msg.type === 'signal') {
    onSignal(msg.from, msg.data);
  } else if (msg.type === 'state') {
    onRemoteState(msg.id, msg.state);
  } else if (msg.type === 'error') {
    setMsg(msg.error === 'full' ? 'Sala cheia (5 pessoas).'
      : msg.error === 'bad-code' ? 'Código inválido. Confere o código.'
      : 'Sala não encontrada. Confere o código.');
  }
}

function addRemote(p) {
  let r = remotes.get(p.id);
  if (!r) {
    r = { samples: [], lastSeq: -1, el: makeCharEl(), name: p.name,
      character: p.character, hair: p.hair, outfit: outfitOf(p), size: settings.charSize };
    remotes.set(p.id, r);
  }
  r.name = p.name || r.name; r.character = p.character || r.character; r.hair = p.hair || r.hair;
  r.outfit = outfitOf({ ...r.outfit, ...p });
  setSheet(r.el, r.character, r.hair, r.outfit);
  r.el.name.textContent = r.name || '';
  if (p.state) onRemoteState(p.id, p.state);
}
function onRemoteState(id, s) {
  const r = remotes.get(id); if (!r || !s) return;
  if (typeof s.seq === 'number' && s.seq <= r.lastSeq) return; // atrasado não volta
  r.lastSeq = s.seq;
  r.samples.push({ t: performance.now(), x: s.x, y: s.y,
    poseIdx: typeof s.poseIdx === 'number' ? s.poseIdx : 0,
    mirror: s.mirror === -1 ? -1 : 1,
    jumpH: clamp(+s.jumpH || 0, 0, 1), crouchAmt: clamp(+s.crouchAmt || 0, 0, 1) });
  if (r.samples.length > 30) r.samples.splice(0, r.samples.length - 30);
  if (s.name) { r.name = s.name; r.el.name.textContent = s.name; }
  if (s.character || s.hair || s.top || s.pants || s.shoes) {
    r.character = s.character || r.character; r.hair = s.hair || r.hair;
    r.outfit = outfitOf({ ...r.outfit, ...s });
    setSheet(r.el, r.character, r.hair, r.outfit);
  }
  if (s.size) r.size = clamp(+s.size, 20, 120);
}

// WebRTC direto; se não abrir, o relay WebSocket carrega (reserva).
async function startPeer(id, offerer) {
  if (peers.has(id) || typeof RTCPeerConnection === 'undefined') return;
  const pc = new RTCPeerConnection({ iceServers });
  const peer = { pc, dc: null, open: false };
  peers.set(id, peer);
  pc.onicecandidate = (e) => { if (e.candidate) wsSend({ type: 'signal', to: id, data: { ice: e.candidate } }); };
  pc.onconnectionstatechange = () => {
    if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) {
      // tenta de novo espaçado, sem reiniciar negociação viva
      setTimeout(() => { closePeer(id); if (remotes.has(id) && mode === 'online') startPeer(id, myId < id); }, 12000);
    }
    updatePill();
  };
  const wire = (dc) => {
    peer.dc = dc;
    dc.onopen = () => { peer.open = true; directCount++; updatePill(); };
    dc.onclose = () => { if (peer.open) directCount--; peer.open = false; updatePill(); };
    dc.onmessage = (e) => { try { const s = JSON.parse(e.data); onRemoteState(id, s); } catch {} };
  };
  if (offerer) {
    wire(pc.createDataChannel('move', { ordered: false, maxRetransmits: 0 }));
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    wsSend({ type: 'signal', to: id, data: { sdp: pc.localDescription } });
  } else {
    pc.ondatachannel = (e) => wire(e.channel);
  }
}
async function onSignal(from, data) {
  if (!peers.has(from)) await startPeer(from, false);
  const peer = peers.get(from); if (!peer || !data) return;
  try {
    if (data.sdp) {
      await peer.pc.setRemoteDescription(data.sdp);
      if (data.sdp.type === 'offer') {
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        wsSend({ type: 'signal', to: from, data: { sdp: peer.pc.localDescription } });
      }
    } else if (data.ice) {
      await peer.pc.addIceCandidate(data.ice);
    }
  } catch { /* negociação falhou: reserva continua */ }
}
function closePeer(id) {
  const peer = peers.get(id); if (!peer) return;
  if (peer.open) directCount--;
  try { peer.pc.close(); } catch {}
  peers.delete(id);
}

// Envio do movimento: direto pra quem abriu; reserva só pra quem não abriu.
let lastSent = 0;
function sendState(now) {
  if (mode !== 'online' || now - lastSent < 33) return; // ~30/s
  lastSent = now;
  const s = { seq: ++seq, sentAt: Date.now(), x: player.x, y: player.y,
    poseIdx: player.poseIdx, mirror: player.mirror, jumpH: player.jumpH,
    crouchAmt: player.crouchAmt, size: settings.charSize,
    name: me().name, character: settings.character, hair: settings.hair, ...outfitOf(settings) };
  let needRelay = false;
  for (const [id, peer] of peers) {
    if (peer.open && peer.dc.readyState === 'open') peer.dc.send(JSON.stringify(s));
    else needRelay = true;
  }
  if (needRelay || peers.size < remotes.size) wsSend({ type: 'state', ...s });
}

// Posição do outro: interpola entre amostras reais, com atrasinho estável;
// nunca extrapola além da amostra mais nova (não anda demais).
function remotePos(r, now) {
  const s = r.samples;
  if (!s.length) return null;
  const renderT = now - 120;
  if (renderT <= s[0].t) return s[0];
  for (let i = 1; i < s.length; i++) {
    if (s[i].t >= renderT) {
      const a = s[i - 1], b = s[i];
      const f = (renderT - a.t) / Math.max(1, b.t - a.t);
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f,
        poseIdx: b.poseIdx, mirror: b.mirror,
        jumpH: a.jumpH + (b.jumpH - a.jumpH) * f,
        crouchAmt: a.crouchAmt + (b.crouchAmt - a.crouchAmt) * f };
    }
  }
  return s[s.length - 1];
}

// ---------- telas / carregamento real ----------
const show = (id, on) => { $(id).hidden = !on; };
function setMsg(t) { $('onlineMsg').textContent = t; }
function updatePill() {
  const pill = $('pill');
  if (mode !== 'online' || !roomCode) { pill.hidden = true; return; }
  const total = remotes.size + 1;
  const path = remotes.size === 0 ? 'só você'
    : directCount >= remotes.size ? 'conexão direta'
    : directCount > 0 ? 'direto parcial'
    : peers.size ? 'conectando direto…' : 'conexão reserva';
  pill.textContent = 'Sala ' + roomCode + ' · ' + total + (total === 1 ? ' jogador' : ' jogadores') + ' · ' + path;
  pill.hidden = false;
}
let pendingMode = 'solo';
async function enterGame(m) {
  pendingMode = m;
  mode = 'loading';
  show('menu', false); show('game', false); show('loading', true);
  show('loadRetry', false); show('loadBack', false);
  $('loadMsg').textContent = '';
  const sprite = $('loadSprite');
  sprite.style.backgroundImage = `url('assets/${sheetFile(settings.character, settings.hair, outfitOf(settings))}')`;
  let composedUrl = null;
  const setPct = (p) => {
    const v = Math.round(clamp(p, 0, 1) * 100);
    $('loadBar').value = v; $('loadPct').textContent = v + '%';
  };
  try {
    setPct(0);
    await loadAssetsJson(); setPct(0.05);
    // Baixa/decodifica folha do selecionado e mapa, progresso pelos bytes.
    let sheetP = 0, mapP = 0;
    const upd = () => setPct(0.05 + 0.75 * (sheetP * 0.7 + mapP * 0.3));
    await Promise.all([
      composeSheet(settings.character, settings.hair, outfitOf(settings),
        (p) => { sheetP = p; upd(); }).then((url) => { composedUrl = url; }),
      loadImage('casa.webp', (p) => { mapP = p; upd(); }),
    ]);
    // A conferência das 34 poses é na folha composta, a que entra no jogo.
    if (composedUrl) sprite.style.backgroundImage = `url('${composedUrl}')`;
    // Confere pose a pose (34) na folha já decodificada antes de entrar.
    for (let i = 0; i < 34; i++) {
      sprite.style.backgroundPosition = posePos(i);
      setPct(0.8 + 0.2 * (i + 1) / 34);
      await new Promise((r) => requestAnimationFrame(r));
    }
    setPct(1);
  } catch (e) {
    $('loadMsg').textContent = 'Não consegui carregar o personagem. Confere a internet e tenta de novo.';
    show('loadRetry', true); show('loadBack', true);
    return;
  }
  mode = m;
  if (!myEl) myEl = makeCharEl();
  setSheet(myEl, settings.character, settings.hair, outfitOf(settings));
  myEl.name.textContent = me().name;
  cam.init = false;
  show('loading', false); show('game', true);
  layoutControls(); layoutWorld(); updatePill();
}
$('loadRetry').onclick = () => enterGame(pendingMode);
$('loadBack').onclick = () => { mode = 'menu'; show('loading', false); show('menu', true); preloadSelected(); };
function backToMenu() {
  if (mode === 'online') {
    wsSend({ type: 'leave' });
    for (const id of [...peers.keys()]) closePeer(id);
    for (const r of remotes.values()) r.el.root.remove();
    remotes.clear(); roomCode = null;
  }
  mode = 'menu';
  show('game', false); show('menu', true); updatePill();
  renderAvatar(); preloadSelected();
}

// ---------- menu / personagens / configurações ----------
function renderAvatar() {
  const face = $('avatarFace');
  if (settings.character === 'personagem-1') applyThumb(face, settings.hair, outfitOf(settings));
  else { face.dataset.thumbKey = ''; face.src = 'assets/thumbs/' + thumbFile(settings.character, settings.hair); }
  $('avatarName').textContent = me().name;
}
// Prévia de modificação do Gregory (cabelo, blusa/casaco, calça, sapato):
// prévia maior com a combinação escolhida e, em cada opção, a miniatura
// já com aquela opção aplicada sobre a combinação atual. Usa só as
// miniaturas/sobreposições que já existem (sem baixar folha nova): ant bug.
const thumbAttrs = (hair, outfit) =>
  `data-thumb-hair="${hair}" data-thumb-top="${outfit.top}" data-thumb-pants="${outfit.pants}" data-thumb-shoes="${outfit.shoes}"`;
function gregoryPicker() {
  const hairIdx = clamp((parseInt(String(settings.hair).split('-')[1], 10) || 1) - 1, 0, HAIRS.length - 1);
  const hair = 'cabelo-' + (hairIdx + 1);
  const outfit = outfitOf(settings);
  const rows = [{ key: 'hair', label: 'Cabelo',
      options: HAIRS.map((h, i) => ['cabelo-' + (i + 1), h]), selected: hair },
    ...CLOTHING.map((c) => ({ ...c, selected: outfit[c.key] }))];
  const summary = 'Gregory — ' + HAIRS[hairIdx] + ' · '
    + CLOTHING.map((c) => outfitName(c.key, outfit[c.key])).join(' · ');
  return '<div class="hairBox">'
    + `<div class="hairPreview"><img alt="" ${thumbAttrs(hair, outfit)}>`
    + `<span>Prévia: ${summary}</span></div>`
    + '<div class="hairOptions">'
    + rows.map((row) => `<span>${row.label}:</span><div class="hairBtns">`
        + row.options.map(([id, name]) => {
            const oHair = row.key === 'hair' ? id : hair;
            const oOutfit = row.key === 'hair' ? outfit : { ...outfit, [row.key]: id };
            return `<button class="hairBtn ${row.selected === id ? 'sel' : ''}" data-opt="${row.key}:${id}" aria-pressed="${row.selected === id}">`
              + `<img alt="" ${thumbAttrs(oHair, oOutfit)}><span>${name}</span></button>`;
          }).join('')
        + '</div>').join('')
    + '</div></div>';
}
// Compatibilidade: a prévia do cabelo virou a prévia completa do Gregory.
const hairPicker = gregoryPicker;
function renderChars() {
  const panel = $('charPanel');
  panel.innerHTML = '<div class="slots">' + CHARACTERS.map((c) =>
    `<button class="slot ${c.id === settings.character ? 'sel' : ''}" data-char="${c.id}">
       <span class="box"><img alt="" ${c.id === 'personagem-1'
         ? thumbAttrs(settings.hair, outfitOf(settings))
         : `src="assets/thumbs/${thumbFile(c.id, settings.hair)}"`}></span>
       <span class="slotName">${c.name}</span></button>`).join('') + '</div>'
    + (settings.character === 'personagem-1' ? gregoryPicker() : '');
  panel.querySelectorAll('img[data-thumb-hair]').forEach((img) =>
    applyThumb(img, img.dataset.thumbHair, outfitOf({
      top: img.dataset.thumbTop, pants: img.dataset.thumbPants, shoes: img.dataset.thumbShoes })));
  const changed = () => {
    saveSettings(); renderAvatar(); renderChars(); preloadSelected();
    wsSend({ type: 'identity', player: identity() });
  };
  panel.querySelectorAll('[data-char]').forEach((b) => b.onclick = () => {
    settings.character = b.dataset.char; changed();
  });
  panel.querySelectorAll('[data-opt]').forEach((b) => b.onclick = () => {
    const [key, id] = b.dataset.opt.split(':');
    if (settings[key] === id) return; // já é essa: prévia já está nela
    settings[key] = id; changed();
  });
}
// Toque direto no pointerdown (não espera o clique sintetizado, que em
// tela girada pode se perder), com trava para o clique seguinte não
// abrir e fechar de novo no mesmo toque.
function bindTap(el, fn) {
  let last = 0;
  const run = (e) => {
    const now = performance.now();
    if (now - last < 600) return;
    last = now; e.preventDefault(); fn();
  };
  el.addEventListener('pointerdown', run);
  el.addEventListener('click', run);
}
bindTap($('avatarBtn'), () => { const p = $('charPanel'); p.hidden = !p.hidden; if (!p.hidden) renderChars(); });
bindTap($('gearBtn'), () => {
  const p = $('settingsPanel'); p.hidden = !p.hidden;
  $('menuCenter').style.visibility = p.hidden ? '' : 'hidden'; // Jogar some nas configurações
  $('cfgCharSize').value = settings.charSize; $('cfgSpeed').value = settings.speed;
  $('cfgJoySize').value = settings.joySize;
  $('cfgCrouchSize').value = settings.crouchSize; $('cfgJumpSize').value = settings.jumpSize;
});
$('cfgCharSize').oninput = (e) => { Object.assign(settings, outfitOf(settings));
settings.charSize = clamp(+e.target.value, 20, 120); saveSettings(); };
$('cfgSpeed').oninput = (e) => { settings.speed = clamp(+e.target.value, 50, 200); saveSettings(); };
// Tamanho cresce no lugar: se não couber onde está (canto), o aumento
// para no maior tamanho que cabe ali, sem empurrar o controle.
function sizeSlider(id, key, sizeKey, min, max) {
  $(id).oninput = (e) => {
    const { w, h } = stageSize();
    settings[sizeKey] = clamp(Math.min(+e.target.value, fitSize(key, max, w, h)), min, max);
    e.target.value = settings[sizeKey];
    saveSettings(); layoutControls();
  };
}
sizeSlider('cfgJoySize', 'joy', 'joySize', 96, 224);
sizeSlider('cfgCrouchSize', 'crouch', 'crouchSize', 56, 160);
sizeSlider('cfgJumpSize', 'jump', 'jumpSize', 56, 160);
document.querySelectorAll('[data-pos]').forEach((b) =>
  b.onclick = () => openPosPanel(b.dataset.pos));
$('playBtn').onclick = () => enterGame('solo');
$('onlineBtn').onclick = () => show('onlinePanel', true);
$('onlineBack').onclick = () => show('onlinePanel', false);
$('backBtn').onclick = backToMenu;
const identity = () => ({ id: myId, name: me().name, character: settings.character, hair: settings.hair, ...outfitOf(settings) });
$('createBtn').onclick = async () => {
  setMsg('Criando sala…');
  try { await connect(); wsSend({ type: 'create', player: identity() }); }
  catch { setMsg('Não consegui conectar no servidor. Confere a internet.'); }
};
$('joinBtn').onclick = async () => {
  const code = $('codeInput').value.trim();
  if (!code) return setMsg('Cola o código da sala.');
  setMsg('Entrando…');
  try { await connect(); wsSend({ type: 'join', code, player: identity() }); }
  catch { setMsg('Não consegui conectar no servidor. Confere a internet.'); }
};

// ---------- controles ----------
const joyVec = { x: 0, y: 0 };
const CTL_SIZE = { joy: 'joySize', crouch: 'crouchSize', jump: 'jumpSize' };
const CTL_EL = { joy: 'joy', crouch: 'crouchBtn', jump: 'jumpBtn' };
// Maior tamanho que cabe sem sair da tela, com o centro onde está.
function fitSize(key, size, W, H) {
  const [fx, fy] = settings[key];
  return Math.max(40, Math.min(size, 2 * Math.min(fx * W, (1 - fx) * W, fy * H, (1 - fy) * H)));
}
function placeCtl(el, key, W, H) {
  const size = fitSize(key, settings[CTL_SIZE[key]], W, H);
  const [fx, fy] = settings[key];
  el.style.width = el.style.height = size + 'px';
  el.style.left = fx * W - size / 2 + 'px';
  el.style.top = fy * H - size / 2 + 'px';
  return size;
}
function layoutControls() {
  const { w: W, h: H } = stageSize();
  for (const key of Object.keys(CTL_EL)) placeCtl($(CTL_EL[key]), key, W, H);
}

// Arrastar para posicionar (configurações): prévia dos três controles
// nos tamanhos/posições salvos; arrasta o escolhido livre pela tela,
// sem sair dela, e salva. Pronto volta às configurações.
const POS_NAMES = { joy: 'o joystick', crouch: 'o botão de agachar', jump: 'o botão de pular' };
let posKey = null;
function openPosPanel(key) {
  posKey = key;
  show('settingsPanel', false);
  const panel = $('posPanel');
  panel.querySelectorAll('.posClone').forEach((el) => el.remove());
  for (const k of Object.keys(CTL_EL)) {
    const clone = $(CTL_EL[k]).cloneNode(true);
    clone.removeAttribute('id');
    clone.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    clone.classList.remove('on');
    clone.classList.add('posClone');
    clone.dataset.key = k;
    if (k === key) clone.classList.add('posSel');
    panel.appendChild(clone);
    placeCtl(clone, k, stageSize().w, stageSize().h);
    if (k === key) bindPosDrag(clone, k);
  }
  $('posHint').textContent = 'Arraste ' + POS_NAMES[key] + ' para onde quiser';
  show('posPanel', true);
}
function bindPosDrag(el, key) {
  let pid = null, start = null;
  el.addEventListener('pointerdown', (e) => {
    if (pid !== null) return;
    pid = e.pointerId; start = { x: e.clientX, y: e.clientY, fx: settings[key][0], fy: settings[key][1] };
    try { el.setPointerCapture(pid); } catch {}
    e.preventDefault();
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid || !start) return;
    const { w: W, h: H } = stageSize();
    // Delta do dedo em coordenadas da tela -> coordenadas do jogo girado.
    const v = joyFromScreen(e.clientX - start.x, e.clientY - start.y, stageMatrix());
    const size = fitSize(key, settings[CTL_SIZE[key]], W, H);
    settings[key] = [
      clamp(start.fx + v.x / W, size / 2 / W, 1 - size / 2 / W),
      clamp(start.fy + v.y / H, size / 2 / H, 1 - size / 2 / H),
    ];
    placeCtl(el, key, W, H);
  });
  const end = (e) => {
    if (e.pointerId !== pid) return;
    pid = null; start = null; saveSettings(); layoutControls();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
}
$('posDone').onclick = () => {
  show('posPanel', false); show('settingsPanel', true); layoutControls();
};
// O delta do dedo vem em coordenadas da tela; o jogo pode estar girado
// (retrato = paisagem virada). Em vez de chutar o sinal pela orientação,
// lê a rotação REAL do palco (matriz do transform) e desfaz ela: dedo
// para a direita visual do jogo sempre vira +x do jogo, em qualquer
// orientação ou sentido de giro. matrix(a,b,c,d) leva jogo->tela;
// a inversa (rotação pura) é a transposta.
function joyFromScreen(sx, sy, m) {
  if (!m) return { x: sx, y: sy };
  return { x: m.a * sx + m.b * sy, y: m.c * sx + m.d * sy };
}
function stageMatrix() {
  const t = getComputedStyle($('stage')).transform;
  if (!t || t === 'none') return null;
  const n = t.match(/-?[\d.]+(?:e-?\d+)?/g);
  if (!n || n.length < 4) return null;
  return { a: +n[0], b: +n[1], c: +n[2], d: +n[3] };
}
function bindJoystick() {
  const joy = $('joy'), knob = $('joyKnob');
  let pid = null;
  joy.addEventListener('pointerdown', (e) => {
    if (pid !== null) return; // segundo dedo não rouba o joystick
    pid = e.pointerId;
    try { joy.setPointerCapture(pid); } catch {}
    e.preventDefault(); move(e);
  });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === pid) move(e); });
  const end = (e) => { if (e.pointerId === pid) { pid = null; joyVec.x = joyVec.y = 0; knob.style.transform = 'translate(-50%,-50%)'; } };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
  joy.addEventListener('lostpointercapture', end);
  function move(e) {
    const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const v = joyFromScreen(e.clientX - cx, e.clientY - cy, stageMatrix());
    let dx = v.x / (r.width / 2), dy = v.y / (r.height / 2);
    const len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len; }
    joyVec.x = dx; joyVec.y = dy;
    knob.style.transform = `translate(calc(-50% + ${dx * r.width / 4}px), calc(-50% + ${dy * r.height / 4}px))`;
  }
}
// Agachar/pular respondem no pointerdown do PRÓPRIO dedo: com o outro
// dedo segurando o joystick, o clique sintetizado (onclick) se perdia e
// não dava pra agachar/pular andando. Multitoque de verdade: cada botão
// ouve o seu ponteiro, sem depender do joystick soltar.
function bindActionBtn(el, fn) {
  let suppressClick = false;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 1000);
    el.classList.add('pressed');
    fn();
  });
  const release = () => el.classList.remove('pressed');
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('lostpointercapture', release);
  el.addEventListener('click', () => { // teclado/acessibilidade
    if (suppressClick) { suppressClick = false; return; }
    fn();
  });
}
bindActionBtn($('crouchBtn'), () => {
  player.crouch = !player.crouch;
  $('crouchBtn').classList.toggle('on', player.crouch);
});
bindActionBtn($('jumpBtn'), () => {
  if (player.jumpT < 0) { player.jumpT = 0; player.jumpMove = player.crouch ? 0.5 : 1; }
});
bindJoystick();
addEventListener('resize', () => { layoutWorld(); layoutControls(); });

// ---------- movimento + desenho (câmera desliza a imagem única do mapa) ----------
function updatePlayer(dt, unitPx) {
  const mag = Math.hypot(joyVec.x, joyVec.y);
  const speedFactor = mag <= 0.12 ? 0 : Math.min(1, (mag - 0.12) / 0.88);
  player.moving = speedFactor > 0.03;
  const moveFactor = player.jumpT >= 0 ? player.jumpMove : (player.crouch ? 0.5 : 1);
  if (player.moving) {
    const nx = joyVec.x / mag, ny = joyVec.y / mag;
    // direção com histerese, como no jogo atual
    if (player.dirKind === 'side') {
      if (Math.abs(ny) > Math.abs(nx) * 1.25) player.dirKind = ny > 0 ? 'front' : 'back';
    } else if (Math.abs(nx) > Math.abs(ny) * 1.25) player.dirKind = 'side';
    else if (Math.abs(ny) >= Math.abs(nx)) player.dirKind = ny > 0 ? 'front' : 'back';
    if (player.dirKind === 'side' && Math.abs(nx) > 0.2) player.facing = nx > 0 ? 1 : -1;
    const speed = 2.34 * (settings.speed / 100) * moveFactor * speedFactor;
    movePlayer(nx * speed * dt, ny * speed * dt, unitPx);
    player.phase += dt * 9 * (settings.speed / 100) * moveFactor * speedFactor;
  }
  // agachar: transição suave; pose agachada quando passa da metade
  const target = player.crouch ? 1 : 0;
  player.crouchAmt += (target - player.crouchAmt) * (1 - Math.exp(-dt / 0.08));
  if (Math.abs(target - player.crouchAmt) < 0.01) player.crouchAmt = target;
  // pulo: 0,62s, poses subir/topo/descer, elevação senoidal
  if (player.jumpT >= 0) {
    player.jumpT += dt / 0.62;
    if (player.jumpT >= 1) { player.jumpT = -1; player.jumpH = 0; }
    else player.jumpH = Math.sin(Math.PI * player.jumpT);
  }
  const step = Math.floor(player.phase / (Math.PI / 2)) % 4;
  if (player.jumpT >= 0) {
    const set = POSES.jump[player.dirKind];
    player.poseIdx = set[player.jumpT < 0.36 ? 0 : player.jumpT < 0.64 ? 1 : 2];
  } else if (player.crouchAmt > 0.5) {
    player.poseIdx = player.moving ? POSES.crouchWalk[player.dirKind][step] : POSES.crouchIdle[player.dirKind];
  } else if (player.moving) {
    player.poseIdx = POSES.walk[player.dirKind][step];
  } else {
    player.poseIdx = POSES.idle[player.dirKind]; // parado mantém a direção
  }
  player.mirror = player.dirKind === 'side' ? player.facing : 1;
}

function drawChar(el, x, y, unitPx, sizeCfg, poseIdx, mirror, jumpH, crouchAmt, now, nameOn) {
  const charH = sizeCharEl(el, sizeCfg);
  el.root.style.transform = `translate(${x * unitPx}px, ${y * unitPx}px)`;
  el.root.style.zIndex = Math.round(y * 100);
  setPose(el, poseIdx);
  const jumping = jumpH > 0.001;
  const elev = jumpH * charH * 0.34;
  const squash = jumping ? 1 : 1 - 0.13 * Math.sin(Math.PI * crouchAmt);
  const breath = (!jumping && crouchAmt < 0.5) ? 1 + 0.008 * Math.sin(now / 700) : 1;
  const scale = (jumping ? 1.06 : 1) * breath;
  el.sprite.style.transform =
    `translateY(${-elev}px) scale(${mirror * scale}, ${scale * squash})`;
  const shScale = 1 - jumpH * 0.45;
  el.shadow.style.transform = `scale(${shScale})`;
  el.shadow.style.opacity = String(1 - jumpH * 0.45);
  el.name.style.display = nameOn ? '' : 'none';
  el.name.style.transform = `translate(-50%, ${-elev}px)`;
}

let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
  if (mode !== 'solo' && mode !== 'online') return;
  const unitPx = layoutWorld();
  updatePlayer(dt, unitPx);
  sendState(now);
  // câmera: segue os pés com suavização, presa aos limites do mundo
  const { w, h } = stageSize();
  const visW = w / unitPx, visH = h / unitPx;
  const clampCam = (v, world, vis) => vis >= world ? (world - vis) / 2 : clamp(v, 0, world - vis);
  const tx = clampCam(player.x - visW / 2, WORLD.w, visW);
  const ty = clampCam(player.y - visH / 2, WORLD.h, visH);
  if (!cam.init) { cam.x = tx; cam.y = ty; cam.init = true; }
  const k = 1 - Math.exp(-dt / 0.09);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  $('world').style.transform = `translate(${-cam.x * unitPx}px, ${-cam.y * unitPx}px)`;
  if (myEl) {
    drawChar(myEl, player.x, player.y, unitPx, settings.charSize,
      player.poseIdx, player.mirror, player.jumpH, player.crouchAmt, now, mode === 'online');
  }
  for (const r of remotes.values()) {
    const pos = remotePos(r, now);
    if (!pos) { r.el.root.style.display = 'none'; continue; }
    r.el.root.style.display = '';
    drawChar(r.el, pos.x, pos.y, unitPx, r.size || settings.charSize,
      pos.poseIdx, pos.mirror, pos.jumpH, pos.crouchAmt, now, true);
  }
}
requestAnimationFrame(frame);
renderAvatar();
preloadSelected();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {});
  // Versão nova assumiu: recarrega uma vez para não jogar na versão velha.
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return; reloaded = true; location.reload();
  });
}
