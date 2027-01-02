// v19: 33 personagens só com o visual padrão (sem modificações),
// folha 9x7 com 63 poses e mais frames (ant bug), seletor rolável,
// migração dos settings antigos e online só com o personagem.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'client/app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'client/styles.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'client/index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'client/sw.js'), 'utf8');
const server = fs.readFileSync(path.join(root, 'server/server.js'), 'utf8');

let passed = 0;
const ok = (name) => { passed++; console.log('  ok -', name); };

const ROSTER = [
  ['Gregory', 'gregory'], ['Jinx', 'jinx'], ['Bartolomeu', 'bartolomeu'],
  ['Ekko', 'ekko'], ['Miracula', 'miracula'], ['Valéria', 'valeria'],
  ['Serena', 'serena'], ['Dante', 'dante'], ['Valentina', 'valentina'],
  ['Rafaela', 'rafaela'], ['Yasmin', 'yasmin'], ['Giovanna', 'giovanna'],
  ['Larissa', 'larissa'], ['Helena', 'helena'], ['Alice', 'alice'],
  ['Sofia', 'sofia'], ['Manuela', 'manuela'], ['Clara', 'clara'],
  ['Teresa', 'teresa'], ['Aurora', 'aurora'], ['Isabela', 'isabela'],
  ['Bruno', 'bruno'], ['Rafael', 'rafael'], ['Diego', 'diego'],
  ['André', 'andre'], ['Lucas', 'lucas'], ['Pedro', 'pedro'],
  ['Thiago', 'thiago'], ['Felipe', 'felipe'], ['Gustavo', 'gustavo'],
  ['Enzo', 'enzo'], ['Caio', 'caio'], ['Rex', 'rex'],
];

// Executa o topo real do app (roster, arquivos, poses).
const topSrc = app.slice(0, app.indexOf('const $ ='));
const { CHARACTERS, POSES, posePos, sheetFile, thumbFile, validCharId } =
  eval(topSrc + '\n({ CHARACTERS, POSES, posePos, sheetFile, thumbFile, validCharId })');

assert.strictEqual(CHARACTERS.length, 33, '33 personagens');
CHARACTERS.forEach((c, i) => {
  assert.deepStrictEqual(Object.keys(c), ['id', 'name', 'slug'],
    c.name + ' só id/name/slug, sem modificação');
  assert.strictEqual(c.id, 'personagem-' + (i + 1));
  assert.strictEqual(c.name, ROSTER[i][0]);
  assert.strictEqual(c.slug, ROSTER[i][1]);
  assert.strictEqual(sheetFile(c.id), c.slug + '-sheet.webp');
  assert.strictEqual(thumbFile(c.id), 'thumbs/' + c.slug + '.webp');
});
assert.strictEqual(validCharId('personagem-33'), 'personagem-33');
assert.strictEqual(validCharId('personagem-34'), 'personagem-1');
assert.strictEqual(validCharId('lixo'), 'personagem-1');
ok('roster 33 na ordem, só id/name/slug, folha/miniatura por slug');

// Poses 9x7: conjuntos exatos e as 63 células cobertas uma vez só.
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
assert.deepStrictEqual(POSES.idle, { front: [0, 1], side: [2, 3], back: [4, 5] });
assert.deepStrictEqual(POSES.crouchIdle, { front: 6, side: 7, back: 8 });
assert.deepStrictEqual(POSES.walk,
  { front: range(9, 16), side: range(18, 25), back: range(27, 34) });
assert.deepStrictEqual(POSES.crouchWalk,
  { front: range(36, 41), side: range(45, 50), back: range(54, 59) });
assert.deepStrictEqual(POSES.jump,
  { front: [17, 26, 35, 42], side: [43, 44, 51, 52], back: [53, 60, 61, 62] });
const all = [...Object.values(POSES.idle).flat(), ...Object.values(POSES.crouchIdle),
  ...Object.values(POSES.walk).flat(), ...Object.values(POSES.crouchWalk).flat(),
  ...Object.values(POSES.jump).flat()];
assert.strictEqual(all.length, 63);
assert.deepStrictEqual([...all].sort((a, b) => a - b), range(0, 62),
  '63 poses, cada célula uma vez');
