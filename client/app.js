'use strict';
/* Tela Inicial — pacote instalável com a arte final portada do jogo atual.
   Ant bug: folha de poses única por personagem/variante (animar é só mover
   o background-position de um elemento), só o selecionado (e quem está na
   sala) carrega, mapa em imagem única que a câmera só desliza,
   carregamento real conferindo as 34 poses antes de entrar.
   Online: movimento direto entre aparelhos (WebRTC, STUN liberado);
   reserva pelo servidor em conexão permanente (WebSocket).
   Outro personagem: desliza só entre posições reais, nunca passa do ponto.

   Personagens e modificações: 8 personagens, todos com cabelo, blusa,
   calça e sapato em 4 opções cada (a 1ª é a original). A arte de cada
   estilo já vem desenhada numa folha base; variante de cor é aplicada
   ao carregar, uma vez, só nos pixels da máscara daquela peça
   (scripts/gerar-mascaras.py), compondo uma folha única — sem repintar
   rosto/cabelo e sem camadas no jogo. Gregory mantém os casacos
   desenhados (vinho/verde) e as sobreposições de calça/sapato já
   aprovadas; o novo entra pelo mesmo caminho de máscara. */
// Cor alvo de variante: [matiz, saturação, escala de luz, soma de luz].
// Cores dessaturadas no tom sombrio da arte (antes verde/azul/
 // vermelho estouravam e o "preto" do cabelo saía azul/roxo).
const C = {
  vinho: [348, 0.42, 0.95, 0.01], verde: [112, 0.34, 0.9, 0],
  azul: [212, 0.4, 0.82, 0.01, 0.5], preto: [230, 0.05, 0.34, 0, 0.3],
  marrom: [25, 0.42, 1.0, 0.01], cinza: [220, 0.06, 1.2, 0.04, 0.62],
  roxo: [272, 0.36, 1.0, 0.01], vermelho: [352, 0.45, 1.12, 0.02],
  prateado: [220, 0.06, 1.65, 0.12, 0.8], castanho: [24, 0.4, 0.92, 0],
};
const CHARACTERS = [
  { id: 'personagem-1', name: 'Gregory', slug: 'gregory',
    hairs: ['Preso', 'Curto', 'Solto', 'Trança'],
    tops: ['Colete', 'Casaco vinho', 'Casaco verde', 'Casaco azul'],
    pants: ['Preta', 'Marrom', 'Azul escura', 'Cinza'],
    shoes: ['Bota preta', 'Bota marrom', 'Bota vinho', 'Bota azul'],
    colors: { hair: null, top: [null, C.vinho, C.verde, C.azul],
      pants: [null, C.marrom, C.azul, C.cinza],
      shoes: [null, C.marrom, C.vinho, C.azul] } },
  { id: 'personagem-2', name: 'Jinx', slug: 'jinx',
    sheet: 'character2-sheet.webp', sheetAlt: 'character2-hair2-sheet.webp',
    thumb: 'jinx.webp', thumbAlt: 'jinx-longo.webp',
    hairs: ['Curto cobre', 'Longo cobre', 'Curto preto', 'Longo preto'],
    tops: ['Casaco preto', 'Casaco vinho', 'Casaco verde', 'Casaco azul'],
    pants: ['Preta', 'Marrom', 'Azul', 'Cinza'],
    shoes: ['Bota preta', 'Bota marrom', 'Bota vinha', 'Bota azul'],
    colors: { hair: C.preto, top: [null, C.vinho, C.verde, C.azul],
      pants: [null, C.marrom, C.azul, C.cinza],
      shoes: [null, C.marrom, C.vinho, C.azul] } },
  { id: 'personagem-3', name: 'Bartolomeu', slug: 'bartolomeu',
    sheet: 'character3-sheet.webp', sheetAlt: 'character3-hair2-sheet.webp',
    thumb: 'bartolomeu.webp', thumbAlt: 'bartolomeu-cabelo.webp',
    hairs: ['Careca', 'Curto grisalho', 'Barba castanha', 'Curto castanho'],
    tops: ['Jaqueta verde-azulada', 'Jaqueta vinha', 'Jaqueta marrom', 'Jaqueta azul'],
    pants: ['Marrom', 'Preta', 'Azul', 'Cinza'],
    shoes: ['Bota marrom', 'Bota preta', 'Bota vinha', 'Bota azul'],
    colors: { hair: C.castanho, top: [null, C.vinho, C.marrom, C.azul],
      pants: [null, C.preto, C.azul, C.cinza],
      shoes: [null, C.preto, C.vinho, C.azul] } },
  { id: 'personagem-4', name: 'Ekko', slug: 'ekko',
    sheet: 'character4-sheet.webp', sheetAlt: 'character4-hair2-sheet.webp',
    thumb: 'ekko.webp', thumbAlt: 'ekko-preso.webp',
    hairs: ['Bagunçado loiro', 'Preso loiro', 'Bagunçado preto', 'Preso preto'],
    tops: ['Jaqueta roxa', 'Jaqueta verde', 'Jaqueta vinha', 'Jaqueta azul'],
    pants: ['Azul', 'Preta', 'Marrom', 'Cinza'],
    shoes: ['Bota cinza', 'Bota preta', 'Bota marrom', 'Bota vinha'],
    colors: { hair: C.preto, top: [null, C.verde, C.vinho, C.azul],
      pants: [null, C.preto, C.marrom, C.cinza],
      shoes: [null, C.preto, C.marrom, C.vinho] } },
  { id: 'personagem-5', name: 'Miracula', slug: 'miracula',
    sheet: 'character5-sheet.webp', sheetAlt: 'character5-hair2-sheet.webp',
    thumb: 'miracula.webp', thumbAlt: 'miracula-curto.webp',
    hairs: ['Longo prateado', 'Curto prateado', 'Longo preto', 'Curto preto'],
    tops: ['Jaqueta verde', 'Jaqueta vinha', 'Jaqueta preta', 'Jaqueta azul'],
    pants: ['Saia preta', 'Saia marrom', 'Saia azul', 'Saia vinha'],
    shoes: ['Bota preta', 'Bota marrom', 'Bota vinha', 'Bota azul'],
    colors: { hair: C.preto, top: [null, C.vinho, C.preto, C.azul],
      pants: [null, C.marrom, C.azul, C.vinho],
      shoes: [null, C.marrom, C.vinho, C.azul] } },
  // Nomes provisórios dos novos (Daniel nomeia depois).
  { id: 'personagem-6', name: 'Valéria', slug: 'valeria',
    sheet: 'character6-sheet.webp', sheetAlt: 'character6-hair2-sheet.webp',
    thumb: 'valeria.webp', thumbAlt: 'valeria-curto.webp',
    hairs: ['Tranças pretas', 'Curto cacheado', 'Tranças vermelhas', 'Curto ruivo'],
    tops: ['Jaqueta vinha', 'Jaqueta verde', 'Jaqueta azul', 'Jaqueta preta'],
    pants: ['Preta', 'Marrom', 'Azul', 'Cinza'],
    shoes: ['Bota preta', 'Bota marrom', 'Bota vinha', 'Bota azul'],
    colors: { hair: C.vermelho, top: [null, C.verde, C.azul, C.preto],
      pants: [null, C.marrom, C.azul, C.cinza],
      shoes: [null, C.marrom, C.vinho, C.azul] } },
  { id: 'personagem-7', name: 'Serena', slug: 'serena',
    sheet: 'character7-sheet.webp', sheetAlt: 'character7-hair2-sheet.webp',
    thumb: 'serena.webp', thumbAlt: 'serena-preso.webp',
    hairs: ['Solto preto', 'Preso preto', 'Solto prateado', 'Preso prateado'],
    tops: ['Casaco verde-azulado', 'Casaco vinho', 'Casaco roxo', 'Casaco preto'],
    pants: ['Preta', 'Marrom', 'Azul', 'Cinza'],
    shoes: ['Bota preta', 'Bota marrom', 'Bota vinho', 'Bota azul'],
    colors: { hair: C.prateado, top: [null, C.vinho, C.roxo, C.preto],
      pants: [null, C.marrom, C.azul, C.cinza],
      shoes: [null, C.marrom, C.vinho, C.azul] } },
  { id: 'personagem-8', name: 'Dante', slug: 'dante',
    sheet: 'character8-sheet.webp', sheetAlt: 'character8-hair2-sheet.webp',
    thumb: 'dante.webp', thumbAlt: 'dante-solto.webp',
    hairs: ['Curto preto', 'Solto preto', 'Curto grisalho', 'Solto grisalho'],
    tops: ['Jaqueta marrom', 'Jaqueta preta', 'Jaqueta verde', 'Jaqueta vinha'],
    pants: ['Preta', 'Marrom', 'Azul', 'Cinza'],
    shoes: ['Bota preta', 'Bota marrom', 'Bota vinha', 'Bota azul'],
    colors: { hair: C.prateado, top: [null, C.preto, C.verde, C.vinho],
      pants: [null, C.marrom, C.azul, C.cinza],
      shoes: [null, C.marrom, C.vinho, C.azul] } },
];
const charDef = (id) => CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
const OPTION_KEYS = [
  { key: 'hair', label: 'Cabelo', prefix: 'cabelo', names: 'hairs' },
  { key: 'top', label: 'Blusa/casaco', prefix: 'blusa', names: 'tops' },
  { key: 'pants', label: 'Calça', prefix: 'calca', names: 'pants' },
  { key: 'shoes', label: 'Sapato', prefix: 'sapato', names: 'shoes' },
];
const optionId = (prefix, i) => prefix + '-' + (i + 1);
const optionIndex = (id) => {
  const n = parseInt(String(id || '').split('-')[1], 10);
  return n >= 1 && n <= 4 ? n - 1 : 0;
};
// Modificação válida de um personagem (valor salvo/antigo fora da lista
// volta para a original, sem quebrar).
const outfitOf = (character, src) => {
  const o = src && typeof src === 'object' ? src : {};
  return {
    hair: optionId('cabelo', optionIndex(o.hair)),
    top: optionId('blusa', optionIndex(o.top)),
    pants: optionId('calca', optionIndex(o.pants)),
    shoes: optionId('sapato', optionIndex(o.shoes)),
  };
};
const outfitName = (character, key, id) => {
  const def = OPTION_KEYS.find((k) => k.key === key);
  return charDef(character)[def.names][optionIndex(id)] || '';
};
// Gregory: casaco vinho/verde já desenhado por cabelo (1-4); o azul
// sai da base vinho pela máscara precisa (só pixels do casaco).
const HAIR_NAMES = { 'cabelo-1': 'preso', 'cabelo-2': 'curto',
  'cabelo-3': 'solto', 'cabelo-4': 'tranca' };
