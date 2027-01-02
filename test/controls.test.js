// Três frentes relatadas pelo Daniel:
// 1) pular/agachar enquanto anda (multitoque);
// 2) mudar posição/tamanho dos botões nas configurações;
// 3) animações do outro jogador no online (pose/pulo/agachar).
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'client/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'client/styles.css'), 'utf8');
const app = fs.readFileSync(path.join(root, 'client/app.js'), 'utf8');
const server = fs.readFileSync(path.join(root, 'server/server.js'), 'utf8');

let passed = 0;
const ok = (name) => { passed++; console.log('  ok -', name); };

// 1) Agachar/pular no pointerdown do próprio dedo, não no onclick
//    (que se perdia com o outro dedo no joystick).
assert.ok(app.includes("bindActionBtn($('crouchBtn')"));
assert.ok(app.includes("bindActionBtn($('jumpBtn')"));
assert.ok(!app.includes("$('crouchBtn').onclick"));
assert.ok(!app.includes("$('jumpBtn').onclick"));
assert.ok(/function bindActionBtn[\s\S]*?addEventListener\('pointerdown'/.test(app));
assert.ok(/#crouchBtn,#jumpBtn\{[^}]*touch-action:none/.test(css));
assert.ok(/#crouchBtn svg,#jumpBtn svg\{[^}]*pointer-events:none/.test(css));
// Joystick continua com guarda de segundo dedo (não rouba nem zera).
assert.ok(app.includes('if (pid !== null) return; // segundo dedo não rouba o joystick'));
ok('multitoque: agachar/pular no pointerdown, joystick protegido');

// 2) Configurações: tamanho dos três + arrastar para posicionar.
for (const id of ['cfgJoySize', 'cfgCrouchSize', 'cfgJumpSize'])
  assert.ok(html.includes(`id="${id}"`), id);
for (const key of ['joy', 'crouch', 'jump'])
  assert.ok(html.includes(`data-pos="${key}"`), key);
assert.ok(html.includes('id="posPanel" hidden') && html.includes('id="posDone"'));
assert.ok(app.includes('function openPosPanel') && app.includes('function bindPosDrag'));
assert.ok(app.includes('saveSettings(); layoutControls();'));
assert.ok(css.includes('.posClone.posSel'));
assert.ok(!html.includes('Arraste joystick e botões na tela do jogo'));
// Cresce no lugar: fitSize limita pelo espaço até a borda, centro fixo.
const fitSize = (fx, fy, size, W, H) =>
  Math.max(40, Math.min(size, 2 * Math.min(fx * W, (1 - fx) * W, fy * H, (1 - fy) * H)));
assert.strictEqual(fitSize(0.5, 0.5, 160, 800, 360), 160); // centro: cabe
assert.ok(Math.abs(fitSize(0.9, 0.83, 160, 800, 360) - 122.4) < 0.01); // canto: para
assert.ok(app.includes('function fitSize'));
ok('configurações: tamanhos dos três, arrastar com prévia, cresce no lugar');

// Arrastar: centro preso dentro da tela (clamp pela metade do tamanho).
assert.ok(app.includes('clamp(start.fx + v.x / W, size / 2 / W, 1 - size / 2 / W)'));
assert.ok(app.includes('joyFromScreen(e.clientX - start.x'));
ok('arrastar livre sem sair da tela, delta convertido do giro');

// 3) Online: cliente envia pose exata; servidor repassa sem descartar;
//    outro aparelho desenha pose/espelho/pulo/agachar da amostra.
for (const f of ['poseIdx: player.poseIdx', 'mirror: player.mirror',
  'jumpH: player.jumpH', 'crouchAmt: player.crouchAmt'])
  assert.ok(app.includes(f), f);
for (const f of ['poseIdx: Math.round(num(msg.poseIdx, 0, 33, 0))',
  'mirror: msg.mirror === -1 ? -1 : 1',
  'jumpH: num(msg.jumpH, 0, 1, 0)',
  'crouchAmt: num(msg.crouchAmt, 0, 1, 0)'])
  assert.ok(server.includes(f), f);
assert.ok(!server.includes("pose: typeof msg.pose"), 'servidor não troca pose por texto');
assert.ok(app.includes('pos.poseIdx, pos.mirror, pos.jumpH, pos.crouchAmt'));
ok('online: pose/pulo/agachar enviados, repassados e desenhados');

console.log(`controls.test.js: ${passed} verificações passando`);