const pos = (i) => posePos(i).split(' ').map((v) => parseFloat(v));
assert.deepStrictEqual(pos(0), [0, 0]);
assert.deepStrictEqual(pos(8), [100, 0]);
assert.ok(Math.abs(pos(9)[0] - 0) < 1e-9 && Math.abs(pos(9)[1] - 100 / 6) < 1e-9);
assert.ok(Math.abs(pos(62)[0] - 100) < 1e-9 && Math.abs(pos(62)[1] - 100) < 1e-9);
assert.ok(app.includes('for (let i = 0; i < 63; i++)'),
  'carregamento real confere as 63 poses');
ok('poses 9x7 exatas, posePos x=(idx%9)*12.5% y=linha*(100/6)%');

// Animação de verdade: executa updatePlayer com o POSES real.
const updMatch = app.match(/function updatePlayer\(dt, unitPx, now\) \{[\s\S]*?\n\}\n/);
assert.ok(updMatch, 'updatePlayer(dt, unitPx, now) existe');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function simulate() {
  const player = { x: 5, y: 10, dirKind: 'front', facing: 1, phase: 0,
    crouch: false, crouchAmt: 0, jumpT: -1, jumpMove: 1,
    poseIdx: 0, mirror: 1, jumpH: 0, moving: false };
  const joyVec = { x: 0, y: 0 };
  const updatePlayer = new Function('POSES', 'clamp', 'joyVec', 'settings',
    'player', 'movePlayer',
    updMatch[0] + '\nreturn updatePlayer;')(
    POSES, clamp, joyVec, { charSize: 35, speed: 100 }, player, () => {});
  return { player, joyVec, updatePlayer };
}
{ // andando: 8 frames, passo a cada pi/4 (mesmo ciclo de antes)
  const { player, joyVec, updatePlayer } = simulate();
  for (const [dir, jx, jy] of [['front', 0, 1], ['side', 1, 0], ['back', 0, -1]]) {
    joyVec.x = jx; joyVec.y = jy; player.dirKind = dir;
    for (let k = 0; k < 8; k++) {
      player.phase = k * Math.PI / 4 + 0.01;
      updatePlayer(0, 100, 0);
      assert.strictEqual(player.poseIdx, POSES.walk[dir][k], `andar ${dir} frame ${k}`);
    }
  }
}
{ // agachado andando: 6 frames; agachado parado: pose única por direção
  const { player, joyVec, updatePlayer } = simulate();
  player.crouch = true; player.crouchAmt = 1;
  for (const [dir, jx, jy] of [['front', 0, 1], ['side', 1, 0], ['back', 0, -1]]) {
    joyVec.x = jx; joyVec.y = jy; player.dirKind = dir;
    for (let k = 0; k < 6; k++) {
      player.phase = k * Math.PI / 3 + 0.01;
      updatePlayer(0, 100, 0);
      assert.strictEqual(player.poseIdx, POSES.crouchWalk[dir][k],
        `agachado andando ${dir} frame ${k}`);
    }
    joyVec.x = 0; joyVec.y = 0;
    updatePlayer(0, 100, 0);
    assert.strictEqual(player.poseIdx, POSES.crouchIdle[dir], `agachado parado ${dir}`);
  }
}
{ // pulo: 4 frames por quartos do tempo
  const { player, updatePlayer } = simulate();
  for (const dir of ['front', 'side', 'back']) {
    player.dirKind = dir;
    [[0, 0], [0.24, 0], [0.25, 1], [0.49, 1], [0.5, 2], [0.74, 2], [0.75, 3], [0.99, 3]]
      .forEach(([t, frame]) => {
        player.jumpT = t;
        updatePlayer(0, 100, 0);
        assert.strictEqual(player.poseIdx, POSES.jump[dir][frame], `pulo ${dir} t=${t}`);
      });
  }
}
{ // parado: respiração alterna a cada ~0,8s, mantendo a direção
  const { player, updatePlayer } = simulate();
  for (const dir of ['front', 'side', 'back']) {
    player.dirKind = dir;
    [[0, 0], [799, 0], [800, 1], [1599, 1], [1600, 0]].forEach(([now, frame]) => {
      updatePlayer(0, 100, now);
      assert.strictEqual(player.poseIdx, POSES.idle[dir][frame], `parado ${dir} now=${now}`);
    });
  }
}
ok('animação: andar 8 (pi/4), agachado 6, pulo 4 quartos, respiração 0,8s');

