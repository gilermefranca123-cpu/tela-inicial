// Joystick: direção do toque nas duas orientações.
// Em retrato o palco gira 90°; sem converter, empurrar para a direita
// visual do jogo (para baixo na tela) fazia o personagem andar para baixo.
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

// Paisagem (sem girar): delta da tela = delta do jogo.
eq(joyFromScreen(50, 0, false), 50, 0, 'paisagem direita');
eq(joyFromScreen(-50, 0, false), -50, 0, 'paisagem esquerda');
eq(joyFromScreen(0, -50, false), 0, -50, 'paisagem cima');
eq(joyFromScreen(0, 50, false), 0, 50, 'paisagem baixo');
ok('paisagem: 4 direções diretas');

// Retrato (palco girado 90°): direita do jogo aponta para baixo na tela,
// cima do jogo aponta para a direita na tela, etc.
eq(joyFromScreen(0, 50, true), 50, 0, 'retrato: dedo p/ baixo na tela = direita do jogo');
eq(joyFromScreen(0, -50, true), -50, 0, 'retrato: dedo p/ cima na tela = esquerda do jogo');
eq(joyFromScreen(50, 0, true), 0, -50, 'retrato: dedo p/ direita na tela = cima do jogo');
eq(joyFromScreen(-50, 0, true), 0, 50, 'retrato: dedo p/ esquerda na tela = baixo do jogo');
// Diagonal: dedo para baixo+direita na tela = direita+cima do jogo.
eq(joyFromScreen(35, 35, true), 35, -35, 'retrato diagonal');
ok('retrato virado: 4 direções + diagonal convertidas');

// Ligação: bindJoystick usa a conversão com a orientação atual e
// segundo dedo não rouba o joystick.
assert.ok(app.includes("joyFromScreen(e.clientX - cx, e.clientY - cy, rotated)"));
assert.ok(app.includes("matchMedia('(orientation: portrait)')"));
assert.ok(app.includes('if (pid !== null) return'));
assert.ok(app.includes('lostpointercapture'));
ok('bindJoystick ligado à conversão, com guarda de segundo dedo');

console.log(`joystick.test.js: ${passed} verificações passando`);