const COAT_NAMES = { 'blusa-2': 'vinho', 'blusa-3': 'verde' };
const GREGORY_SHEETS = { 'cabelo-1': 'character-sheet.webp',
  'cabelo-2': 'character-hair2-sheet.webp', 'cabelo-3': 'character-hair3-sheet.webp',
  'cabelo-4': 'character-hair4-sheet.webp' };
const GREGORY_THUMBS = { 'cabelo-1': 'gregory-preso.webp',
  'cabelo-2': 'gregory-curto.webp', 'cabelo-3': 'gregory-solto.webp',
  'cabelo-4': 'gregory-tranca.webp' };
function sheetFile(character, hair, outfit) {
  const def = charDef(character);
  if (def.id === 'personagem-1') {
    const coat = COAT_NAMES[outfit?.top] || (outfit?.top === 'blusa-4' ? 'vinho' : null);
    if (coat && HAIR_NAMES[hair])
      return `character-hair${hair.slice(-1)}-casaco-${coat}-sheet.webp`;
    return GREGORY_SHEETS[hair] || GREGORY_SHEETS['cabelo-1'];
  }
  return optionIndex(hair) % 2 === 1 ? def.sheetAlt : def.sheet;
}
function thumbFile(character, hair, outfit) {
  const def = charDef(character);
  if (def.id === 'personagem-1') {
    const coat = COAT_NAMES[outfit?.top] || (outfit?.top === 'blusa-4' ? 'vinho' : null);
    if (coat && HAIR_NAMES[hair]) return `gregory-${HAIR_NAMES[hair]}-casaco-${coat}.webp`;
    return GREGORY_THUMBS[hair] || GREGORY_THUMBS['cabelo-1'];
  }
  return optionIndex(hair) % 2 === 1 ? def.thumbAlt : def.thumb;
}
const maskFile = (sheet) => 'masks/' + sheet.replace('-sheet.webp', '-mask.webp');
const thumbMaskFile = (thumb) => 'masks/thumbs/' + thumb.replace('.webp', '-mask.webp');
// Calça/sapato do Gregory (cabelos 1-3, opções 2-3) continuam nas
// sobreposições derivadas já aprovadas; o resto vai pela máscara.
const outfitOverlays = (character, hair, outfit) =>
  (character === 'personagem-1' && hair !== 'cabelo-4'
    ? [outfit.pants, outfit.shoes].filter((id) => id.endsWith('-2') || id.endsWith('-3'))
        .map((id) => `clothing/gregory-${hair}-${outfit.top === 'blusa-4' ? 'blusa-2' : outfit.top}-${id}.webp`)
    : []);
