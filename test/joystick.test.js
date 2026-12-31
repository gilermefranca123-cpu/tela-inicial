// Joystick: direção do toque derivada da rotação REAL do palco.
// matrix(a,b,c,d) do CSS leva jogo->tela; joyFromScreen desfaz (transposta).
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const app = fs.readFileSync(path.join(__dirname, '..', 'client', 'app.js'), 'utf8');
const m = app.match(/function joyFromScreen[\s\S]*?\n}/);
assert.ok(m, 'joyFromScreen existe em app.js');
const joyFromScreen = eval('(' + m[0].replace('function joyFromScreen', 'function') + ')');

let passed = 0;
const ok = (name) => { passed++; console.log('  ok -', name); };
const eq = (got, x, y, name) => { assert.deepStrictEqual({ x: got.x === 0 ? 0 : got.x, y: got.y === 0 ? 0 : got.y }, { x, y }, name); };

// Paisagem (sem girar, sem matriz): delta da tela = delta do jogo.
eq(joyFromScreen(50, 0, null), 50, 0, 'paisagem direita');
eq(joyFromScreen(-50, 0, null), -50, 0, 'paisagem esquerda');
eq(joyFromScreen(0, -50, null), 0, -50, 'paisagem cima');
eq(joyFromScreen(0, 50, null), 0, 50, 'paisagem baixo');
eq(joyFromScreen(35, 35, null), 35, 35, 'paisagem diagonal');
ok('paisagem: 4 direções + diagonal diretas');

// Retrato: palco rotate(90deg) => matrix(0,1,-1,0).
// Direita do jogo aponta para baixo na tela; cima do jogo, para a direita.
const R90 = { a: 0, b: 1, c: -1, d: 0 };
eq(joyFromScreen(0, 50, R90), 50, 0, 'retrato: dedo p/ baixo na tela = direita do jogo');
eq(joyFromScreen(0, -50, R90), -50, 0, 'retrato: dedo p/ cima na tela = esquerda do jogo');
eq(joyFromScreen(50, 0, R90), 0, -50, 'retrato: dedo p/ direita na tela = cima do jogo');
eq(joyFromScreen(-50, 0, R90), 0, 50, 'retrato: dedo p/ esquerda na tela = baixo do jogo');
eq(joyFromScreen(35, 35, R90), 35, -35, 'retrato diagonal');
ok('retrato virado (90°): 4 direções + diagonal convertidas');

// Giro contrário rotate(-90deg) => matrix(0,-1,1,0), caso algum aparelho/
// navegador apresente o palco assim: a conversão acompanha sozinha.
const R_90 = { a: 0, b: -1, c: 1, d: 0 };
eq(joyFromScreen(0, -50, R_90), 50, 0, 'giro -90: dedo p/ cima na tela = direita do jogo');
eq(joyFromScreen(50, 0, R_90), 0, 50, 'giro -90: dedo p/ direita na tela = baixo do jogo');
ok('giro contrário (-90°): conversão acompanha a matriz');

// Ligação: bindJoystick lê a matriz real do palco; segundo dedo não rouba;
// versão nova do service worker recarrega uma vez (não joga na velha).
assert.ok(app.includes('joyFromScreen(e.clientX - cx, e.clientY - cy, stageMatrix())'));
assert.ok(app.includes("getComputedStyle($('stage')).transform"));
assert.ok(app.includes('if (pid !== null) return'));
assert.ok(app.includes('lostpointercapture'));
assert.ok(app.includes('controllerchange'));
ok('bindJoystick ligado à matriz real, guarda de segundo dedo e auto-atualização');

console.log(`joystick.test.js: ${passed} verificações passando`);
