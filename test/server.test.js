// Testes locais do servidor: salas, código, sinalização, relay, limites.
const assert = require('assert');
const WebSocket = require('ws');
const { httpServer, parseCode } = require('../server/server.js');

let passed = 0;
const ok = (name) => { passed++; console.log('  ok -', name); };

function client(port) {
  const ws = new WebSocket('ws://127.0.0.1:' + port);
  ws.inbox = [];
  ws.waiters = [];
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw);
    const i = ws.waiters.findIndex((w) => w.pred(msg));
    if (i >= 0) { const [w] = ws.waiters.splice(i, 1); w.resolve(msg); }
    else ws.inbox.push(msg);
  });
  ws.waitFor = (pred, ms = 3000) => new Promise((resolve, reject) => {
    const i = ws.inbox.findIndex(pred);
    if (i >= 0) return resolve(ws.inbox.splice(i, 1)[0]);
    const timer = setTimeout(() => reject(new Error('timeout esperando mensagem')), ms);
    ws.waiters.push({ pred, resolve: (m) => { clearTimeout(timer); resolve(m); } });
  });
  ws.sendObj = (o) => ws.send(JSON.stringify(o));
  return new Promise((resolve) => ws.on('open', () => resolve(ws)));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await new Promise((r) => httpServer.listen(0, r));
  const port = httpServer.address().port;
  console.log('servidor de teste na porta', port);

  // parseCode: puro, minúsculas, mensagem colada, inválido
  assert.strictEqual(parseCode('abc12'), 'ABC12');
  assert.strictEqual(parseCode('entra na sala: xy9zk por favor'), 'XY9ZK');
  assert.strictEqual(parseCode('oi'), null);
  ok('código puro/minúsculo/mensagem colada/inválido');

  // health + PWA servido
  const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json();
  assert.strictEqual(health.ok, true);
  const html = await (await fetch(`http://127.0.0.1:${port}/`)).text();
  assert.ok(html.includes('Tela Inicial') && html.includes('manifest'));
  const manifest = await (await fetch(`http://127.0.0.1:${port}/manifest.webmanifest`)).json();
  assert.strictEqual(manifest.display, 'fullscreen');
  ok('/health, index e manifest do pacote instalável');

  // criar + entrar (mensagem colada) + STUN liberado
  const a = await client(port), b = await client(port);
  // Cliente antigo mandando modificação: servidor ignora os campos.
  a.sendObj({ type: 'create', player: { id: 'a', name: 'Rex', character: 'personagem-34', hair: 'cabelo-3', top: 'blusa-2', pants: 'calca-3', shoes: 'sapato-2' } });
  const joinedA = await a.waitFor((m) => m.type === 'joined');
  assert.match(joinedA.code, /^[A-Z0-9]{5}$/);
  assert.ok(joinedA.iceServers.some((s) => String(s.urls).includes('stun:')),
    'STUN liberado na apresentação');
  b.sendObj({ type: 'join', code: 'entra na sala: ' + joinedA.code.toLowerCase(),
    player: { id: 'b', name: 'Jinx', character: 'personagem-2' } });
  const joinedB = await b.waitFor((m) => m.type === 'joined');
  assert.strictEqual(joinedB.players.length, 2);
  const pa = joinedB.players.find((p) => p.id === 'a');
  assert.strictEqual(pa.character, 'personagem-34', 'personagem 34 (TioBag) chega pra quem entra');
  assert.deepStrictEqual([pa.hair, pa.top, pa.pants, pa.shoes],
    [undefined, undefined, undefined, undefined],
    'campos antigos de modificação ignorados');
  await a.waitFor((m) => m.type === 'player-joined' && m.player.id === 'b');
  ok('criar sala, entrar colando a mensagem, STUN liberado, os dois se veem');

  // sinalização WebRTC só dentro da sala
  a.sendObj({ type: 'signal', to: 'b', data: { sdp: { type: 'offer', sdp: 'x' } } });
  const sig = await b.waitFor((m) => m.type === 'signal');
  assert.strictEqual(sig.from, 'a');
  const outsider = await client(port);
  outsider.sendObj({ type: 'signal', to: 'b', data: { sdp: {} } });
  await sleep(150);
  assert.ok(!b.inbox.some((m) => m.type === 'signal'), 'estranho não sinaliza');
  ok('sinalização WebRTC repassada só dentro da sala');

  // relay de reserva + envio atrasado não sobrescreve
  a.sendObj({ type: 'state', seq: 5, sentAt: Date.now(), x: 6, y: 10,
    poseIdx: 33, mirror: -1, jumpH: 0.8, crouchAmt: 0.5, size: 90 });
  const st = await b.waitFor((m) => m.type === 'state');
  assert.strictEqual(st.state.x, 6);
  // A pose exata atravessa a reserva: andar/pular/agachar no outro aparelho.
  assert.strictEqual(st.state.poseIdx, 33);
  assert.strictEqual(st.state.character, 'personagem-34');
  assert.strictEqual(st.state.mirror, -1);
  assert.strictEqual(st.state.jumpH, 0.8);
  assert.strictEqual(st.state.crouchAmt, 0.5);
  assert.strictEqual(st.state.size, 90);
  await sleep(20);
  a.sendObj({ type: 'state', seq: 3, sentAt: Date.now(), x: 0, y: 0, pose: 'idle' });
  await sleep(150);
  assert.ok(!b.inbox.some((m) => m.type === 'state'), 'seq atrasado descartado');
  ok('relay WebSocket de reserva + seq atrasado descartado');

  // código errado / inválido
  const c = await client(port);
  c.sendObj({ type: 'join', code: 'ZZZZ9', player: { id: 'c' } });
  assert.strictEqual((await c.waitFor((m) => m.type === 'error')).error, 'not-found');
  c.sendObj({ type: 'join', code: 'oi', player: { id: 'c' } });
  assert.strictEqual((await c.waitFor((m) => m.type === 'error')).error, 'bad-code');
  ok('código errado = not-found, inválido = bad-code');

  // sala cheia: 5 entram, 6º recusado
  const extras = [];
  for (let i = 0; i < 3; i++) {
    const e = await client(port); extras.push(e);
    // Um deles manda personagem fora da lista (35): volta pro 1.
    e.sendObj({ type: 'join', code: joinedA.code,
      player: { id: 'e' + i, character: i === 0 ? 'personagem-35' : 'personagem-9' } });
    const joinedE = await e.waitFor((m) => m.type === 'joined');
    const selfE = joinedE.players.find((pl) => pl.id === 'e' + i);
    assert.strictEqual(selfE.character, i === 0 ? 'personagem-1' : 'personagem-9',
      'personagem validado contra a lista de 34');
  }
  const sixth = await client(port);
  sixth.sendObj({ type: 'join', code: joinedA.code, player: { id: 'sixth' } });
  assert.strictEqual((await sixth.waitFor((m) => m.type === 'error')).error, 'full');
  ok('sala cheia recusa o 6º (máx. 5)');

  // sair e reentrar com o mesmo id; saída atrasada não derruba
  b.sendObj({ type: 'leave' });
  await a.waitFor((m) => m.type === 'player-left' && m.id === 'b');
  const b2 = await client(port);
  b2.sendObj({ type: 'join', code: joinedA.code, player: { id: 'b', name: 'Jinx' } });
  const rejoined = await b2.waitFor((m) => m.type === 'joined');
  assert.strictEqual(rejoined.players.length, 5);
  b.close(); // conexão antiga fecha depois: não pode derrubar a nova
  await sleep(200);
  a.sendObj({ type: 'state', seq: 6, sentAt: Date.now(), x: 6.2, y: 10, pose: 'walk' });
  await b2.waitFor((m) => m.type === 'state');
  ok('sair/reentrar; fechamento atrasado não derruba quem voltou');

  // identidade: trocar de personagem na sala avisa os outros
  a.sendObj({ type: 'identity', player: { id: 'a', name: 'Valentina', character: 'personagem-9', hair: 'cabelo-2' } });
  const ident = await b2.waitFor((m) => m.type === 'player-joined' && m.player.id === 'a');
  assert.strictEqual(ident.player.character, 'personagem-9');
  assert.strictEqual(ident.player.hair, undefined);
  ok('troca de personagem na sala chega pros outros, sem modificação');

  // ping/pong
  a.sendObj({ type: 'ping', t: 42 });
  assert.strictEqual((await a.waitFor((m) => m.type === 'pong')).t, 42);
  ok('ping/pong');

  for (const ws of [a, b2, c, outsider, sixth, ...extras]) ws.close();
  httpServer.close();
  console.log(`\n${passed} verificações passaram.`);
  process.exit(0);
})().catch((e) => { console.error('FALHOU:', e); process.exit(1); });