// Variantes de cor aplicadas pela máscara: categoria -> cor alvo.
function maskTransforms(character, hair, outfit) {
  const def = charDef(character);
  const t = {};
  const hairIdx = optionIndex(hair);
  if (def.colors.hair && hairIdx >= 2) t[60] = def.colors.hair;
  const topIdx = optionIndex(outfit.top);
  if (def.id === 'personagem-1') {
    if (topIdx === 3) t[120] = def.colors.top[3];
  } else if (topIdx > 0) t[120] = def.colors.top[topIdx];
  const pantsIdx = optionIndex(outfit.pants);
  const shoesIdx = optionIndex(outfit.shoes);
  const gregoryOld = def.id === 'personagem-1' && hair !== 'cabelo-4';
  if (pantsIdx > 0 && !(gregoryOld && pantsIdx < 3)) t[180] = def.colors.pants[pantsIdx];
  if (shoesIdx > 0 && !(gregoryOld && shoesIdx < 3)) t[240] = def.colors.shoes[shoesIdx];
  return t;
}
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Configurações por jogador, guardadas no aparelho (app próprio: liberado).
const store = {
  get(k, d) { try { const v = localStorage.getItem('ti-' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ti-' + k, JSON.stringify(v)); } catch {} },
};
const settings = Object.assign(
  { character: 'personagem-1', hair: 'cabelo-1', top: 'blusa-1', pants: 'calca-1', shoes: 'sapato-1',
    outfits: {}, charSize: 35, speed: 80, joySize: 120,
    crouchSize: 80, jumpSize: 80,
    joy: [0.12, 0.78], crouch: [0.75, 0.82], jump: [0.9, 0.83] },
  store.get('settings', {}));
if (!CHARACTERS.some((c) => c.id === settings.character)) settings.character = 'personagem-1';
// Modificação salva por personagem; formato antigo (só Gregory) migra.
if (!settings.outfits || typeof settings.outfits !== 'object') settings.outfits = {};
if (!settings.outfits['personagem-1'])
  settings.outfits['personagem-1'] = outfitOf('personagem-1', settings);
for (const c of CHARACTERS)
  settings.outfits[c.id] = outfitOf(c.id, settings.outfits[c.id]);
const myOutfit = () => settings.outfits[settings.character];
const syncLegacyOutfit = () => Object.assign(settings, myOutfit());
syncLegacyOutfit();
settings.charSize = clamp(+settings.charSize || 35, 20, 120);
settings.speed = clamp(+settings.speed || 80, 50, 200);
settings.joySize = clamp(+settings.joySize || 120, 96, 224);
settings.crouchSize = clamp(+settings.crouchSize || 80, 56, 160);
settings.jumpSize = clamp(+settings.jumpSize || 80, 56, 160);
for (const k of ['joy', 'crouch', 'jump']) {
  const p = settings[k];
  settings[k] = [clamp(+p?.[0] || 0.5, 0, 1), clamp(+p?.[1] || 0.5, 0, 1)];
}
const saveSettings = () => store.set('settings', settings);
const myId = store.get('playerId', null) || (() => {
  const id = 'p-' + Math.random().toString(36).slice(2, 12); store.set('playerId', id); return id;
})();
const me = () => CHARACTERS.find((c) => c.id === settings.character) || CHARACTERS[0];

// ---------- geometria (assets.json exportado do jogo; valores de reserva) ----------
const WORLD = { w: 10.4, h: 13.25 };
let COLLIDERS = [];
let assetsReady = null;
function loadAssetsJson() {
  if (!assetsReady) {
    assetsReady = fetch('assets/assets.json').then((r) => {
      if (!r.ok) throw new Error('assets.json ' + r.status);
      return r.json();
    }).then((d) => {
      if (d && d.mapa) {
        WORLD.w = d.mapa.mundo.largura; WORLD.h = d.mapa.mundo.altura;
        COLLIDERS = (d.mapa.colisores || []).map((c) => ({ x: c.x, y: c.y, w: c.w, h: c.h }));
      }
      return d;
    }).catch((e) => { assetsReady = null; throw e; });
  }
  return assetsReady;
}

// ---------- carregamento real das imagens (folha/mapa), com progresso ----------
const imageCache = new Map(); // arquivo -> {img, promise}
function loadImage(file, onProgress) {
  const hit = imageCache.get(file);
  if (hit && hit.img) { if (onProgress) onProgress(1); return Promise.resolve(hit.img); }
  if (hit && hit.promise) return hit.promise;
  const entry = { img: null, promise: null };
  entry.promise = (async () => {
    const url = 'assets/' + file;
    let blob = null;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(file + ' ' + res.status);
      const total = +res.headers.get('content-length') || 0;
      if (res.body && total > 0) {
        const reader = res.body.getReader(); const chunks = []; let got = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value); got += value.length;
          if (onProgress) onProgress(Math.min(0.9, got / total * 0.9));
        }
        blob = new Blob(chunks, { type: 'image/webp' });
      } else blob = await res.blob();
    } catch (e) {
      imageCache.delete(file); throw e;
    }
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    try { await img.decode(); } catch { /* decode falhou: onload abaixo decide */ }
    if (!img.naturalWidth) {
      await new Promise((resolve, reject) => {
        img.onload = resolve; img.onerror = () => reject(new Error(file));
        if (img.complete && img.naturalWidth) resolve();
      });
    }
    entry.img = img;
    if (onProgress) onProgress(1);
    return img;
  })();
  imageCache.set(file, entry);
  return entry.promise;
}
// Folha composta (base desenhada + variantes de cor pela máscara +
// sobreposições aprovadas do Gregory) guardada por combinação: compõe
// uma vez ao carregar, depois é uma imagem só, como sempre foi.
const composedCache = new Map(); // chave -> {url, promise}
const composedKey = (character, hair, outfit) =>
  [character, hair, outfit.top, outfit.pants, outfit.shoes].join('|');
// Recolore só os pixels da máscara de cada peça (rosto/pele fora dela),
// preservando luz e sombra do desenho.
function applyMaskColors(ctx, width, height, maskImg, transforms) {
  const cats = Object.keys(transforms);
  if (!cats.length) return;
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const mc = document.createElement('canvas');
  mc.width = width; mc.height = height;
  const mctx = mc.getContext('2d', { willReadFrequently: true });
  mctx.drawImage(maskImg, 0, 0, width, height);
  const m = mctx.getImageData(0, 0, width, height).data;
  for (let i = 0; i < d.length; i += 4) {
    const target = transforms[m[i]];
    if (!target || d[i + 3] < 20) continue;
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    let l = (mx + mn) / 2;
    l = Math.min(target[4] ?? 0.62, l * target[2] + target[3]);
    const h = target[0] / 360, s = target[1];
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const pp = 2 * l - q;
    const hue2rgb = (t) => {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return pp + (q - pp) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return pp + (q - pp) * (2 / 3 - t) * 6;
      return pp;
    };
    d[i] = Math.round(hue2rgb(h + 1 / 3) * 255);
    d[i + 1] = Math.round(hue2rgb(h) * 255);
    d[i + 2] = Math.round(hue2rgb(h - 1 / 3) * 255);
  }
  ctx.putImageData(img, 0, 0);
}
async function composeSheet(character, hair, outfit, onProgress) {
  const base = sheetFile(character, hair, outfit);
  const overlays = outfitOverlays(character, hair, outfit);
  const transforms = maskTransforms(character, hair, outfit);
  if (!overlays.length && !Object.keys(transforms).length) {
    await loadImage(base, onProgress);
    return 'assets/' + base;
  }
  const key = composedKey(character, hair, outfit);
  const hit = composedCache.get(key);
  if (hit && hit.url) { if (onProgress) onProgress(1); return hit.url; }
  if (hit && hit.promise) return hit.promise;
  const entry = { url: null, promise: null };
  entry.promise = (async () => {
    const mask = Object.keys(transforms).length ? maskFile(base) : null;
    const files = [base, ...overlays, ...(mask ? [mask] : [])];
    let done = 0;
    const imgs = await Promise.all(files.map((f) =>
      loadImage(f, (pr) => { if (onProgress) onProgress((done + pr) / files.length); })
        .then((img) => { done++; if (onProgress) onProgress(done / files.length); return img; })));
    const canvas = document.createElement('canvas');
    canvas.width = imgs[0].naturalWidth; canvas.height = imgs[0].naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(imgs[0], 0, 0);
    if (mask) applyMaskColors(ctx, canvas.width, canvas.height, imgs[imgs.length - 1], transforms);
    for (let i = 1; i <= overlays.length; i++) ctx.drawImage(imgs[i], 0, 0);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.92));
    if (!blob) throw new Error('compor folha');
    const url = URL.createObjectURL(blob);
    const check = new Image(); check.src = url;
    try { await check.decode(); } catch { /* onload decide abaixo */ }
    if (!check.naturalWidth) throw new Error('folha composta');
    entry.url = url;
    if (onProgress) onProgress(1);
    return url;
  })().catch((e) => { composedCache.delete(key); throw e; });
  composedCache.set(key, entry);
  return entry.promise;
}
// Miniatura composta (avatar/quadradinho/prévia): mesma composição da
// folha, em miniatura, uma vez por combinação.
const thumbCache = new Map();
function composeThumb(character, hair, outfit) {
  const thumb = thumbFile(character, hair, outfit);
  const overlays = outfitOverlays(character, hair, outfit)
    .map((f) => f.replace('clothing/', 'clothing/thumbs/'));
  const transforms = maskTransforms(character, hair, outfit);
  if (!overlays.length && !Object.keys(transforms).length)
    return Promise.resolve('assets/thumbs/' + thumb);
  const key = composedKey(character, hair, outfit);
  if (!thumbCache.has(key)) {
    thumbCache.set(key, (async () => {
      const mask = Object.keys(transforms).length ? thumbMaskFile(thumb) : null;
      const files = ['thumbs/' + thumb, ...overlays, ...(mask ? [mask] : [])];
      const imgs = await Promise.all(files.map((f) => loadImage(f)));
      const canvas = document.createElement('canvas');
      canvas.width = imgs[0].naturalWidth; canvas.height = imgs[0].naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(imgs[0], 0, 0);
      if (mask) applyMaskColors(ctx, canvas.width, canvas.height, imgs[imgs.length - 1], transforms);
      for (let i = 1; i <= overlays.length; i++) ctx.drawImage(imgs[i], 0, 0);
      return canvas.toDataURL('image/webp', 0.9);
    })().catch(() => 'assets/thumbs/' + thumb));
  }
  return thumbCache.get(key);
}
// Aplica a miniatura com a modificação escolhida; mostra a base na hora
// e troca pela composta quando pronta (sem piscar nem ficar vazia).
function applyThumb(img, character, hair, outfit) {
  const key = composedKey(character, hair, outfit);
  img.dataset.thumbKey = key;
  img.src = 'assets/thumbs/' + thumbFile(character, hair, outfit);
  composeThumb(character, hair, outfit).then((url) => {
    if (img.isConnected && img.dataset.thumbKey === key) img.src = url;
  });
}
// Pré-carrega no menu só o selecionado (+ mapa), reaproveitando o cache.
function preloadSelected() {
  loadAssetsJson().catch(() => {});
  composeSheet(settings.character, myOutfit().hair, myOutfit()).catch(() => {});
  loadImage('casa.webp').catch(() => {});
}

