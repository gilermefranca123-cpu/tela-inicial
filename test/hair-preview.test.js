// Prévia de modificação de TODOS os personagens: 4 opções por item
// (cabelo/blusa/calça/sapato), cada opção com miniatura aplicada e
// prévia maior da combinação escolhida.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'client');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

let passed = 0;
const ok = (name) => { passed++; console.log('  ok -', name); };

// Executa characterPicker() de verdade com os dados reais do app.
const topSrc = app.slice(0, app.indexOf('const $ ='));
const pickerStart = app.indexOf('const thumbAttrs');
const pickerEnd = app.indexOf('function renderChars()');
assert.ok(pickerStart >= 0 && pickerEnd > pickerStart, 'characterPicker existe');
const pickerSrc = app.slice(pickerStart, pickerEnd);
const settings = { character: 'personagem-1', outfits: {} };
const sandbox = eval(topSrc + `
  for (const c of CHARACTERS) settings.outfits[c.id] = outfitOf(c.id, null);
  const me = () => charDef(settings.character);
  const myOutfit = () => settings.outfits[settings.character];
  ${pickerSrc}
  ({ CHARACTERS, characterPicker, settings })`);

assert.strictEqual(sandbox.CHARACTERS.length, 8, '8 personagens');
for (const c of sandbox.CHARACTERS) {
  sandbox.settings.character = c.id;
  const out = sandbox.characterPicker();
  assert.ok(out.includes('class="hairPreview"'), c.name + ' prévia maior');
  assert.ok(out.includes(`Prévia: ${c.name} —`), c.name + ' prévia nomeada');
  for (const [key, prefix, names] of [['hair', 'cabelo', c.hairs],
    ['top', 'blusa', c.tops], ['pants', 'calca', c.pants], ['shoes', 'sapato', c.shoes]]) {
    assert.strictEqual(names.length, 4, c.name + ' ' + key + ' 4 opções');
    names.forEach((name, i) => {
      assert.ok(out.includes(`data-opt="${key}:${prefix}-${i + 1}"`), c.name + ' ' + name);
      assert.ok(out.includes(`<span>${name}</span>`), c.name + ' nome ' + name);
    });
  }
  assert.strictEqual((out.match(/hairBtn sel/g) || []).length, 4,
    c.name + ' um selecionado por categoria');
  assert.strictEqual((out.match(/data-thumb-char=/g) || []).length, 17,
    c.name + ' prévia + 16 miniaturas de opção');
}
ok('8 personagens x 4 itens x 4 opções, prévia + miniaturas');

// Trocar opção salva por personagem, atualiza avatar/quadradinhos,
// pré-carrega e avisa o online; tocar no já escolhido não refaz.
assert.ok(app.includes("settings.outfits[settings.character] = { ...myOutfit(), [key]: id };"));
assert.ok(app.includes("wsSend({ type: 'identity', player: identity() })"));
assert.ok(app.includes('if (myOutfit()[key] === id) return;'));
assert.ok(app.includes('applyThumb($(\'avatarFace\'), settings.character, myOutfit().hair, myOutfit())'),
  'avatar com a modificação');
ok('seleção por personagem, salvamento, avatar e online ligados');

for (const sel of ['.hairBox{', '.hairPreview img{', '.hairBtn{', '.hairBtn img{', '.hairBtn.sel{'])
  assert.ok(css.includes(sel), sel);
assert.ok(/\.hairBtn img\{[^}]*pointer-events:none/.test(css));
ok('CSS da prévia presente, miniatura sem bloquear o toque');

assert.ok(html.includes('styles.css?v=17') && html.includes('app.js?v=17'));
assert.ok(sw.includes('tela-inicial-v17') && sw.includes('styles.css?v=17') && sw.includes('app.js?v=17'));
ok('versão v17 no index e no service worker');

console.log(`hair-preview.test.js: ${passed} verificações passando`);
