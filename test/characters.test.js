// v21: 35 personagens só com o visual padrão (sem modificações),
// folha 6x6 com 34 poses no formato de animação da v18 (ant bug),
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
  ['Enzo', 'enzo'], ['Caio', 'caio'], ['Rex', 'rex'], ['TioBag', 'tiobag'],
  ['KN', 'kn'],
];

// Executa o topo real do app (roster, arquivos, poses).
const topSrc = app.slice(0, app.indexOf('const $ ='));
const { CHARACTERS, POSES, posePos, sheetFile, thumbFile, validCharId } =
  eval(topSrc + '\n({ CHARACTERS, POSES, posePos, sheetFile, thumbFile, validCharId })');

assert.strictEqual(CHARACTERS.length, 35, '35 personagens');
CHARACTERS.forEach((c, i) => {
  assert.deepStrictEqual(Object.keys(c), ['id', 'name', 'slug'],
    c.name + ' só id/name/slug, sem modificação');
  assert.strictEqual(c.id, 'personagem-' + (i + 1));
  assert.strictEqual(c.name, ROSTER[i][0]);
  assert.strictEqual(c.slug, ROSTER[i][1]);
  assert.strictEqual(sheetFile(c.id), c.slug + '-sheet.webp');
  assert.strictEqual(thumbFile(c.id), 'thumbs/' + c.slug + '.webp');
});
assert.strictEqual(validCharId('personagem-34'), 'personagem-34');
assert.strictEqual(validCharId('personagem-35'), 'personagem-35');
assert.strictEqual(validCharId('personagem-36'), 'personagem-1');
assert.strictEqual(validCharId('lixo'), 'personagem-1');
ok('roster 35 na ordem, só id/name/slug, folha/miniatura por slug');

// Poses 6x6 (formato v18): conjuntos exatos, 34 poses únicas.
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
assert.deepStrictEqual(POSES.idle, { front: 0, side: 6, back: 10 });
assert.deepStrictEqual(POSES.crouchIdle, { front: 13, side: 17, back: 21 });
assert.deepStrictEqual(POSES.walk,
  { front: [1, 2, 3, 4], side: [5, 6, 7, 8], back: [9, 10, 11, 12] });
assert.deepStrictEqual(POSES.crouchWalk,
  { front: [14, 15, 16, 15], side: [18, 19, 20, 19], back: [22, 23, 24, 23] });
assert.deepStrictEqual(POSES.jump,
  { front: [25, 26, 27], side: [28, 29, 30], back: [31, 32, 33] });
const all = [...Object.values(POSES.walk).flat(),
  ...Object.values(POSES.crouchIdle),
  ...[14, 15, 16, 18, 19, 20, 22, 23, 24],
  ...Object.values(POSES.jump).flat(), 0];
assert.deepStrictEqual([...new Set(all)].sort((a, b) => a - b), range(0, 33),
  '34 poses, cada célula uma vez');
const pos = (i) => posePos(i).split(' ').map((v) => parseFloat(v));
assert.deepStrictEqual(pos(0), [0, 0]);
assert.deepStrictEqual(pos(5), [100, 0]);
assert.deepStrictEqual(pos(6), [0, 20]);
assert.deepStrictEqual(pos(33), [60, 100]);
assert.ok(app.includes('for (let i = 0; i < 34; i++)'),
  'carregamento real confere as 34 poses');