// ---------- poses (folha 6x6, 34 poses; ordem do jogo atual) ----------
const POSES = {
  idleFront: 0,
  walk: { front: [1, 2, 3, 4], side: [5, 6, 7, 8], back: [9, 10, 11, 12] },
  crouchWalk: { front: [14, 15, 16, 15], side: [18, 19, 20, 19], back: [22, 23, 24, 23] },
  crouchIdle: { front: 13, side: 17, back: 21 },
  idle: { front: 0, side: 6, back: 10 },
  jump: { front: [25, 26, 27], side: [28, 29, 30], back: [31, 32, 33] },
};
const posePos = (idx) => `${(idx % 6) * 20}% ${Math.floor(idx / 6) * 20}%`;

// ---------- estado do jogo ----------
const player = {
  x: 5.2, y: 10.59, dirKind: 'front', facing: 1, phase: 0,
  crouch: false, crouchAmt: 0, jumpT: -1, jumpMove: 1,
  poseIdx: 0, mirror: 1, jumpH: 0, moving: false,
};
const remotes = new Map(); // id -> {name, character, hair, samples, lastSeq, el, sheet}
let mode = 'menu'; // menu | loading | solo | online
let seq = 0;
const cam = { x: 0, y: 0, init: false };

// ---------- elementos dos personagens (um elemento por personagem) ----------
function makeCharEl() {
  const root = document.createElement('div'); root.className = 'char';
  const shadow = document.createElement('div'); shadow.className = 'shadow';
  const sprite = document.createElement('div'); sprite.className = 'sprite';
  const name = document.createElement('div'); name.className = 'name';
  root.append(shadow, sprite, name);
  $('chars').appendChild(root);
  return { root, shadow, sprite, name, sheet: null, poseIdx: -1 };
}
let myEl = null;
function setSheet(el, character, hair, outfitSrc) {
  const outfit = outfitOf(character, { ...outfitSrc, hair });
  const key = composedKey(character, hair, outfit);
  if (el.sheet === key) return;
  el.sheet = key;
  // Base na hora (nunca vazio); folha composta troca uma vez, já pronta.
  el.sprite.style.backgroundImage = `url('assets/${sheetFile(character, hair, outfit)}')`;
  composeSheet(character, hair, outfit).then((url) => {
    if (el.sheet === key) el.sprite.style.backgroundImage = `url('${url}')`;
  }).catch(() => {});
}
function setPose(el, idx) {
  if (el.poseIdx === idx) return;
  el.poseIdx = idx;
  el.sprite.style.backgroundPosition = posePos(idx);
}

// ---------- medidas / câmera ----------
function stageSize() {
  const g = $('stage');
  return { w: g.clientWidth || innerWidth, h: g.clientHeight || innerHeight };
}
function charHFor(sizeCfg) {
  const { w, h } = stageSize();
  const vmin = Math.min(w, h);
  return Math.min(clamp(220, 0.72 * vmin, 384) * (sizeCfg / 100), 0.88 * vmin);
}
function layoutWorld() {
  const { h } = stageSize();
  const unitPx = h / 4.5;
  const world = $('world');
  world.style.width = WORLD.w * unitPx + 'px';
  world.style.height = WORLD.h * unitPx + 'px';
  return unitPx;
}
function sizeCharEl(el, sizeCfg) {
  const charH = charHFor(sizeCfg);
  const sheetW = charH * 820 / 760;
  el.sprite.style.width = sheetW + 'px';
  el.sprite.style.height = charH + 'px';
  el.sprite.style.left = -sheetW / 2 + 'px';
  el.sprite.style.top = -charH + 'px';
  const sw = charH * 500 / 760 * 0.72, sh = sw * 0.3;
  el.shadow.style.width = sw + 'px';
  el.shadow.style.height = sh + 'px';
  el.shadow.style.left = -sw / 2 + 'px';
  el.shadow.style.top = -sh / 2 + 'px';
  el.name.style.bottom = charH + 4 + 'px';
  return charH;
}

// ---------- colisão (caixa dos pés, um eixo por vez, desliza na parede) ----------
function collides(x, y, hw, hd) {
  for (const r of COLLIDERS) {
    if (x - hw < r.x + r.w && x + hw > r.x && y - hd < r.y + r.h && y + hd > r.y) return true;
  }
  return false;
}
function movePlayer(dx, dy, unitPx) {
  const charUnits = charHFor(settings.charSize) / unitPx;
  const hw = charUnits * 0.11, hd = charUnits * 0.055;
  for (let s = 0; s < 2; s++) {
    const nx = player.x + dx / 2, ny = player.y + dy / 2;
    if (!collides(nx, player.y, hw, hd)) player.x = nx;
    if (!collides(player.x, ny, hw, hd)) player.y = ny;
  }
  player.x = clamp(player.x, hw, WORLD.w - hw);
  player.y = clamp(player.y, hd, WORLD.h - hd);
}

// ---------- rede ----------
let ws = null, roomCode = null, iceServers = [];
const peers = new Map(); // id -> {pc, dc, open}
let directCount = 0;

