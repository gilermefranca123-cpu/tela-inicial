// Menu: avatar e engrenagem precisam receber o toque.
// #menuCenter cobre a tela inteira (inset:0) e vem depois dos botões dos
// cantos no HTML; sem pointer-events:none ele roubava o clique do avatar
// e da engrenagem, e os painéis de personagem/configurações nunca abriam.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'client');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

let passed = 0;
const ok = (name) => { passed++; console.log('  ok -', name); };

// Ordem no HTML: avatar/engrenagem antes da camada central que cobre tudo.
assert.ok(html.indexOf('id="avatarBtn"') < html.indexOf('id="menuCenter"'));
assert.ok(html.indexOf('id="gearBtn"') < html.indexOf('id="menuCenter"'));
ok('HTML: botões dos cantos antes de #menuCenter (camada que cobre a tela)');

// A camada central não recebe toque; só os botões dela (Jogar/Jogar online).
assert.ok(/#menuCenter\{[^}]*pointer-events:none/.test(css), '#menuCenter sem toque');
assert.ok(/#menuCenter button\{[^}]*pointer-events:auto/.test(css), 'botões centrais com toque');
ok('CSS: #menuCenter não rouba toque, Jogar/Jogar online continuam clicáveis');

// Avatar e engrenagem acima da camada central; nome não bloqueia.
assert.ok(/#avatarBtn\{[^}]*z-index:2/.test(css));
assert.ok(/#gearBtn\{[^}]*z-index:2/.test(css));
assert.ok(/#avatarName\{[^}]*pointer-events:none/.test(css));
ok('CSS: avatar/engrenagem acima do centro, nome sem bloquear');

// Painéis continuam acima de tudo e escondidos até abrir.
assert.ok(/#charPanel,#onlinePanel,#settingsPanel\{[^}]*z-index:5/.test(css));
assert.ok(html.includes('id="charPanel" hidden'));
assert.ok(html.includes('id="settingsPanel" hidden'));
ok('painéis de personagem/configurações acima e começam escondidos');

// Ligação dos botões: avatar abre/fecha seleção e desenha os personagens;
// engrenagem abre/fecha configurações e esconde o Jogar.
assert.ok(app.includes("$('avatarBtn').onclick"));
assert.ok(app.includes('p.hidden = !p.hidden; if (!p.hidden) renderChars()'));
assert.ok(app.includes("$('gearBtn').onclick"));
assert.ok(app.includes("$('menuCenter').style.visibility"));
ok('app.js: avatar e engrenagem ligados aos painéis');

// Seleção: 5 personagens com nomes e cabelos do Gregory.
for (const name of ['Gregory', 'Jinx', 'Bartolomeu', 'Ekko', 'Miracula'])
  assert.ok(app.includes(`name: '${name}'`), name);
for (const hair of ['Preso', 'Curto', 'Solto'])
  assert.ok(app.includes(`'${hair}'`), hair);
assert.ok(app.includes('data-char=') && app.includes('data-hair='));
ok('seleção: 5 quadradinhos nomeados + cabelos do Gregory');

console.log(`menu.test.js: ${passed} verificações passando`);