ok('poses 6x6 exatas (v18), posePos x=(idx%6)*20% y=linha*20%');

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
{ // andando: 4 frames, passo a cada pi/2 (ciclo aprovado da v18)
  const { player, joyVec, updatePlayer } = simulate();
  for (const [dir, jx, jy] of [['front', 0, 1], ['side', 1, 0], ['back', 0, -1]]) {
    joyVec.x = jx; joyVec.y = jy; player.dirKind = dir;
    for (let k = 0; k < 4; k++) {
      player.phase = k * Math.PI / 2 + 0.01;
      updatePlayer(0, 100, 0);
      assert.strictEqual(player.poseIdx, POSES.walk[dir][k], `andar ${dir} frame ${k}`);
    }
  }
}
{ // agachado andando: ciclo [a,b,c,b] de 4; agachado parado: pose única por direção
  const { player, joyVec, updatePlayer } = simulate();
  player.crouch = true; player.crouchAmt = 1;
  for (const [dir, jx, jy] of [['front', 0, 1], ['side', 1, 0], ['back', 0, -1]]) {
    joyVec.x = jx; joyVec.y = jy; player.dirKind = dir;
    for (let k = 0; k < 4; k++) {
      player.phase = k * Math.PI / 2 + 0.01;
      updatePlayer(0, 100, 0);
      assert.strictEqual(player.poseIdx, POSES.crouchWalk[dir][k],
        `agachado andando ${dir} frame ${k}`);
    }
    joyVec.x = 0; joyVec.y = 0;
    updatePlayer(0, 100, 0);
    assert.strictEqual(player.poseIdx, POSES.crouchIdle[dir], `agachado parado ${dir}`);
  }
}
{ // pulo: 3 poses (subir/topo/descer)
  const { player, updatePlayer } = simulate();
  for (const dir of ['front', 'side', 'back']) {
    player.dirKind = dir;
    [[0, 0], [0.35, 0], [0.36, 1], [0.63, 1], [0.64, 2], [0.99, 2]]
      .forEach(([t, frame]) => {
        player.jumpT = t;
        updatePlayer(0, 100, 0);
        assert.strictEqual(player.poseIdx, POSES.jump[dir][frame], `pulo ${dir} t=${t}`);
      });
  }
}
{ // parado: pose única mantendo a direção (sem alternar respiração)
  const { player, updatePlayer } = simulate();
  for (const dir of ['front', 'side', 'back']) {
    player.dirKind = dir;
    for (const now of [0, 800, 1600, 5000]) {
      updatePlayer(0, 100, now);
      assert.strictEqual(player.poseIdx, POSES.idle[dir], `parado ${dir} now=${now}`);
    }
  }
}
ok('animação v18: andar 4 (pi/2), agachado [a,b,c,b], pulo 3 poses, parado único');

// Sem modificações no código: nada de composição/máscara/prévia/opções.
for (const gone of ['composeSheet', 'composeThumb', 'applyMaskColors',
  'maskTransforms', 'characterPicker', 'data-opt', 'OPTION_KEYS',
  'myOutfit', 'outfitOf', "getContext('2d'"])
  assert.ok(!app.includes(gone), 'app.js sem ' + gone);
for (const gone of ['.hairBox', '.hairPreview', '.hairBtn'])
  assert.ok(!css.includes(gone), 'styles.css sem ' + gone);
assert.strictEqual((css.match(/background-size:600% 600%/g) || []).length, 2,
  'sprite e loadSprite em 600% 600%');