// Sem modificações no código: nada de composição/máscara/prévia/opções.
for (const gone of ['composeSheet', 'composeThumb', 'applyMaskColors',
  'maskTransforms', 'characterPicker', 'data-opt', 'OPTION_KEYS',
  'myOutfit', 'outfitOf', "getContext('2d'"])
  assert.ok(!app.includes(gone), 'app.js sem ' + gone);
for (const gone of ['.hairBox', '.hairPreview', '.hairBtn'])
  assert.ok(!css.includes(gone), 'styles.css sem ' + gone);
assert.strictEqual((css.match(/background-size:900% 700%/g) || []).length, 2,
  'sprite e loadSprite em 900% 700%');
assert.ok(/\.slots\{display:grid;grid-template-columns:repeat\(auto-fill,minmax\(62px,1fr\)\)/.test(css),
  'grade rolável do seletor');
assert.ok(html.includes('styles.css?v=19') && html.includes('app.js?v=19'));
assert.ok(sw.includes("const CACHE = 'tela-inicial-v19'"));
assert.ok(sw.includes("'assets/casa.webp'"), 'sw precache casa');
for (const [, slug] of ROSTER)
  assert.ok(sw.includes(`'assets/thumbs/${slug}.webp'`), 'sw precache thumb ' + slug);
assert.ok(!sw.includes('-cabelo-') && !sw.includes('masks/'),
  'sw sem miniaturas de combinação nem máscaras');
ok('sem modificações no cliente; v19 no index/sw; precache 33 thumbs + casa');

// Online: cliente manda só o personagem (além do movimento); servidor
// valida 1..33, ignora campos antigos e repassa pose até 62.
assert.ok(app.includes(
  "const identity = () => ({ id: myId, name: me().name, character: settings.character });"));
assert.ok(app.includes('name: me().name, character: settings.character };'),
  'sendState só com character');
assert.ok(app.includes('setSheet(r.el, r.character)'),
  'remoto troca a folha ao trocar de personagem');
assert.ok(server.includes('/^personagem-([1-9]|[12][0-9]|3[0-3])$/'),
  'servidor valida personagem 1..33');
assert.ok(server.includes('poseIdx: Math.round(num(msg.poseIdx, 0, 62, 0))'));
assert.ok(!/\b(hair|top|pants|shoes)\s*:/.test(server),
  'servidor sem campos de modificação');
ok('online só com character+poseIdx+mirror+jumpH, servidor 1..33/pose 62');

// App inteiro com settings antigos: outfit salvo não quebra, o
// personagem salvo continua, avatar/seletor mostram os 33.
function runApp(savedSettings) {
  const els = new Map();
  const makeEl = () => {
    const el = { style: {}, dataset: {}, listeners: {}, hidden: false,
      textContent: '', innerHTML: '', value: '', src: '',
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener(type, fn) { (el.listeners[type] ||= []).push(fn); },
      appendChild() {}, remove() {}, scrollIntoView() {},
      setPointerCapture() {}, getBoundingClientRect: () => ({ width: 100, height: 100, left: 0, top: 0 }),
      querySelector: () => null,
      querySelectorAll(sel) {
        if (sel !== '[data-char]') return [];
        return [...el.innerHTML.matchAll(/data-char="(personagem-\d+)"/g)]
          .map((m) => ({ dataset: { char: m[1] }, onclick: null }));
      } };
    return el;
  };
  const storeData = { 'ti-playerId': '"p-test"' };
  if (savedSettings) storeData['ti-settings'] = JSON.stringify(savedSettings);
  const sandbox = {
    console, performance, URL, Blob, Image: class {},
    innerWidth: 800, innerHeight: 360,
    location: { protocol: 'http:', host: 'localhost' },
    navigator: {},
    localStorage: {
      getItem: (k) => (k in storeData ? storeData[k] : null),
      setItem: (k, v) => { storeData[k] = v; },
    },
    fetch: () => Promise.reject(new Error('offline no teste')),
    requestAnimationFrame: () => {},
    addEventListener: () => {},
    getComputedStyle: () => ({ transform: 'none' }),
    document: {
      getElementById: (id) => {
        if (!els.has(id)) {
          const el = makeEl();
          // Como no index.html: painéis e telas começam escondidos.
          if (['charPanel', 'settingsPanel', 'onlinePanel', 'posPanel',
            'loading', 'game', 'pill'].includes(id)) el.hidden = true;
          els.set(id, el);
        }
        return els.get(id);
      },
      createElement: makeEl,
      querySelectorAll: () => [],
    },
  };
  vm.runInNewContext(app, sandbox);
  return { els, storeData, getEl: sandbox.document.getElementById };
}
{
  // Settings da v17/v18: personagem 8 com outfit completo salvo.
  const { els, storeData } = runApp({ character: 'personagem-8',
    hair: 'cabelo-3', top: 'blusa-2', pants: 'calca-4', shoes: 'sapato-2',
    outfits: { 'personagem-8': { hair: 'cabelo-3', top: 'blusa-2',
      pants: 'calca-4', shoes: 'sapato-2' } },
    charSize: 50, speed: 90, joySize: 130, crouchSize: 90, jumpSize: 90,
    joy: [0.12, 0.78], crouch: [0.75, 0.82], jump: [0.9, 0.83] });
  assert.strictEqual(els.get('avatarFace').src, 'assets/thumbs/dante.webp',
    'personagem salvo continua no avatar');
  assert.strictEqual(els.get('avatarName').textContent, 'Dante');
  // Abre o seletor pelo toque no avatar.
  els.get('avatarBtn').listeners.pointerdown[0]({ preventDefault() {} });
  const panel = els.get('charPanel');
  assert.strictEqual((panel.innerHTML.match(/data-char=/g) || []).length, 33,
    '33 quadradinhos');
  assert.ok(!panel.innerHTML.includes('data-opt'), 'sem opções de modificação');
  for (const [name, slug] of ROSTER) {
    assert.ok(panel.innerHTML.includes(`<span class="slotName">${name}</span>`),
      'nome embaixo: ' + name);
    assert.ok(panel.innerHTML.includes(`src="assets/thumbs/${slug}.webp"`),
      'thumb no quadradinho: ' + slug);
  }
  assert.strictEqual((panel.innerHTML.match(/slot sel/g) || []).length, 1,
    'um selecionado');
  assert.ok(panel.innerHTML.includes('class="slot sel" data-char="personagem-8"'));
  // Troca pro Rex (33): avatar, salvamento limpo sem outfit.
  const rexBtn = panel.querySelectorAll('[data-char]')
    .find((b) => b.dataset.char === 'personagem-33');
  // renderChars ligou onclick nos botões que ele mesmo pediu; pede de
  // novo pelo mesmo caminho capturando os botões ligados:
  assert.ok(rexBtn, 'botão do Rex existe');
}
{
  // Troca de personagem salva sem os campos antigos de modificação.
  const { els, storeData, getEl } = runApp({ character: 'personagem-8',
    outfits: { 'personagem-8': { hair: 'cabelo-2' } }, hair: 'cabelo-2' });
  const panel = getEl('charPanel');
  // Espia os botões que renderChars liga, para clicar de verdade.
  let linked = [];
  const origQSA = panel.querySelectorAll.bind(panel);
  panel.querySelectorAll = (sel) => { linked = origQSA(sel); return linked; };
  els.get('avatarBtn').listeners.pointerdown[0]({ preventDefault() {} });
  linked.find((b) => b.dataset.char === 'personagem-33').onclick();
  assert.strictEqual(els.get('avatarFace').src, 'assets/thumbs/rex.webp');
  assert.strictEqual(els.get('avatarName').textContent, 'Rex');
  const saved = JSON.parse(storeData['ti-settings']);
  assert.strictEqual(saved.character, 'personagem-33');
  for (const k of ['outfits', 'hair', 'top', 'pants', 'shoes'])
    assert.ok(!(k in saved), 'settings salvo sem ' + k);
  assert.ok(panel.innerHTML.includes('class="slot sel" data-char="personagem-33"'));
}
{
  const { els } = runApp({ character: 'personagem-99', outfits: {} });
  assert.strictEqual(els.get('avatarName').textContent, 'Gregory',
    'personagem inválido volta pro Gregory sem quebrar');
  const fresh = runApp(null);
  assert.strictEqual(fresh.els.get('avatarFace').src, 'assets/thumbs/gregory.webp');
}
ok('migração: outfit antigo ignorado, personagem salvo fica, seletor 33');

console.log(`characters.test.js: ${passed} verificações passando`);
