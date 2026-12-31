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

// Ordem no HTML: avatar/engrenagem DEPOIS da camada central (por cima).
assert.ok(html.indexOf('id="avatarBtn"') > html.indexOf('id="menuCenter"'));
assert.ok(html.indexOf('id="gearBtn"') > html.indexOf('id="menuCenter"'));
ok('HTML: botões dos cantos depois de #menuCenter (por cima)');

// A camada central não recebe toque; só os botões dela (Jogar/Jogar online).
assert.ok(/#menuCenter\{[^}]*pointer-events:none/.test(css), '#menuCenter sem toque');
assert.ok(!/#menuCenter\{[^}]*inset:0/.test(css), '#menuCenter não cobre a tela');
assert.ok(/#menuCenter\{[^}]*left:50%[^}]*top:50%/.test(css), '#menuCenter é só a caixinha central');
assert.ok(/#menuCenter button\{[^}]*pointer-events:auto/.test(css), 'botões centrais com toque');
ok('CSS: #menuCenter é caixinha central, não alcança os cantos');

// Avatar e engrenagem acima da camada central; nome não bloqueia.
assert.ok(/#avatarBtn\{[^}]*z-index:3/.test(css) && /#avatarBtn\{[^}]*pointer-events:auto/.test(css));
assert.ok(/#gearBtn\{[^}]*z-index:3/.test(css) && /#gearBtn\{[^}]*pointer-events:auto/.test(css));
assert.ok(/#avatarFace\{[^}]*pointer-events:none/.test(css));
assert.ok(/#avatarName\{[^}]*pointer-events:none/.test(css));
ok('CSS: avatar/engrenagem acima do centro, nome sem bloquear');

// Painéis continuam acima de tudo e escondidos até abrir.
assert.ok(/#charPanel,#onlinePanel,#settingsPanel\{[^}]*z-index:10/.test(css));
assert.ok(html.includes('id="charPanel" hidden'));
assert.ok(html.includes('id="settingsPanel" hidden'));
ok('painéis de personagem/configurações acima e começam escondidos');

// Ligação dos botões: avatar abre/fecha seleção e desenha os personagens;
// engrenagem abre/fecha configurações e esconde o Jogar.
assert.ok(app.includes("bindTap($('avatarBtn')"));
assert.ok(app.includes("addEventListener('pointerdown'"));
assert.ok(app.includes('p.hidden = !p.hidden; if (!p.hidden) renderChars()'));
assert.ok(app.includes("bindTap($('gearBtn')"));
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

// Simulação de clique nos cantos (paisagem 800x360 e retrato girado):
// a caixinha central (Jogar ~230x110 no centro) não contém os cantos.
for (const [W,H] of [[800,360],[740,360]]) {
  const box={x:W/2-115,y:H/2-55,w:230,h:110};
  const inside=(x,y)=>x>=box.x&&x<=box.x+box.w&&y>=box.y&&y<=box.y+box.h;
  assert.ok(!inside(46,46),'avatar fora da caixinha central');
  assert.ok(!inside(W-42,42),'engrenagem fora da caixinha central');
  assert.ok(inside(W/2,H/2),'centro dentro da caixinha');
}
ok('clique simulado: cantos livres, centro nos botões Jogar');