assert.ok(/\.slots\{display:grid;grid-template-columns:repeat\(auto-fill,minmax\(62px,1fr\)\)/.test(css),
  'grade rolável do seletor');
assert.ok(html.includes('styles.css?v=23') && html.includes('app.js?v=23'));
assert.ok(sw.includes("const CACHE = 'tela-inicial-v23'"));
assert.ok(sw.includes("'assets/casa.webp?v=23'"), 'sw precache casa versionada');
for (const [, slug] of ROSTER)
  assert.ok(sw.includes(`'assets/thumbs/${slug}.webp?v=23'`), 'sw precache thumb ' + slug);
assert.ok(!sw.includes('-cabelo-') && !sw.includes('masks/'),
  'sw sem miniaturas de combinação nem máscaras');
ok('sem modificações no cliente; v23 no index/sw; precache 35 thumbs + casa');

// v22 (bug da foto do Daniel): folha com nome igual reaproveitava a arte
// velha 9x7 da v19 guardada no cache, desenhada como 6x6 (duas figuras,
// cabeças embaixo). Toda arte tem endereço versionado e as versões
// (index, sw, ASSET_V, css) andam juntas.
assert.ok(app.includes("const ASSET_V = '23';"), 'ASSET_V 23');
assert.ok(app.includes('const assetUrl = (file) => `assets/${file}?v=${ASSET_V}`;'));
for (const needle of ['fetch(assetUrl(\'assets.json\'))', 'const url = assetUrl(file);',
  'assetUrl(sheetFile(id))', 'assetUrl(sheetFile(settings.character))',
  'assetUrl(thumbFile(settings.character))', 'assetUrl(thumbFile(c.id))'])
  assert.ok(app.includes(needle), 'arte versionada: ' + needle);
assert.ok(!/url\('assets\//.test(app), 'app sem arte sem versão');
assert.ok(css.includes("url('assets/casa.webp?v=23')"), 'mapa versionado no css');
assert.ok(!sw.includes('ignoreSearch'), 'sw offline não casa arte velha sem versão');
assert.ok(app.includes('img.naturalWidth !== 2460 || img.naturalHeight !== 2280'),
  'trava de tamanho da folha 6x6 no carregamento');
assert.ok(server.includes("ext === '.json'"), 'servidor: json sem cache longo');
ok('v23: arte versionada ?v=23 em tudo, trava 2460x2280, sw exato');

// Online: cliente manda só o personagem (além do movimento); servidor
// valida 1..35, ignora campos antigos e repassa pose até 33.
assert.ok(app.includes(
  "const identity = () => ({ id: myId, name: me().name, character: settings.character });"));
assert.ok(app.includes('name: me().name, character: settings.character };'),
  'sendState só com character');
assert.ok(app.includes('setSheet(r.el, r.character)'),
  'remoto troca a folha ao trocar de personagem');
assert.ok(server.includes('/^personagem-([1-9]|[12][0-9]|3[0-5])$/'),
  'servidor valida personagem 1..35');
assert.ok(server.includes('poseIdx: Math.round(num(msg.poseIdx, 0, 33, 0))'));
assert.ok(!/\b(hair|top|pants|shoes)\s*:/.test(server),
  'servidor sem campos de modificação');
ok('online só com character+poseIdx+mirror+jumpH, servidor 1..35/pose 33');

// App inteiro com settings antigos: outfit salvo não quebra, o
// personagem salvo continua, avatar/seletor mostram os 35.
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
  assert.strictEqual(els.get('avatarFace').src, 'assets/thumbs/dante.webp?v=23',
    'personagem salvo continua no avatar');
  assert.strictEqual(els.get('avatarName').textContent, 'Dante');
  // Abre o seletor pelo toque no avatar.
  els.get('avatarBtn').listeners.pointerdown[0]({ preventDefault() {} });
  const panel = els.get('charPanel');
  assert.strictEqual((panel.innerHTML.match(/data-char=/g) || []).length, 35,
    '35 quadradinhos');
  assert.ok(!panel.innerHTML.includes('data-opt'), 'sem opções de modificação');
  for (const [name, slug] of ROSTER) {
    assert.ok(panel.innerHTML.includes(`<span class="slotName">${name}</span>`),
      'nome embaixo: ' + name);
    assert.ok(panel.innerHTML.includes(`src="assets/thumbs/${slug}.webp?v=23"`),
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
  assert.strictEqual(els.get('avatarFace').src, 'assets/thumbs/rex.webp?v=23');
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
  assert.strictEqual(fresh.els.get('avatarFace').src, 'assets/thumbs/gregory.webp?v=23');
}
ok('migração: outfit antigo ignorado, personagem salvo fica, seletor 35');

console.log(`characters.test.js: ${passed} verificações passando`);
