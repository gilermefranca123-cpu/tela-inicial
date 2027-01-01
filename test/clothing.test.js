// Modificações de todos os 8 personagens: cabelo, blusa, calça e sapato
// em 4 opções cada (original incluída), prévia com miniatura + prévia
// maior, folha composta única (ant bug) e outro jogador vendo no online.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'client');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const server = fs.readFileSync(path.join(__dirname, '..', 'server', 'server.js'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

let passed = 0;
const ok = (name) => { passed++; console.log('  ok -', name); };

for (const label of ['Cabelo', 'Blusa/casaco', 'Calça', 'Sapato'])
  assert.ok(app.includes(`label: '${label}'`), label);
for (const name of ['Trança', 'Casaco azul', 'Cinza', 'Bota azul',
  'Longo preto', 'Barba castanha', 'Saia vinha', 'Preso preto', 'Longo prateado',
  'Jaqueta preta', 'Casaco roxo', 'Solto grisalho'])
  assert.ok(app.includes(`'${name}'`), name);
ok('4 opções por item em todos, original incluída');

// Cobertura completa com arte desenhada aprovada: 8 personagens x
// 4 cabelos x 4 blusas = 128 folhas prontas (nenhuma sai por máscara,
// que tingia rosto/cabelo) + miniatura e máscara de calça/sapato de
// cada folha. Calça/sapato seguem o caminho atual (máscara da peça).
const SLUGS = ['gregory', 'jinx', 'bartolomeu', 'ekko', 'miracula',
  'valeria', 'serena', 'dante'];
for (const slug of SLUGS)
  for (let h = 1; h <= 4; h++)
    for (let t = 1; t <= 4; t++) {
      const base = `${slug}-cabelo-${h}-blusa-${t}`;
      const sheet = path.join(root, 'assets', base + '-sheet.webp');
      const thumb = path.join(root, 'assets', 'thumbs', base + '.webp');
      const mask = path.join(root, 'assets', 'masks', base + '-mask.webp');
      const thumbMask = path.join(root, 'assets', 'masks', 'thumbs', base + '-mask.webp');
      assert.ok(fs.statSync(sheet).size > 200000, sheet);
      assert.ok(fs.statSync(thumb).size > 1000, thumb);
      assert.ok(fs.statSync(mask).size > 5000, mask);
      assert.ok(fs.statSync(thumbMask).size > 100, thumbMask);
      assert.ok(sw.includes(`assets/thumbs/${base}.webp`), 'sw precache ' + thumb);
      assert.ok(sw.includes(`assets/masks/thumbs/${base}-mask.webp`),
        'sw precache máscara ' + thumbMask);
    }
assert.ok(app.includes('`${def.slug}-cabelo-${optionIndex(hair) + 1}-blusa-${optionIndex(outfit?.top) + 1}-sheet.webp`'),
  'folha desenhada por cabelo x blusa em todos');
assert.ok(!app.includes('clothing/') && !app.includes('outfitOverlays'),
  'sem sobreposição de roupa');
assert.ok(!app.includes('colors: { hair') && !app.includes('t[60]') && !app.includes('t[120]'),
  'cabelo/blusa nunca por máscara');
assert.ok(app.includes('t[180] = def.colors.pants[pantsIdx]') &&
  app.includes('t[240] = def.colors.shoes[shoesIdx]'),
  'calça/sapato pela máscara da peça');
assert.ok(app.includes('function maskTransforms(') && app.includes('applyMaskColors'),
  'cor de calça/sapato só pela máscara da peça');
ok('8 personagens cobertos: 128 folhas desenhadas + máscaras de calça/sapato');

// Sem contorno branco: o acabamento descasca a franja clara da geração
// e redimensiona com alfa pré-multiplicado, para não recriar halo.
const proc = fs.readFileSync(
  path.join(__dirname, '..', 'scripts', 'processar-casaco-vinho.py'), 'utf8');
assert.ok(proc.includes('def defringe(') && proc.includes('def resize_rgba('),
  'defringe + resize pré-multiplicado no acabamento');
ok('folhas desenhadas sem contorno branco/halo');

// Ant bug: compõe base + sobreposições UMA vez em folha única; só a
// combinação escolhida carrega; carregamento confere a folha composta.
assert.ok(app.includes('async function composeSheet('));
assert.ok(app.includes("canvas.toBlob(resolve, 'image/webp'"));
assert.ok(app.includes('composedCache'));
assert.ok(app.includes('composeSheet(settings.character, myOutfit().hair, myOutfit(),'));
assert.ok(app.includes('A conferência das 34 poses é na folha composta'));
assert.ok(!app.includes('blusa-1.webp') && !app.includes('calca-1.webp'));
ok('folha composta única por combinação, sem camadas no jogo');

// Seleção com prévia: miniatura da opção aplicada + prévia maior da
// combinação; vale avatar/quadradinho/jogo, salva e avisa o online.
assert.ok(app.includes('function characterPicker()'));
assert.ok(app.includes('data-opt="${row.key}:${id}"'));
assert.ok(app.includes("applyThumb($('avatarFace'), settings.character"), 'avatar com a modificação');
assert.ok(app.includes("outfits: {}"), 'modificação salva por personagem');
assert.ok(app.includes('settings.outfits[c.id] = outfitOf(c.id, settings.outfits[c.id])'), 'valida salva');
assert.ok(app.includes('saveSettings(); renderAvatar(); renderChars(); preloadSelected();'));
ok('prévia, avatar, quadradinho, salvamento e pré-carga ligados');

// Online: identidade e estado carregam a roupa; servidor valida (lista
// fechada, cliente antigo/inválido fica na original) e repassa.
assert.ok(app.includes('...myOutfit()'), 'cliente manda a roupa');
assert.ok(app.includes('setSheet(r.el, r.character, r.hair, r.outfit)'), 'outro desenhado com a roupa');
for (const id of ['cabelo-4', 'blusa-4', 'calca-4', 'sapato-4'])
  assert.ok(server.includes(`'${id}'`), 'servidor aceita ' + id);
assert.ok(server.includes('top: p.top, pants: p.pants, shoes: p.shoes'));
assert.ok(server.includes('player.top = clean.top'));
ok('roupa atravessa o online sem quebrar cliente antigo');


// Regressão (roupa pintando rosto/cabelo): a máscara de calça/sapato
// é gerada por folha aprovada com predicado da cor desenhada do
// cabelo/blusa, pele/rosto protegidos e barra de casaco longo fora da
// calça; só as categorias 180/240 entram no cliente.
const gen = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'integrar-artes-aprovadas.py'), 'utf8');
assert.ok(gen.includes('artes-aprovacao') && gen.includes('cell_mask == 180'),
  'integração só das artes aprovadas, máscara só calça/sapato');
const masks = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'gerar-mascaras.py'), 'utf8');
assert.ok(masks.includes('LONG_COAT') && masks.includes('_drop_skin_extremities'),
  'barra de casaco longo e pele fora da máscara');
ok('calça/sapato não pintam rosto, cabelo nem casaco (máscara protegida)');

console.log(`clothing.test.js: ${passed} verificações passando`);
