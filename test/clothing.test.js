// Roupas do Gregory: 3 blusas/casacos, 3 calças, 3 sapatos (original em
// cada categoria), prévia com miniatura + prévia maior, folha composta
// única (ant bug, sem 81 folhas) e outro jogador vendo a roupa no online.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'client');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'server.js'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

let passed = 0;
const ok = (name) => { passed++; console.log('  ok -', name); };

const CATS = [
  ['top', 'Blusa/casaco', [['blusa-1', 'Colete'], ['blusa-2', 'Casaco vinho'], ['blusa-3', 'Casaco verde']]],
  ['pants', 'Calça', [['calca-1', 'Preta'], ['calca-2', 'Marrom'], ['calca-3', 'Azul escura']]],
  ['shoes', 'Sapato', [['sapato-1', 'Bota preta'], ['sapato-2', 'Bota marrom'], ['sapato-3', 'Bota vinho']]],
];
for (const [key, label, options] of CATS) {
  assert.ok(app.includes(`key: '${key}', label: '${label}'`), label);
  for (const [id, name] of options)
    assert.ok(app.includes(`['${id}', '${name}']`), name);
}
ok('3 opções por categoria, original incluída, nomes exatos');

// Sobreposições existem pros 3 cabelos x 6 variantes (folha + miniatura),
// com tamanho de verdade; original não tem sobreposição (é a base).
// Exceção: Solto + Casaco vinho (blusa-2) não usa mais a sobreposição
// repintada — virou folha desenhada própria (teste abaixo).
for (const hair of ['cabelo-1', 'cabelo-2', 'cabelo-3'])
  for (const v of ['blusa-2', 'blusa-3', 'calca-2', 'calca-3', 'sapato-2', 'sapato-3']) {
    const sheet = path.join(root, 'assets', 'clothing', `gregory-${hair}-${v}.webp`);
    const thumb = path.join(root, 'assets', 'clothing', 'thumbs', `gregory-${hair}-${v}.webp`);
    assert.ok(fs.statSync(sheet).size > 20000, sheet);
    assert.ok(fs.statSync(thumb).size > 500, thumb);
    if (!(hair === 'cabelo-3' && v === 'blusa-2'))
      assert.ok(sw.includes(`assets/clothing/thumbs/gregory-${hair}-${v}.webp`), 'sw precache ' + v);
  }
ok('sobreposições de folha e miniatura pros 3 cabelos, no cache do app');

// Combinação de teste desenhada (decisão do Daniel: uma só pra testar):
// Solto + Casaco vinho tem folha própria 2460x2280 e miniatura própria,
// entra como base (sem sobreposição da peça) e vale prévia/avatar/jogo/
// online pelo mesmo caminho das outras. Outras combinações desenhadas
// ainda não existem — só depois da aprovação dele no olho.
const wineSheet = path.join(root, 'assets', 'character-hair3-casaco-vinho-sheet.webp');
const wineThumb = path.join(root, 'assets', 'thumbs', 'gregory-solto-casaco-vinho.webp');
assert.ok(fs.statSync(wineSheet).size > 200000, 'folha Solto + Casaco vinho');
assert.ok(fs.statSync(wineThumb).size > 1000, 'miniatura Solto + Casaco vinho');
assert.ok(sw.includes('assets/thumbs/gregory-solto-casaco-vinho.webp'), 'sw precache miniatura vinho');
assert.ok(app.includes("hair === 'cabelo-3' && outfit?.top === 'blusa-2'"), 'só Solto + vinho é folha desenhada');
assert.ok(app.includes("'character-hair3-casaco-vinho-sheet.webp'"), 'folha desenhada é a base');
assert.ok(app.includes("'gregory-solto-casaco-vinho.webp'"), 'miniatura desenhada é a base');
assert.ok(app.includes("!(hair === 'cabelo-3' && id === 'blusa-2')"), 'sem sobreposição repintada nessa combinação');
for (const f of ['character-casaco-vinho-sheet.webp', 'character-hair2-casaco-vinho-sheet.webp'])
  assert.ok(!fs.existsSync(path.join(root, 'assets', f)), 'ainda não gerar ' + f);
ok('Solto + Casaco vinho desenhado, uma combinação só pra teste');

// Ant bug: compõe base + sobreposições UMA vez em folha única; só a
// combinação escolhida carrega; carregamento confere a folha composta.
assert.ok(app.includes('async function composeSheet('));
assert.ok(app.includes("canvas.toBlob(resolve, 'image/webp'"));
assert.ok(app.includes('composedCache'));
assert.ok(app.includes("composeSheet(settings.character, settings.hair, outfitOf(settings),"));
assert.ok(app.includes('A conferência das 34 poses é na folha composta'));
assert.ok(!app.includes('blusa-1.webp') && !app.includes('calca-1.webp'));
ok('folha composta única por combinação, sem camadas no jogo');

// Seleção com prévia: miniatura da opção aplicada + prévia maior da
// combinação; vale avatar/quadradinho/jogo, salva e avisa o online.
assert.ok(app.includes('function gregoryPicker()'));
assert.ok(app.includes('data-opt="${row.key}:${id}"'));
assert.ok(app.includes('applyThumb(face, settings.hair, outfitOf(settings))'), 'avatar com a roupa');
assert.ok(app.includes("top: 'blusa-1', pants: 'calca-1', shoes: 'sapato-1'"), 'padrão original');
assert.ok(app.includes('Object.assign(settings, outfitOf(settings))'), 'valida roupa salva');
assert.ok(app.includes('saveSettings(); renderAvatar(); renderChars(); preloadSelected();'));
ok('prévia, avatar, quadradinho, salvamento e pré-carga ligados');

// Online: identidade e estado carregam a roupa; servidor valida (lista
// fechada, cliente antigo/inválido fica na original) e repassa.
assert.ok(app.includes('...outfitOf(settings)'), 'cliente manda a roupa');
assert.ok(app.includes('setSheet(r.el, r.character, r.hair, r.outfit)'), 'outro desenhado com a roupa');
for (const id of ['blusa-2', 'blusa-3', 'calca-2', 'calca-3', 'sapato-2', 'sapato-3'])
  assert.ok(server.includes(`'${id}'`), 'servidor aceita ' + id);
assert.ok(server.includes('top: p.top, pants: p.pants, shoes: p.shoes'));
assert.ok(server.includes('player.top = clean.top'));
ok('roupa atravessa o online sem quebrar cliente antigo');


// Regressão (casaco pintando rosto/cabelo): a máscara protege rosto/barba,
// separa pela textura (peça lisa x traço fino) e só mantém a mancha
// ligada ao tronco/mangas — ilha de cabelo não entra.
const gen = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'gerar-roupas-gregory.py'), 'utf8');
assert.ok(gen.includes('PROTECT = {') && gen.includes('_protect_mask'), 'zona protegida manual por pose');
assert.ok(gen.includes('protect[x, y] > 0'), 'nada pinta dentro da zona de cabeça/cabelo');
assert.ok(gen.includes('_keep_seeded') && gen.includes('_std_map'), 'textura + mancha ligada à peça');
ok('casaco não pinta rosto, cabelo nem barba (máscara protegida)');

console.log(`clothing.test.js: ${passed} verificações passando`);
