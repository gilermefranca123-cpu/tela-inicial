// Arte v21: 35 personagens padrão, uma folha 6x6 (34 poses, célula
// 410x380) e uma miniatura por personagem em client/assets/, mapa em
// imagem única com a geometria real e ligação no cliente (ant bug).
// Enquanto a arte v21 não for integrada em client/assets/, as
// verificações de folha/miniatura falham dizendo o arquivo que falta.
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

// Dimensões de um WebP (VP8X/VP8/VP8L) sem dependência.
function webpSize(file) {
  const b = fs.readFileSync(file);
  assert.strictEqual(b.toString('ascii', 0, 4), 'RIFF', file);
  assert.strictEqual(b.toString('ascii', 8, 12), 'WEBP', file);
  const fmt = b.toString('ascii', 12, 16);
  if (fmt === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (fmt === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (fmt === 'VP8L') {
    const n = b.readUInt32LE(21);
    return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)];
  }
  throw new Error('WebP desconhecido: ' + file);
}

// mapa em imagem única + geometria real
assert.strictEqual(sha(meta.mapa.arquivo), meta.mapa.sha256);
assert.strictEqual(meta.mapa.mundo.largura, 10.4);
assert.strictEqual(meta.mapa.mundo.altura, 13.25);
assert.deepStrictEqual([meta.mapa.inicio.x, meta.mapa.inicio.y], [5.2, 10.59]);
assert.strictEqual(meta.mapa.colisores.length, 33);
assert.strictEqual(meta.mapa.portas.length, 2);
assert.ok(meta.mapa.portas.every((p) => p.x === 7.0 && p.w === 1.2), 'portas alinhadas');
ok('mapa casa.webp íntegro, mundo/início/portas/33 colisores da geometria real');

const SLUGS = ['gregory', 'jinx', 'bartolomeu', 'ekko', 'miracula', 'valeria',
  'serena', 'dante', 'valentina', 'rafaela', 'yasmin', 'giovanna', 'larissa',
  'helena', 'alice', 'sofia', 'manuela', 'clara', 'teresa', 'aurora', 'isabela',
  'bruno', 'rafael', 'diego', 'andre', 'lucas', 'pedro', 'thiago', 'felipe',
  'gustavo', 'enzo', 'caio', 'rex', 'tiobag', 'kn'];
assert.strictEqual(SLUGS.length, 35);

// Uma folha por personagem: 6x6 células de 410x380 = 2460x2280, 34 poses.
for (const slug of SLUGS) {
  const file = slug + '-sheet.webp';
  const p = path.join(assetsDir, file);
  assert.ok(fs.existsSync(p),
    'arte v21 ainda não integrada em client/assets/: ' + file);
  assert.ok(fs.statSync(p).size > 50000, file + ' tamanho');
  assert.deepStrictEqual(webpSize(p), [2460, 2280], file + ' 6x6 de 410x380');
}
ok('35 folhas 6x6 (34 poses) presentes em client/assets/');

// Uma miniatura por personagem (avatar/quadradinho do seletor).
for (const slug of SLUGS) {
  const file = 'thumbs/' + slug + '.webp';
  const p = path.join(assetsDir, file);
  assert.ok(fs.existsSync(p),
    'arte v21 ainda não integrada em client/assets/: ' + file);
  assert.ok(fs.statSync(p).size > 500, file + ' tamanho');
  const [w, h] = webpSize(p);
  assert.ok(w > 0 && h > 0, file + ' dimensões');
}
ok('35 miniaturas presentes em client/assets/thumbs/');

// Ligação no cliente (ant bug): folha única por background-position,
// mapa deslizando, carregamento real das 34 poses, sem canvas.
const app = fs.readFileSync(path.join(client, 'app.js'), 'utf8');
for (const needle of ['backgroundPosition', "'casa.webp'", 'loadAssetsJson',
  'COLLIDERS', 'posePos', 'sheetFile', 'i < 34']) {
  assert.ok(app.includes(needle), 'app.js contém ' + needle);
}
assert.ok(!app.includes("getContext('2d'"), 'sem canvas: nada de compor folha');
const css = fs.readFileSync(path.join(client, 'styles.css'), 'utf8');
assert.ok(css.includes("url('assets/casa.webp?v=23')"), 'mapa versionado v23');
assert.strictEqual((css.match(/background-size:600% 600%/g) || []).length, 2,
  'folha 6x6 no sprite e no carregamento');
ok('cliente ligado à arte no formato ant bug, mapa ?v=23');

console.log(`art.test.js: ${passed} verificações passando`);