function wsUrl() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return proto + '//' + location.host;
}
function connect() {
  return new Promise((resolve, reject) => {
    if (ws && ws.readyState === WebSocket.OPEN) return resolve(ws);
    ws = new WebSocket(wsUrl());
    const timer = setTimeout(() => reject(new Error('timeout')), 10000);
    ws.onopen = () => { clearTimeout(timer); resolve(ws); };
    ws.onerror = () => { clearTimeout(timer); reject(new Error('conexão')); };
    ws.onmessage = onWsMessage;
    ws.onclose = () => {
      if (mode === 'online') { setMsg('Conexão caiu. Você continua sozinho.'); updatePill(); }
    };
  });
}
const wsSend = (obj) => { if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj)); };

function onWsMessage(ev) {
  let msg; try { msg = JSON.parse(ev.data); } catch { return; }
  if (msg.type === 'joined') {
    roomCode = msg.code; iceServers = msg.iceServers || [];
    for (const r of remotes.values()) r.el.root.remove();
    remotes.clear();
    for (const p of msg.players) if (p.id !== myId) addRemote(p);
    setMsg('Sala ' + roomCode + ' — passe o código pra quem for jogar.');
    enterGame('online');
    for (const id of remotes.keys()) startPeer(id, myId < id); // um lado oferece
  } else if (msg.type === 'player-joined') {
    const isNew = !remotes.has(msg.player.id);
    addRemote(msg.player);
    if (isNew && mode === 'online') startPeer(msg.player.id, myId < msg.player.id);
    updatePill();
  } else if (msg.type === 'player-left') {
    const r = remotes.get(msg.id);
    if (r) r.el.root.remove();
    remotes.delete(msg.id); closePeer(msg.id); updatePill();
  } else if (msg.type === 'signal') {
    onSignal(msg.from, msg.data);
  } else if (msg.type === 'state') {
    onRemoteState(msg.id, msg.state);
  } else if (msg.type === 'error') {
    setMsg(msg.error === 'full' ? 'Sala cheia (5 pessoas).'
      : msg.error === 'bad-code' ? 'Código inválido. Confere o código.'
      : 'Sala não encontrada. Confere o código.');
  }
}

function addRemote(p) {
  let r = remotes.get(p.id);
  if (!r) {
    r = { samples: [], lastSeq: -1, el: makeCharEl(), name: p.name,
      character: p.character, hair: p.hair, outfit: outfitOf(p.character, p), size: settings.charSize };
    remotes.set(p.id, r);
  }
  r.name = p.name || r.name; r.character = p.character || r.character; r.hair = p.hair || r.hair;
  r.outfit = outfitOf(r.character, { ...r.outfit, ...p });
  setSheet(r.el, r.character, r.hair, r.outfit);
  r.el.name.textContent = r.name || '';
  if (p.state) onRemoteState(p.id, p.state);
}
function onRemoteState(id, s) {
  const r = remotes.get(id); if (!r || !s) return;
  if (typeof s.seq === 'number' && s.seq <= r.lastSeq) return; // atrasado não volta
  r.lastSeq = s.seq;
  r.samples.push({ t: performance.now(), x: s.x, y: s.y,
    poseIdx: typeof s.poseIdx === 'number' ? s.poseIdx : 0,
    mirror: s.mirror === -1 ? -1 : 1,
    jumpH: clamp(+s.jumpH || 0, 0, 1), crouchAmt: clamp(+s.crouchAmt || 0, 0, 1) });
  if (r.samples.length > 30) r.samples.splice(0, r.samples.length - 30);
  if (s.name) { r.name = s.name; r.el.name.textContent = s.name; }
  if (s.character || s.hair || s.top || s.pants || s.shoes) {
    r.character = s.character || r.character; r.hair = s.hair || r.hair;
    r.outfit = outfitOf(r.character, { ...r.outfit, ...s });
    setSheet(r.el, r.character, r.hair, r.outfit);
  }
  if (s.size) r.size = clamp(+s.size, 20, 120);
}

// WebRTC direto; se não abrir, o relay WebSocket carrega (reserva).
async function startPeer(id, offerer) {
  if (peers.has(id) || typeof RTCPeerConnection === 'undefined') return;
  const pc = new RTCPeerConnection({ iceServers });
  const peer = { pc, dc: null, open: false };
  peers.set(id, peer);
  pc.onicecandidate = (e) => { if (e.candidate) wsSend({ type: 'signal', to: id, data: { ice: e.candidate } }); };
  pc.onconnectionstatechange = () => {
    if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) {
      // tenta de novo espaçado, sem reiniciar negociação viva
      setTimeout(() => { closePeer(id); if (remotes.has(id) && mode === 'online') startPeer(id, myId < id); }, 12000);
    }
    updatePill();
  };
  const wire = (dc) => {
    peer.dc = dc;
    dc.onopen = () => { peer.open = true; directCount++; updatePill(); };
    dc.onclose = () => { if (peer.open) directCount--; peer.open = false; updatePill(); };
    dc.onmessage = (e) => { try { const s = JSON.parse(e.data); onRemoteState(id, s); } catch {} };
  };
  if (offerer) {
    wire(pc.createDataChannel('move', { ordered: false, maxRetransmits: 0 }));
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    wsSend({ type: 'signal', to: id, data: { sdp: pc.localDescription } });
  } else {
    pc.ondatachannel = (e) => wire(e.channel);
  }
}
async function onSignal(from, data) {
  if (!peers.has(from)) await startPeer(from, false);
  const peer = peers.get(from); if (!peer || !data) return;
  try {
    if (data.sdp) {
      await peer.pc.setRemoteDescription(data.sdp);
      if (data.sdp.type === 'offer') {
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        wsSend({ type: 'signal', to: from, data: { sdp: peer.pc.localDescription } });
      }
    } else if (data.ice) {
      await peer.pc.addIceCandidate(data.ice);
    }
  } catch { /* negociação falhou: reserva continua */ }
}
function closePeer(id) {
  const peer = peers.get(id); if (!peer) return;
  if (peer.open) directCount--;
  try { peer.pc.close(); } catch {}
  peers.delete(id);
}

// Envio do movimento: direto pra quem abriu; reserva só pra quem não abriu.
let lastSent = 0;
function sendState(now) {
  if (mode !== 'online' || now - lastSent < 33) return; // ~30/s
  lastSent = now;
  const s = { seq: ++seq, sentAt: Date.now(), x: player.x, y: player.y,
    poseIdx: player.poseIdx, mirror: player.mirror, jumpH: player.jumpH,
    crouchAmt: player.crouchAmt, size: settings.charSize,
    name: me().name, character: settings.character, ...myOutfit() };
  let needRelay = false;
  for (const [id, peer] of peers) {
    if (peer.open && peer.dc.readyState === 'open') peer.dc.send(JSON.stringify(s));
    else needRelay = true;
  }
  if (needRelay || peers.size < remotes.size) wsSend({ type: 'state', ...s });
}

// Posição do outro: interpola entre amostras reais, com atrasinho estável;
// nunca extrapola além da amostra mais nova (não anda demais).
function remotePos(r, now) {
  const s = r.samples;
  if (!s.length) return null;
  const renderT = now - 120;
  if (renderT <= s[0].t) return s[0];
  for (let i = 1; i < s.length; i++) {
    if (s[i].t >= renderT) {
      const a = s[i - 1], b = s[i];
      const f = (renderT - a.t) / Math.max(1, b.t - a.t);
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f,
        poseIdx: b.poseIdx, mirror: b.mirror,
        jumpH: a.jumpH + (b.jumpH - a.jumpH) * f,
        crouchAmt: a.crouchAmt + (b.crouchAmt - a.crouchAmt) * f };
    }
  }
  return s[s.length - 1];
}

