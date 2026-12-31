// Atualização simples: ao abrir com internet, busca a versão nova;
// sem internet, abre a última guardada. O jogo online sempre usa a rede.
const CACHE = 'tela-inicial-v14';
const ASSETS = [
  './', 'index.html', 'styles.css?v=14', 'app.js?v=14',
  'manifest.webmanifest', 'icon.svg', 'assets/assets.json', 'assets/casa.webp',
  'assets/thumbs/gregory-preso.webp', 'assets/thumbs/gregory-curto.webp', 'assets/thumbs/gregory-solto.webp', 'assets/thumbs/jinx.webp',
  'assets/thumbs/bartolomeu.webp', 'assets/thumbs/ekko.webp', 'assets/thumbs/miracula.webp', 'assets/thumbs/gregory-preso-casaco-vinho.webp',
  'assets/thumbs/gregory-preso-casaco-verde.webp', 'assets/thumbs/gregory-curto-casaco-vinho.webp', 'assets/thumbs/gregory-curto-casaco-verde.webp', 'assets/thumbs/gregory-solto-casaco-vinho.webp',
  'assets/thumbs/gregory-solto-casaco-verde.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-1-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-1-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-1-sapato-2.webp',
  'assets/clothing/thumbs/gregory-cabelo-1-blusa-1-sapato-3.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-2-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-2-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-2-sapato-2.webp',
  'assets/clothing/thumbs/gregory-cabelo-1-blusa-2-sapato-3.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-3-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-3-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-1-blusa-3-sapato-2.webp',
  'assets/clothing/thumbs/gregory-cabelo-1-blusa-3-sapato-3.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-1-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-1-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-1-sapato-2.webp',
  'assets/clothing/thumbs/gregory-cabelo-2-blusa-1-sapato-3.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-2-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-2-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-2-sapato-2.webp',
  'assets/clothing/thumbs/gregory-cabelo-2-blusa-2-sapato-3.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-3-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-3-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-2-blusa-3-sapato-2.webp',
  'assets/clothing/thumbs/gregory-cabelo-2-blusa-3-sapato-3.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-1-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-1-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-1-sapato-2.webp',
  'assets/clothing/thumbs/gregory-cabelo-3-blusa-1-sapato-3.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-2-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-2-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-2-sapato-2.webp',
  'assets/clothing/thumbs/gregory-cabelo-3-blusa-2-sapato-3.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-3-calca-2.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-3-calca-3.webp', 'assets/clothing/thumbs/gregory-cabelo-3-blusa-3-sapato-2.webp',
  'assets/clothing/thumbs/gregory-cabelo-3-blusa-3-sapato-3.webp'];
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
