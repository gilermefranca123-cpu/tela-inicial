// Testes da arte final portada: arquivos originais íntegros (sha256 do
// assets.json exportado do jogo), geometria e ligação no cliente.
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const client = path.join(__dirname, '..', 'client');
const assetsDir = path.join(client, 'assets');
const meta = JSON.parse(fs.readFileSync(path.join(assetsDir, 'assets.json'), 'utf8'));

let passed = 0;
const ok = (name) => { passed++; console.log('  ok -', name); };
const sha = (file) => crypto.createHash('sha256')
  .update(fs.readFileSync(path.join(assetsDir, file))).digest('hex');

// 128 folhas desenhadas aprovadas (8 personagens x 4 cabelos x 4 blusas)
assert.strictEqual(meta.folhasDePoses.length, 128);
for (const f of meta.folhasDePoses) {
  assert.strictEqual(fs.statSync(path.join(assetsDir, f.arquivo)).size, f.bytes, f.arquivo);
  assert.strictEqual(sha(f.arquivo), f.sha256, 'sha256 ' + f.arquivo);
  assert.strictEqual(f.larguraPx, 2460); assert.strictEqual(f.alturaPx, 2280);
}
ok('128 folhas aprovadas íntegras pelo sha256 (8 x 4 cabelos x 4 blusas)');

// mapa em imagem única + geometria real
assert.strictEqual(sha(meta.mapa.arquivo), meta.mapa.sha256);
assert.strictEqual(meta.mapa.mundo.largura, 10.4);
assert.strictEqual(meta.mapa.mundo.altura, 13.25);
assert.deepStrictEqual([meta.mapa.inicio.x, meta.mapa.inicio.y], [5.2, 10.59]);
assert.strictEqual(meta.mapa.colisores.length, 33);
assert.strictEqual(meta.mapa.portas.length, 2);
assert.ok(meta.mapa.portas.every((p) => p.x === 7.0 && p.w === 1.2), 'portas alinhadas');
ok('mapa casa.webp íntegro, mundo/início/portas/33 colisores da geometria real');

// 34 poses, conjuntos completos
assert.strictEqual(meta.folha.poses.length, 34);
const conjuntos = Object.values(meta.folha.conjuntos).flat();
assert.strictEqual(new Set(conjuntos).size, 34);
assert.ok(conjuntos.every((i) => i >= 0 && i < 34));
ok('34 poses em conjuntos de parado/andar/agachar/pular por direção');

// miniaturas das 128 combinações (avatar/quadradinho/prévia)
for (const slug of ['gregory', 'jinx', 'bartolomeu', 'ekko', 'miracula',
  'valeria', 'serena', 'dante'])
  for (let h = 1; h <= 4; h++)
    for (let t = 1; t <= 4; t++) {
      const p = path.join(assetsDir, 'thumbs', `${slug}-cabelo-${h}-blusa-${t}.webp`);
      assert.ok(fs.statSync(p).size > 1000, p);
    }
ok('miniaturas das 128 combinações presentes');

// ligação no cliente (ant bug): folha única por background-position,
// mapa deslizando, carregamento real, colisão pelos colisores exportados
const app = fs.readFileSync(path.join(client, 'app.js'), 'utf8');
for (const needle of ['backgroundPosition', "'casa.webp'", 'loadAssetsJson',
  'COLLIDERS', 'posePos', 'sheetFile', 'i < 34']) {
  assert.ok(app.includes(needle), 'app.js contém ' + needle);
}
assert.ok(!app.includes('drawHouse'), 'desenho simples da etapa 1 removido');
// Canvas só compõe a folha de roupas uma vez ao carregar (composeSheet/
// composeThumb); o jogo em si continua um elemento com background-position.
assert.strictEqual((app.match(/getContext\('2d'/g) || []).length, 3,
  'canvas só na composição folha/miniatura/máscara, nunca desenhando o jogo');
const css = fs.readFileSync(path.join(client, 'styles.css'), 'utf8');
assert.ok(css.includes("url('assets/casa.webp')") && css.includes('background-size:600% 600%'));
ok('cliente ligado à arte final no formato ant bug, sem o desenho simples');

console.log(`art.test.js: ${passed} verificações passando`);