// ---------- telas / carregamento real ----------
const show = (id, on) => { $(id).hidden = !on; };
function setMsg(t) { $('onlineMsg').textContent = t; }
function updatePill() {
  const pill = $('pill');
  if (mode !== 'online' || !roomCode) { pill.hidden = true; return; }
  const total = remotes.size + 1;
  const path = remotes.size === 0 ? 'só você'
    : directCount >= remotes.size ? 'conexão direta'
    : directCount > 0 ? 'direto parcial'
    : peers.size ? 'conectando direto…' : 'conexão reserva';
  pill.textContent = 'Sala ' + roomCode + ' · ' + total + (total === 1 ? ' jogador' : ' jogadores') + ' · ' + path;
  pill.hidden = false;
}
let pendingMode = 'solo';
async function enterGame(m) {
  pendingMode = m;
  mode = 'loading';
  show('menu', false); show('game', false); show('loading', true);
  show('loadRetry', false); show('loadBack', false);
  $('loadMsg').textContent = '';
  const sprite = $('loadSprite');
  sprite.style.backgroundImage = `url('assets/${sheetFile(settings.character, myOutfit().hair, myOutfit())}')`;
  let composedUrl = null;
  const setPct = (p) => {
    const v = Math.round(clamp(p, 0, 1) * 100);
    $('loadBar').value = v; $('loadPct').textContent = v + '%';
  };
  try {
    setPct(0);
    await loadAssetsJson(); setPct(0.05);
    // Baixa/decodifica folha do selecionado e mapa, progresso pelos bytes.
    let sheetP = 0, mapP = 0;
    const upd = () => setPct(0.05 + 0.75 * (sheetP * 0.7 + mapP * 0.3));
    await Promise.all([
      composeSheet(settings.character, myOutfit().hair, myOutfit(),
        (p) => { sheetP = p; upd(); }).then((url) => { composedUrl = url; }),
      loadImage('casa.webp', (p) => { mapP = p; upd(); }),
    ]);
    // A conferência das 34 poses é na folha composta, a que entra no jogo.
    if (composedUrl) sprite.style.backgroundImage = `url('${composedUrl}')`;
    // Confere pose a pose (34) na folha já decodificada antes de entrar.
    for (let i = 0; i < 34; i++) {
      sprite.style.backgroundPosition = posePos(i);
      setPct(0.8 + 0.2 * (i + 1) / 34);
      await new Promise((r) => requestAnimationFrame(r));
    }
    setPct(1);
  } catch (e) {
    $('loadMsg').textContent = 'Não consegui carregar o personagem. Confere a internet e tenta de novo.';
    show('loadRetry', true); show('loadBack', true);
    return;
  }
  mode = m;
  if (!myEl) myEl = makeCharEl();
  setSheet(myEl, settings.character, myOutfit().hair, myOutfit());
  myEl.name.textContent = me().name;
  cam.init = false;
  show('loading', false); show('game', true);
  layoutControls(); layoutWorld(); updatePill();
}
$('loadRetry').onclick = () => enterGame(pendingMode);
$('loadBack').onclick = () => { mode = 'menu'; show('loading', false); show('menu', true); preloadSelected(); };
function backToMenu() {
  if (mode === 'online') {
    wsSend({ type: 'leave' });
    for (const id of [...peers.keys()]) closePeer(id);
    for (const r of remotes.values()) r.el.root.remove();
    remotes.clear(); roomCode = null;
  }
  mode = 'menu';
  show('game', false); show('menu', true); updatePill();
  renderAvatar(); preloadSelected();
}

// ---------- menu / personagens / configurações ----------
function renderAvatar() {
  applyThumb($('avatarFace'), settings.character, myOutfit().hair, myOutfit());
  $('avatarName').textContent = me().name;
}
// Prévia de modificação (todos os personagens): prévia maior com a
// combinação escolhida e, em cada opção, a miniatura já com aquela
// opção aplicada sobre a combinação atual do personagem.
const thumbAttrs = (character, outfit) =>
  `data-thumb-char="${character}" data-thumb-hair="${outfit.hair}" data-thumb-top="${outfit.top}" data-thumb-pants="${outfit.pants}" data-thumb-shoes="${outfit.shoes}"`;
function characterPicker() {
  const def = me();
  const outfit = myOutfit();
  const rows = OPTION_KEYS.map((k) => ({ ...k, selected: outfit[k.key],
    options: def[k.names].map((name, i) => [optionId(k.prefix, i), name]) }));
  const summary = def.name + ' — '
    + OPTION_KEYS.map((k) => outfitName(def.id, k.key, outfit[k.key])).join(' · ');
  return '<div class="hairBox">'
    + `<div class="hairPreview"><img alt="" ${thumbAttrs(def.id, outfit)}>`
    + `<span>Prévia: ${summary}</span></div>`
    + '<div class="hairOptions">'
    + rows.map((row) => `<span>${row.label}:</span><div class="hairBtns">`
        + row.options.map(([id, name]) => {
            const oOutfit = { ...outfit, [row.key]: id };
            return `<button class="hairBtn ${row.selected === id ? 'sel' : ''}" data-opt="${row.key}:${id}" aria-pressed="${row.selected === id}">`
              + `<img alt="" ${thumbAttrs(def.id, oOutfit)}><span>${name}</span></button>`;
          }).join('')
        + '</div>').join('')
    + '</div></div>';
}
function renderChars() {
  const panel = $('charPanel');
  panel.innerHTML = '<div class="slots">' + CHARACTERS.map((c) =>
    `<button class="slot ${c.id === settings.character ? 'sel' : ''}" data-char="${c.id}">
       <span class="box"><img alt="" ${thumbAttrs(c.id, settings.outfits[c.id])}></span>
       <span class="slotName">${c.name}</span></button>`).join('') + '</div>'
    + characterPicker();
  panel.querySelectorAll('img[data-thumb-char]').forEach((img) =>
    applyThumb(img, img.dataset.thumbChar, img.dataset.thumbHair, outfitOf(img.dataset.thumbChar, {
      hair: img.dataset.thumbHair, top: img.dataset.thumbTop,
      pants: img.dataset.thumbPants, shoes: img.dataset.thumbShoes })));
  const changed = () => {
    syncLegacyOutfit();
    saveSettings(); renderAvatar(); renderChars(); preloadSelected();
    wsSend({ type: 'identity', player: identity() });
  };
  panel.querySelectorAll('[data-char]').forEach((b) => b.onclick = () => {
    settings.character = b.dataset.char; changed();
  });
  panel.querySelectorAll('[data-opt]').forEach((b) => b.onclick = () => {
    const [key, id] = b.dataset.opt.split(':');
    if (myOutfit()[key] === id) return; // já é essa: prévia já está nela
    settings.outfits[settings.character] = { ...myOutfit(), [key]: id };
    changed();
  });
}
// Toque direto no pointerdown (não espera o clique sintetizado, que em
// tela girada pode se perder), com trava para o clique seguinte não
// abrir e fechar de novo no mesmo toque.
function bindTap(el, fn) {
  let last = 0;
  const run = (e) => {
    const now = performance.now();
    if (now - last < 600) return;
    last = now; e.preventDefault(); fn();
  };
  el.addEventListener('pointerdown', run);
  el.addEventListener('click', run);
}
bindTap($('avatarBtn'), () => { const p = $('charPanel'); p.hidden = !p.hidden; if (!p.hidden) renderChars(); });
bindTap($('gearBtn'), () => {
  const p = $('settingsPanel'); p.hidden = !p.hidden;
  $('menuCenter').style.visibility = p.hidden ? '' : 'hidden'; // Jogar some nas configurações
  $('cfgCharSize').value = settings.charSize; $('cfgSpeed').value = settings.speed;
  $('cfgJoySize').value = settings.joySize;
  $('cfgCrouchSize').value = settings.crouchSize; $('cfgJumpSize').value = settings.jumpSize;
});
$('cfgCharSize').oninput = (e) => { settings.charSize = clamp(+e.target.value, 20, 120); saveSettings(); };
$('cfgSpeed').oninput = (e) => { settings.speed = clamp(+e.target.value, 50, 200); saveSettings(); };
// Tamanho cresce no lugar: se não couber onde está (canto), o aumento
// para no maior tamanho que cabe ali, sem empurrar o controle.
function sizeSlider(id, key, sizeKey, min, max) {
  $(id).oninput = (e) => {
    const { w, h } = stageSize();
    settings[sizeKey] = clamp(Math.min(+e.target.value, fitSize(key, max, w, h)), min, max);
    e.target.value = settings[sizeKey];
    saveSettings(); layoutControls();
  };
}
sizeSlider('cfgJoySize', 'joy', 'joySize', 96, 224);
sizeSlider('cfgCrouchSize', 'crouch', 'crouchSize', 56, 160);
sizeSlider('cfgJumpSize', 'jump', 'jumpSize', 56, 160);
document.querySelectorAll('[data-pos]').forEach((b) =>
  b.onclick = () => openPosPanel(b.dataset.pos));
