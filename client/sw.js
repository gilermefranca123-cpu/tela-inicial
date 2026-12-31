// Atualização simples: ao abrir com internet, busca a versão nova;
// sem internet, abre a última guardada. O jogo online sempre usa a rede.
const CACHE = 'tela-inicial-v16';
const ASSETS = [
  './', 'index.html', 'styles.css?v=16', 'app.js?v=16',
  'manifest.webmanifest', 'icon.svg', 'assets/assets.json', 'assets/casa.webp',
  'assets/thumbs/bartolomeu-cabelo.webp', 'assets/thumbs/bartolomeu.webp', 'assets/thumbs/dante-solto.webp', 'assets/thumbs/dante.webp',
  'assets/thumbs/ekko-preso.webp', 'assets/thumbs/ekko.webp', 'assets/thumbs/gregory-curto-casaco-verde.webp', 'assets/thumbs/gregory-curto-casaco-vinho.webp',
  'assets/thumbs/gregory-curto.webp', 'assets/thumbs/gregory-preso-casaco-verde.webp', 'assets/thumbs/gregory-preso-casaco-vinho.webp', 'assets/thumbs/gregory-preso.webp',
  'assets/thumbs/gregory-solto-casaco-verde.webp', 'assets/thumbs/gregory-solto-casaco-vinho.webp', 'assets/thumbs/gregory-solto.webp', 'assets/thumbs/gregory-tranca-casaco-verde.webp', 'assets/thumbs/gregory-tranca-casaco-vinho.webp', 'assets/thumbs/gregory-tranca.webp',
  'assets/thumbs/jinx-longo.webp', 'assets/thumbs/jinx.webp', 'assets/thumbs/miracula-curto.webp', 'assets/thumbs/miracula.webp',
  'assets/thumbs/serena-preso.webp', 'assets/thumbs/serena.webp', 'assets/thumbs/valeria-curto.webp', 'assets/thumbs/valeria.webp',
  'assets/masks/thumbs/bartolomeu-cabelo-mask.webp', 'assets/masks/thumbs/bartolomeu-mask.webp', 'assets/masks/thumbs/dante-mask.webp', 'assets/masks/thumbs/dante-solto-mask.webp',
  'assets/masks/thumbs/ekko-mask.webp', 'assets/masks/thumbs/ekko-preso-mask.webp', 'assets/masks/thumbs/gregory-curto-casaco-verde-mask.webp', 'assets/masks/thumbs/gregory-curto-casaco-vinho-mask.webp',
  'assets/masks/thumbs/gregory-curto-mask.webp', 'assets/masks/thumbs/gregory-preso-casaco-verde-mask.webp', 'assets/masks/thumbs/gregory-preso-casaco-vinho-mask.webp', 'assets/masks/thumbs/gregory-preso-mask.webp',
  'assets/masks/thumbs/gregory-solto-casaco-verde-mask.webp', 'assets/masks/thumbs/gregory-solto-casaco-vinho-mask.webp', 'assets/masks/thumbs/gregory-solto-mask.webp', 'assets/masks/thumbs/gregory-tranca-casaco-verde-mask.webp', 'assets/masks/thumbs/gregory-tranca-casaco-vinho-mask.webp', 'assets/masks/thumbs/gregory-tranca-mask.webp',
  'assets/masks/thumbs/jinx-longo-mask.webp', 'assets/masks/thumbs/jinx-mask.webp', 'assets/masks/thumbs/miracula-curto-mask.webp', 'assets/masks/thumbs/miracula-mask.webp',
  'assets/masks/thumbs/serena-mask.webp', 'assets/masks/thumbs/serena-preso-mask.webp', 'assets/masks/thumbs/valeria-curto-mask.webp', 'assets/masks/thumbs/valeria-mask.webp',
  'assets/clothing/thumbs/gregory-cabelo-1-blusa-1-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-1-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-1-sapato-2.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-1-sapato-3.webp',
  'assets/clothing/thumbs/gregory-cabelo-1-blusa-2-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-2-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-2-sapato-2.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-2-sapato-3.webp',
  'assets/clothing/thumbs/gregory-cabelo-1-blusa-3-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-3-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-3-sapato-2.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-3-sapato-3.webp',
  'assets/clothing/thumbs/gregory-cabelo-2-blusa-1-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-1-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-1-sapato-2.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-1-sapato-3.webp',
  'assets/clothing/thumbs/gregory-cabelo-2-blusa-2-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-2-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-2-sapato-2.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-2-sapato-3.webp',
  'assets/clothing/thumbs/gregory-cabelo-2-blusa-3-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-3-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-3-sapato-2.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-3-sapato-3.webp',
  'assets/clothing/thumbs/gregory-cabelo-3-blusa-1-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-1-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-1-sapato-2.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-1-sapato-3.webp',
  'assets/clothing/thumbs/gregory-cabelo-3-blusa-2-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-2-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-2-sapato-2.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-2-sapato-3.webp',
  'assets/clothing/thumbs/gregory-cabelo-3-blusa-3-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-3-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-3-sapato-2.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-3-sapato-3.webp',];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) =>
    Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
