// Prévia ao selecionar modificação de cabelo (Gregory Preso/Curto/Solto):
// cada opção mostra a miniatura daquele cabelo e a prévia maior mostra o
// Gregory com o cabelo escolhido, sem baixar folha nova (só miniaturas).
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

// Executa hairPicker() de verdade, com as dependências mínimas.
const start = app.indexOf('const thumbAttrs');
const end = app.indexOf('function renderChars()');
assert.ok(start >= 0 && end > start, 'gregoryPicker existe antes de renderChars');
const src = app.slice(start, end);
const HAIRS = ['Preso', 'Curto', 'Solto'];
const THUMB = { 'cabelo-1': 'gregory-preso.webp', 'cabelo-2': 'gregory-curto.webp', 'cabelo-3': 'gregory-solto.webp' };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const thumbFile = (character, hair) => THUMB[hair] || THUMB['cabelo-1'];
const settings = { character: 'personagem-1', hair: 'cabelo-1',
  top: 'blusa-1', pants: 'calca-1', shoes: 'sapato-1' };
const CLOTHING = [
  { key: 'top', label: 'Blusa/casaco', options: [['blusa-1', 'Colete'], ['blusa-2', 'Casaco vinho'], ['blusa-3', 'Casaco verde']] },
  { key: 'pants', label: 'Calça', options: [['calca-1', 'Preta'], ['calca-2', 'Marrom'], ['calca-3', 'Azul escura']] },
  { key: 'shoes', label: 'Sapato', options: [['sapato-1', 'Bota preta'], ['sapato-2', 'Bota marrom'], ['sapato-3', 'Bota vinho']] },
];
const outfitOf = (src2) => ({ top: src2.top || 'blusa-1', pants: src2.pants || 'calca-1', shoes: src2.shoes || 'sapato-1' });
const outfitName = (key, id) => CLOTHING.find((c) => c.key === key).options.find(([o]) => o === id)[1];
const hairPickerFn = eval(src + '; gregoryPicker');

for (let i = 0; i < 3; i++) {
  settings.hair = 'cabelo-' + (i + 1);
  const out = hairPickerFn();
  // Prévia maior: imagem e nome do cabelo escolhido.
  assert.ok(out.includes('class="hairPreview"'), 'prévia maior existe');
  assert.ok(out.includes(`data-thumb-hair="${settings.hair}"`), 'prévia com a imagem do cabelo ' + HAIRS[i]);
  assert.ok(out.includes(`Prévia: Gregory — ${HAIRS[i]}`), 'prévia nomeia ' + HAIRS[i]);
  // As 3 opções, cada uma com a miniatura do próprio cabelo.
  for (let j = 0; j < 3; j++) {
    assert.ok(out.includes(`data-opt="hair:cabelo-${j + 1}"`), 'botão cabelo-' + (j + 1));
    assert.ok(out.includes(`data-thumb-hair="cabelo-${j + 1}"`), 'miniatura ' + HAIRS[j]);
    assert.ok(out.includes(`<span>${HAIRS[j]}</span>`), 'nome ' + HAIRS[j]);
  }
  // Só o escolhido marcado como selecionado.
  assert.strictEqual((out.match(/hairBtn sel/g) || []).length, 4, 'um selecionado por categoria');
  assert.ok(out.includes(`class="hairBtn sel" data-opt="hair:${settings.hair}" aria-pressed="true"`), 'selecionado é ' + HAIRS[i]);
}
ok('prévia maior + miniatura em cada opção, nos 3 cabelos');

// Miniaturas usadas existem de verdade.
for (const f of Object.values(THUMB))
  assert.ok(fs.existsSync(path.join(root, 'assets', 'thumbs', f)), f);
ok('miniaturas dos 3 cabelos existem');

// Seleção/salvamento/jogo intactos: trocar salva, atualiza avatar e
// quadradinhos (renderChars redesenha a prévia), pré-carrega e avisa online.
assert.ok(app.includes("settings.character === 'personagem-1' ? gregoryPicker() : ''"), 'prévia só no Gregory');
assert.ok(app.includes('settings[key] = id; changed();'));
assert.ok(app.includes("wsSend({ type: 'identity', player: identity() })"));
assert.ok(app.includes('if (settings[key] === id) return;'), 'tocar no já escolhido não refaz');
ok('seleção, salvamento, avatar, quadradinhos e online intactos');

// Visual da prévia e toque: imagem não rouba o clique do botão.
for (const sel of ['.hairBox{', '.hairPreview img{', '.hairBtn{', '.hairBtn img{', '.hairBtn.sel{'])
  assert.ok(css.includes(sel), sel);
assert.ok(/\.hairBtn img\{[^}]*pointer-events:none/.test(css));
ok('CSS da prévia presente, miniatura sem bloquear o toque');

// Versão nova chega ao abrir (cache/versionamento).
assert.ok(html.includes('styles.css?v=10') && html.includes('app.js?v=10'));
assert.ok(sw.includes("tela-inicial-v10") && sw.includes('styles.css?v=10') && sw.includes('app.js?v=10'));
ok('versão v10 no index e no service worker');

console.log(`hair-preview.test.js: ${passed} verificações passando`);