$('playBtn').onclick = () => enterGame('solo');
$('onlineBtn').onclick = () => show('onlinePanel', true);
$('onlineBack').onclick = () => show('onlinePanel', false);
$('backBtn').onclick = backToMenu;
const identity = () => ({ id: myId, name: me().name, character: settings.character, ...myOutfit() });
$('createBtn').onclick = async () => {
  setMsg('Criando sala…');
  try { await connect(); wsSend({ type: 'create', player: identity() }); }
  catch { setMsg('Não consegui conectar no servidor. Confere a internet.'); }
};
$('joinBtn').onclick = async () => {
  const code = $('codeInput').value.trim();
  if (!code) return setMsg('Cola o código da sala.');
  setMsg('Entrando…');
  try { await connect(); wsSend({ type: 'join', code, player: identity() }); }
  catch { setMsg('Não consegui conectar no servidor. Confere a internet.'); }
};

// ---------- controles ----------
const joyVec = { x: 0, y: 0 };
const CTL_SIZE = { joy: 'joySize', crouch: 'crouchSize', jump: 'jumpSize' };
const CTL_EL = { joy: 'joy', crouch: 'crouchBtn', jump: 'jumpBtn' };
// Maior tamanho que cabe sem sair da tela, com o centro onde está.
function fitSize(key, size, W, H) {
  const [fx, fy] = settings[key];
  return Math.max(40, Math.min(size, 2 * Math.min(fx * W, (1 - fx) * W, fy * H, (1 - fy) * H)));
}
function placeCtl(el, key, W, H) {
  const size = fitSize(key, settings[CTL_SIZE[key]], W, H);
  const [fx, fy] = settings[key];
  el.style.width = el.style.height = size + 'px';
  el.style.left = fx * W - size / 2 + 'px';
  el.style.top = fy * H - size / 2 + 'px';
  return size;
}
function layoutControls() {
  const { w: W, h: H } = stageSize();
  for (const key of Object.keys(CTL_EL)) placeCtl($(CTL_EL[key]), key, W, H);
}

// Arrastar para posicionar (configurações): prévia dos três controles
// nos tamanhos/posições salvos; arrasta o escolhido livre pela tela,
// sem sair dela, e salva. Pronto volta às configurações.
const POS_NAMES = { joy: 'o joystick', crouch: 'o botão de agachar', jump: 'o botão de pular' };
let posKey = null;
function openPosPanel(key) {
  posKey = key;
  show('settingsPanel', false);
  const panel = $('posPanel');
  panel.querySelectorAll('.posClone').forEach((el) => el.remove());
  for (const k of Object.keys(CTL_EL)) {
    const clone = $(CTL_EL[k]).cloneNode(true);
    clone.removeAttribute('id');
    clone.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
    clone.classList.remove('on');
    clone.classList.add('posClone');
    clone.dataset.key = k;
    if (k === key) clone.classList.add('posSel');
    panel.appendChild(clone);
    placeCtl(clone, k, stageSize().w, stageSize().h);
    if (k === key) bindPosDrag(clone, k);
  }
  $('posHint').textContent = 'Arraste ' + POS_NAMES[key] + ' para onde quiser';
  show('posPanel', true);
}
function bindPosDrag(el, key) {
  let pid = null, start = null;
  el.addEventListener('pointerdown', (e) => {
    if (pid !== null) return;
    pid = e.pointerId; start = { x: e.clientX, y: e.clientY, fx: settings[key][0], fy: settings[key][1] };
    try { el.setPointerCapture(pid); } catch {}
    e.preventDefault();
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid || !start) return;
    const { w: W, h: H } = stageSize();
    // Delta do dedo em coordenadas da tela -> coordenadas do jogo girado.
    const v = joyFromScreen(e.clientX - start.x, e.clientY - start.y, stageMatrix());
    const size = fitSize(key, settings[CTL_SIZE[key]], W, H);
    settings[key] = [
      clamp(start.fx + v.x / W, size / 2 / W, 1 - size / 2 / W),
      clamp(start.fy + v.y / H, size / 2 / H, 1 - size / 2 / H),
    ];
    placeCtl(el, key, W, H);
  });
  const end = (e) => {
    if (e.pointerId !== pid) return;
    pid = null; start = null; saveSettings(); layoutControls();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('lostpointercapture', end);
}
$('posDone').onclick = () => {
  show('posPanel', false); show('settingsPanel', true); layoutControls();
};
// O delta do dedo vem em coordenadas da tela; o jogo pode estar girado
// (retrato = paisagem virada). Em vez de chutar o sinal pela orientação,
// lê a rotação REAL do palco (matriz do transform) e desfaz ela: dedo
// para a direita visual do jogo sempre vira +x do jogo, em qualquer
// orientação ou sentido de giro. matrix(a,b,c,d) leva jogo->tela;
// a inversa (rotação pura) é a transposta.
function joyFromScreen(sx, sy, m) {
  if (!m) return { x: sx, y: sy };
  return { x: m.a * sx + m.b * sy, y: m.c * sx + m.d * sy };
}
function stageMatrix() {
  const t = getComputedStyle($('stage')).transform;
  if (!t || t === 'none') return null;
  const n = t.match(/-?[\d.]+(?:e-?\d+)?/g);
  if (!n || n.length < 4) return null;
  return { a: +n[0], b: +n[1], c: +n[2], d: +n[3] };
}
function bindJoystick() {
  const joy = $('joy'), knob = $('joyKnob');
  let pid = null;
  joy.addEventListener('pointerdown', (e) => {
    if (pid !== null) return; // segundo dedo não rouba o joystick
    pid = e.pointerId;
    try { joy.setPointerCapture(pid); } catch {}
    e.preventDefault(); move(e);
  });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === pid) move(e); });
  const end = (e) => { if (e.pointerId === pid) { pid = null; joyVec.x = joyVec.y = 0; knob.style.transform = 'translate(-50%,-50%)'; } };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
  joy.addEventListener('lostpointercapture', end);
  function move(e) {
    const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const v = joyFromScreen(e.clientX - cx, e.clientY - cy, stageMatrix());
    let dx = v.x / (r.width / 2), dy = v.y / (r.height / 2);
    const len = Math.hypot(dx, dy); if (len > 1) { dx /= len; dy /= len; }
    joyVec.x = dx; joyVec.y = dy;
    knob.style.transform = `translate(calc(-50% + ${dx * r.width / 4}px), calc(-50% + ${dy * r.height / 4}px))`;
  }
}
// Agachar/pular respondem no pointerdown do PRÓPRIO dedo: com o outro
// dedo segurando o joystick, o clique sintetizado (onclick) se perdia e
// não dava pra agachar/pular andando. Multitoque de verdade: cada botão
// ouve o seu ponteiro, sem depender do joystick soltar.
function bindActionBtn(el, fn) {
  let suppressClick = false;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 1000);
    el.classList.add('pressed');
    fn();
  });
  const release = () => el.classList.remove('pressed');
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('lostpointercapture', release);
  el.addEventListener('click', () => { // teclado/acessibilidade
    if (suppressClick) { suppressClick = false; return; }
    fn();
  });
}
bindActionBtn($('crouchBtn'), () => {
  player.crouch = !player.crouch;
  $('crouchBtn').classList.toggle('on', player.crouch);
});
bindActionBtn($('jumpBtn'), () => {
  if (player.jumpT < 0) { player.jumpT = 0; player.jumpMove = player.crouch ? 0.5 : 1; }
});
bindJoystick();
addEventListener('resize', () => { layoutWorld(); layoutControls(); });

// ---------- movimento + desenho (câmera desliza a imagem única do mapa) ----------
function updatePlayer(dt, unitPx) {
  const mag = Math.hypot(joyVec.x, joyVec.y);
  const speedFactor = mag <= 0.12 ? 0 : Math.min(1, (mag - 0.12) / 0.88);
  player.moving = speedFactor > 0.03;
  const moveFactor = player.jumpT >= 0 ? player.jumpMove : (player.crouch ? 0.5 : 1);
  if (player.moving) {
    const nx = joyVec.x / mag, ny = joyVec.y / mag;
    // direção com histerese, como no jogo atual
    if (player.dirKind === 'side') {
      if (Math.abs(ny) > Math.abs(nx) * 1.25) player.dirKind = ny > 0 ? 'front' : 'back';
    } else if (Math.abs(nx) > Math.abs(ny) * 1.25) player.dirKind = 'side';
    else if (Math.abs(ny) >= Math.abs(nx)) player.dirKind = ny > 0 ? 'front' : 'back';
    if (player.dirKind === 'side' && Math.abs(nx) > 0.2) player.facing = nx > 0 ? 1 : -1;
    const speed = 2.34 * (settings.speed / 100) * moveFactor * speedFactor;
    movePlayer(nx * speed * dt, ny * speed * dt, unitPx);
    player.phase += dt * 9 * (settings.speed / 100) * moveFactor * speedFactor;
  }
  // agachar: transição suave; pose agachada quando passa da metade
  const target = player.crouch ? 1 : 0;
  player.crouchAmt += (target - player.crouchAmt) * (1 - Math.exp(-dt / 0.08));
  if (Math.abs(target - player.crouchAmt) < 0.01) player.crouchAmt = target;
  // pulo: 0,62s, poses subir/topo/descer, elevação senoidal
  if (player.jumpT >= 0) {
    player.jumpT += dt / 0.62;
    if (player.jumpT >= 1) { player.jumpT = -1; player.jumpH = 0; }
    else player.jumpH = Math.sin(Math.PI * player.jumpT);
  }
  const step = Math.floor(player.phase / (Math.PI / 2)) % 4;
  if (player.jumpT >= 0) {
    const set = POSES.jump[player.dirKind];
    player.poseIdx = set[player.jumpT < 0.36 ? 0 : player.jumpT < 0.64 ? 1 : 2];
  } else if (player.crouchAmt > 0.5) {
    player.poseIdx = player.moving ? POSES.crouchWalk[player.dirKind][step] : POSES.crouchIdle[player.dirKind];
  } else if (player.moving) {
    player.poseIdx = POSES.walk[player.dirKind][step];
  } else {
    player.poseIdx = POSES.idle[player.dirKind]; // parado mantém a direção
  }
  player.mirror = player.dirKind === 'side' ? player.facing : 1;
}

function drawChar(el, x, y, unitPx, sizeCfg, poseIdx, mirror, jumpH, crouchAmt, now, nameOn) {
  const charH = sizeCharEl(el, sizeCfg);
  el.root.style.transform = `translate(${x * unitPx}px, ${y * unitPx}px)`;
  el.root.style.zIndex = Math.round(y * 100);
  setPose(el, poseIdx);
  const jumping = jumpH > 0.001;
  const elev = jumpH * charH * 0.34;
  const squash = jumping ? 1 : 1 - 0.13 * Math.sin(Math.PI * crouchAmt);
  const breath = (!jumping && crouchAmt < 0.5) ? 1 + 0.008 * Math.sin(now / 700) : 1;
  const scale = (jumping ? 1.06 : 1) * breath;
  el.sprite.style.transform =
    `translateY(${-elev}px) scale(${mirror * scale}, ${scale * squash})`;
  const shScale = 1 - jumpH * 0.45;
  el.shadow.style.transform = `scale(${shScale})`;
  el.shadow.style.opacity = String(1 - jumpH * 0.45);
  el.name.style.display = nameOn ? '' : 'none';
  el.name.style.transform = `translate(-50%, ${-elev}px)`;
}

let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000)); lastT = now;
  if (mode !== 'solo' && mode !== 'online') return;
  const unitPx = layoutWorld();
  updatePlayer(dt, unitPx);
  sendState(now);
  // câmera: segue os pés com suavização, presa aos limites do mundo
  const { w, h } = stageSize();
  const visW = w / unitPx, visH = h / unitPx;
  const clampCam = (v, world, vis) => vis >= world ? (world - vis) / 2 : clamp(v, 0, world - vis);
  const tx = clampCam(player.x - visW / 2, WORLD.w, visW);
  const ty = clampCam(player.y - visH / 2, WORLD.h, visH);
  if (!cam.init) { cam.x = tx; cam.y = ty; cam.init = true; }
  const k = 1 - Math.exp(-dt / 0.09);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  $('world').style.transform = `translate(${-cam.x * unitPx}px, ${-cam.y * unitPx}px)`;
  if (myEl) {
    drawChar(myEl, player.x, player.y, unitPx, settings.charSize,
      player.poseIdx, player.mirror, player.jumpH, player.crouchAmt, now, mode === 'online');
  }
  for (const r of remotes.values()) {
    const pos = remotePos(r, now);
    if (!pos) { r.el.root.style.display = 'none'; continue; }
    r.el.root.style.display = '';
    drawChar(r.el, pos.x, pos.y, unitPx, r.size || settings.charSize,
      pos.poseIdx, pos.mirror, pos.jumpH, pos.crouchAmt, now, true);
  }
}
requestAnimationFrame(frame);
renderAvatar();
preloadSelected();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {});
  // Versão nova assumiu: recarrega uma vez para não jogar na versão velha.
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return; reloaded = true; location.reload();
  });
}
