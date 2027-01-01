// Atualização simples: ao abrir com internet, busca a versão nova;
// sem internet, abre a última guardada. O jogo online sempre usa a rede.
const CACHE = 'tela-inicial-v17';
// Miniaturas das 128 combinações aprovadas (avatar/quadradinho/prévia)
// e máscaras de calça/sapato delas; folha de poses só a selecionada
// carrega (e fica no cache de uso), ant bug.
const ASSETS = [
  './', 'index.html', 'styles.css?v=17', 'app.js?v=17',
  'manifest.webmanifest', 'icon.svg', 'assets/assets.json', 'assets/casa.webp',
  'assets/thumbs/gregory-cabelo-1-blusa-1.webp', 'assets/thumbs/gregory-cabelo-1-blusa-2.webp', 'assets/thumbs/gregory-cabelo-1-blusa-3.webp', 'assets/thumbs/gregory-cabelo-1-blusa-4.webp',
  'assets/thumbs/gregory-cabelo-2-blusa-1.webp', 'assets/thumbs/gregory-cabelo-2-blusa-2.webp', 'assets/thumbs/gregory-cabelo-2-blusa-3.webp', 'assets/thumbs/gregory-cabelo-2-blusa-4.webp',
  'assets/thumbs/gregory-cabelo-3-blusa-1.webp', 'assets/thumbs/gregory-cabelo-3-blusa-2.webp', 'assets/thumbs/gregory-cabelo-3-blusa-3.webp', 'assets/thumbs/gregory-cabelo-3-blusa-4.webp',
  'assets/thumbs/gregory-cabelo-4-blusa-1.webp', 'assets/thumbs/gregory-cabelo-4-blusa-2.webp', 'assets/thumbs/gregory-cabelo-4-blusa-3.webp', 'assets/thumbs/gregory-cabelo-4-blusa-4.webp',
  'assets/thumbs/jinx-cabelo-1-blusa-1.webp', 'assets/thumbs/jinx-cabelo-1-blusa-2.webp', 'assets/thumbs/jinx-cabelo-1-blusa-3.webp', 'assets/thumbs/jinx-cabelo-1-blusa-4.webp',
  'assets/thumbs/jinx-cabelo-2-blusa-1.webp', 'assets/thumbs/jinx-cabelo-2-blusa-2.webp', 'assets/thumbs/jinx-cabelo-2-blusa-3.webp', 'assets/thumbs/jinx-cabelo-2-blusa-4.webp',
  'assets/thumbs/jinx-cabelo-3-blusa-1.webp', 'assets/thumbs/jinx-cabelo-3-blusa-2.webp', 'assets/thumbs/jinx-cabelo-3-blusa-3.webp', 'assets/thumbs/jinx-cabelo-3-blusa-4.webp',
  'assets/thumbs/jinx-cabelo-4-blusa-1.webp', 'assets/thumbs/jinx-cabelo-4-blusa-2.webp', 'assets/thumbs/jinx-cabelo-4-blusa-3.webp', 'assets/thumbs/jinx-cabelo-4-blusa-4.webp',
  'assets/thumbs/bartolomeu-cabelo-1-blusa-1.webp', 'assets/thumbs/bartolomeu-cabelo-1-blusa-2.webp', 'assets/thumbs/bartolomeu-cabelo-1-blusa-3.webp', 'assets/thumbs/bartolomeu-cabelo-1-blusa-4.webp',
  'assets/thumbs/bartolomeu-cabelo-2-blusa-1.webp', 'assets/thumbs/bartolomeu-cabelo-2-blusa-2.webp', 'assets/thumbs/bartolomeu-cabelo-2-blusa-3.webp', 'assets/thumbs/bartolomeu-cabelo-2-blusa-4.webp',
  'assets/thumbs/bartolomeu-cabelo-3-blusa-1.webp', 'assets/thumbs/bartolomeu-cabelo-3-blusa-2.webp', 'assets/thumbs/bartolomeu-cabelo-3-blusa-3.webp', 'assets/thumbs/bartolomeu-cabelo-3-blusa-4.webp',
  'assets/thumbs/bartolomeu-cabelo-4-blusa-1.webp', 'assets/thumbs/bartolomeu-cabelo-4-blusa-2.webp', 'assets/thumbs/bartolomeu-cabelo-4-blusa-3.webp', 'assets/thumbs/bartolomeu-cabelo-4-blusa-4.webp',
  'assets/thumbs/ekko-cabelo-1-blusa-1.webp', 'assets/thumbs/ekko-cabelo-1-blusa-2.webp', 'assets/thumbs/ekko-cabelo-1-blusa-3.webp', 'assets/thumbs/ekko-cabelo-1-blusa-4.webp',
  'assets/thumbs/ekko-cabelo-2-blusa-1.webp', 'assets/thumbs/ekko-cabelo-2-blusa-2.webp', 'assets/thumbs/ekko-cabelo-2-blusa-3.webp', 'assets/thumbs/ekko-cabelo-2-blusa-4.webp',
  'assets/thumbs/ekko-cabelo-3-blusa-1.webp', 'assets/thumbs/ekko-cabelo-3-blusa-2.webp', 'assets/thumbs/ekko-cabelo-3-blusa-3.webp', 'assets/thumbs/ekko-cabelo-3-blusa-4.webp',
  'assets/thumbs/ekko-cabelo-4-blusa-1.webp', 'assets/thumbs/ekko-cabelo-4-blusa-2.webp', 'assets/thumbs/ekko-cabelo-4-blusa-3.webp', 'assets/thumbs/ekko-cabelo-4-blusa-4.webp',
  'assets/thumbs/miracula-cabelo-1-blusa-1.webp', 'assets/thumbs/miracula-cabelo-1-blusa-2.webp', 'assets/thumbs/miracula-cabelo-1-blusa-3.webp', 'assets/thumbs/miracula-cabelo-1-blusa-4.webp',
  'assets/thumbs/miracula-cabelo-2-blusa-1.webp', 'assets/thumbs/miracula-cabelo-2-blusa-2.webp', 'assets/thumbs/miracula-cabelo-2-blusa-3.webp', 'assets/thumbs/miracula-cabelo-2-blusa-4.webp',
  'assets/thumbs/miracula-cabelo-3-blusa-1.webp', 'assets/thumbs/miracula-cabelo-3-blusa-2.webp', 'assets/thumbs/miracula-cabelo-3-blusa-3.webp', 'assets/thumbs/miracula-cabelo-3-blusa-4.webp',
  'assets/thumbs/miracula-cabelo-4-blusa-1.webp', 'assets/thumbs/miracula-cabelo-4-blusa-2.webp', 'assets/thumbs/miracula-cabelo-4-blusa-3.webp', 'assets/thumbs/miracula-cabelo-4-blusa-4.webp',
  'assets/thumbs/valeria-cabelo-1-blusa-1.webp', 'assets/thumbs/valeria-cabelo-1-blusa-2.webp', 'assets/thumbs/valeria-cabelo-1-blusa-3.webp', 'assets/thumbs/valeria-cabelo-1-blusa-4.webp',
  'assets/thumbs/valeria-cabelo-2-blusa-1.webp', 'assets/thumbs/valeria-cabelo-2-blusa-2.webp', 'assets/thumbs/valeria-cabelo-2-blusa-3.webp', 'assets/thumbs/valeria-cabelo-2-blusa-4.webp',
  'assets/thumbs/valeria-cabelo-3-blusa-1.webp', 'assets/thumbs/valeria-cabelo-3-blusa-2.webp', 'assets/thumbs/valeria-cabelo-3-blusa-3.webp', 'assets/thumbs/valeria-cabelo-3-blusa-4.webp',
  'assets/thumbs/valeria-cabelo-4-blusa-1.webp', 'assets/thumbs/valeria-cabelo-4-blusa-2.webp', 'assets/thumbs/valeria-cabelo-4-blusa-3.webp', 'assets/thumbs/valeria-cabelo-4-blusa-4.webp',
  'assets/thumbs/serena-cabelo-1-blusa-1.webp', 'assets/thumbs/serena-cabelo-1-blusa-2.webp', 'assets/thumbs/serena-cabelo-1-blusa-3.webp', 'assets/thumbs/serena-cabelo-1-blusa-4.webp',
  'assets/thumbs/serena-cabelo-2-blusa-1.webp', 'assets/thumbs/serena-cabelo-2-blusa-2.webp', 'assets/thumbs/serena-cabelo-2-blusa-3.webp', 'assets/thumbs/serena-cabelo-2-blusa-4.webp',
  'assets/thumbs/serena-cabelo-3-blusa-1.webp', 'assets/thumbs/serena-cabelo-3-blusa-2.webp', 'assets/thumbs/serena-cabelo-3-blusa-3.webp', 'assets/thumbs/serena-cabelo-3-blusa-4.webp',
  'assets/thumbs/serena-cabelo-4-blusa-1.webp', 'assets/thumbs/serena-cabelo-4-blusa-2.webp', 'assets/thumbs/serena-cabelo-4-blusa-3.webp', 'assets/thumbs/serena-cabelo-4-blusa-4.webp',
  'assets/thumbs/dante-cabelo-1-blusa-1.webp', 'assets/thumbs/dante-cabelo-1-blusa-2.webp', 'assets/thumbs/dante-cabelo-1-blusa-3.webp', 'assets/thumbs/dante-cabelo-1-blusa-4.webp',
  'assets/thumbs/dante-cabelo-2-blusa-1.webp', 'assets/thumbs/dante-cabelo-2-blusa-2.webp', 'assets/thumbs/dante-cabelo-2-blusa-3.webp', 'assets/thumbs/dante-cabelo-2-blusa-4.webp',
  'assets/thumbs/dante-cabelo-3-blusa-1.webp', 'assets/thumbs/dante-cabelo-3-blusa-2.webp', 'assets/thumbs/dante-cabelo-3-blusa-3.webp', 'assets/thumbs/dante-cabelo-3-blusa-4.webp',
  'assets/thumbs/dante-cabelo-4-blusa-1.webp', 'assets/thumbs/dante-cabelo-4-blusa-2.webp', 'assets/thumbs/dante-cabelo-4-blusa-3.webp', 'assets/thumbs/dante-cabelo-4-blusa-4.webp',
  'assets/masks/thumbs/gregory-cabelo-1-blusa-1-mask.webp', 'assets/masks/thumbs/gregory-cabelo-1-blusa-2-mask.webp', 'assets/masks/thumbs/gregory-cabelo-1-blusa-3-mask.webp', 'assets/masks/thumbs/gregory-cabelo-1-blusa-4-mask.webp',
  'assets/masks/thumbs/gregory-cabelo-2-blusa-1-mask.webp', 'assets/masks/thumbs/gregory-cabelo-2-blusa-2-mask.webp', 'assets/masks/thumbs/gregory-cabelo-2-blusa-3-mask.webp', 'assets/masks/thumbs/gregory-cabelo-2-blusa-4-mask.webp',
  'assets/masks/thumbs/gregory-cabelo-3-blusa-1-mask.webp', 'assets/masks/thumbs/gregory-cabelo-3-blusa-2-mask.webp', 'assets/masks/thumbs/gregory-cabelo-3-blusa-3-mask.webp', 'assets/masks/thumbs/gregory-cabelo-3-blusa-4-mask.webp',
  'assets/masks/thumbs/gregory-cabelo-4-blusa-1-mask.webp', 'assets/masks/thumbs/gregory-cabelo-4-blusa-2-mask.webp', 'assets/masks/thumbs/gregory-cabelo-4-blusa-3-mask.webp', 'assets/masks/thumbs/gregory-cabelo-4-blusa-4-mask.webp',
  'assets/masks/thumbs/jinx-cabelo-1-blusa-1-mask.webp', 'assets/masks/thumbs/jinx-cabelo-1-blusa-2-mask.webp', 'assets/masks/thumbs/jinx-cabelo-1-blusa-3-mask.webp', 'assets/masks/thumbs/jinx-cabelo-1-blusa-4-mask.webp',
  'assets/masks/thumbs/jinx-cabelo-2-blusa-1-mask.webp', 'assets/masks/thumbs/jinx-cabelo-2-blusa-2-mask.webp', 'assets/masks/thumbs/jinx-cabelo-2-blusa-3-mask.webp', 'assets/masks/thumbs/jinx-cabelo-2-blusa-4-mask.webp',
  'assets/masks/thumbs/jinx-cabelo-3-blusa-1-mask.webp', 'assets/masks/thumbs/jinx-cabelo-3-blusa-2-mask.webp', 'assets/masks/thumbs/jinx-cabelo-3-blusa-3-mask.webp', 'assets/masks/thumbs/jinx-cabelo-3-blusa-4-mask.webp',
  'assets/masks/thumbs/jinx-cabelo-4-blusa-1-mask.webp', 'assets/masks/thumbs/jinx-cabelo-4-blusa-2-mask.webp', 'assets/masks/thumbs/jinx-cabelo-4-blusa-3-mask.webp', 'assets/masks/thumbs/jinx-cabelo-4-blusa-4-mask.webp',
  'assets/masks/thumbs/bartolomeu-cabelo-1-blusa-1-mask.webp', 'assets/masks/thumbs/bartolomeu-cabelo-1-blusa-2-mask.webp', 'assets/masks/thumbs/bartolomeu-cabelo-1-blusa-3-mask.webp', 'assets/masks/thumbs/bartolomeu-cabelo-1-blusa-4-mask.webp',
  'assets/masks/thumbs/bartolomeu-cabelo-2-blusa-1-mask.webp', 'assets/masks/thumbs/bartolomeu-cabelo-2-blusa-2-mask.webp', 'assets/masks/thumbs/bartolomeu-cabelo-2-blusa-3-mask.webp', 'assets/masks/thumbs/bartolomeu-cabelo-2-blusa-4-mask.webp',
  'assets/masks/thumbs/bartolomeu-cabelo-3-blusa-1-mask.webp', 'assets/masks/thumbs/bartolomeu-cabelo-3-blusa-2-mask.webp', 'assets/masks/thumbs/bartolomeu-cabelo-3-blusa-3-mask.webp', 'assets/masks/thumbs/bartolomeu-cabelo-3-blusa-4-mask.webp',
  'assets/masks/thumbs/bartolomeu-cabelo-4-blusa-1-mask.webp', 'assets/masks/thumbs/bartolomeu-cabelo-4-blusa-2-mask.webp', 'assets/masks/thumbs/bartolomeu-cabelo-4-blusa-3-mask.webp', 'assets/masks/thumbs/bartolomeu-cabelo-4-blusa-4-mask.webp',
  'assets/masks/thumbs/ekko-cabelo-1-blusa-1-mask.webp', 'assets/masks/thumbs/ekko-cabelo-1-blusa-2-mask.webp', 'assets/masks/thumbs/ekko-cabelo-1-blusa-3-mask.webp', 'assets/masks/thumbs/ekko-cabelo-1-blusa-4-mask.webp',
  'assets/masks/thumbs/ekko-cabelo-2-blusa-1-mask.webp', 'assets/masks/thumbs/ekko-cabelo-2-blusa-2-mask.webp', 'assets/masks/thumbs/ekko-cabelo-2-blusa-3-mask.webp', 'assets/masks/thumbs/ekko-cabelo-2-blusa-4-mask.webp',
  'assets/masks/thumbs/ekko-cabelo-3-blusa-1-mask.webp', 'assets/masks/thumbs/ekko-cabelo-3-blusa-2-mask.webp', 'assets/masks/thumbs/ekko-cabelo-3-blusa-3-mask.webp', 'assets/masks/thumbs/ekko-cabelo-3-blusa-4-mask.webp',
  'assets/masks/thumbs/ekko-cabelo-4-blusa-1-mask.webp', 'assets/masks/thumbs/ekko-cabelo-4-blusa-2-mask.webp', 'assets/masks/thumbs/ekko-cabelo-4-blusa-3-mask.webp', 'assets/masks/thumbs/ekko-cabelo-4-blusa-4-mask.webp',
  'assets/masks/thumbs/miracula-cabelo-1-blusa-1-mask.webp', 'assets/masks/thumbs/miracula-cabelo-1-blusa-2-mask.webp', 'assets/masks/thumbs/miracula-cabelo-1-blusa-3-mask.webp', 'assets/masks/thumbs/miracula-cabelo-1-blusa-4-mask.webp',
  'assets/masks/thumbs/miracula-cabelo-2-blusa-1-mask.webp', 'assets/masks/thumbs/miracula-cabelo-2-blusa-2-mask.webp', 'assets/masks/thumbs/miracula-cabelo-2-blusa-3-mask.webp', 'assets/masks/thumbs/miracula-cabelo-2-blusa-4-mask.webp',
  'assets/masks/thumbs/miracula-cabelo-3-blusa-1-mask.webp', 'assets/masks/thumbs/miracula-cabelo-3-blusa-2-mask.webp', 'assets/masks/thumbs/miracula-cabelo-3-blusa-3-mask.webp', 'assets/masks/thumbs/miracula-cabelo-3-blusa-4-mask.webp',
  'assets/masks/thumbs/miracula-cabelo-4-blusa-1-mask.webp', 'assets/masks/thumbs/miracula-cabelo-4-blusa-2-mask.webp', 'assets/masks/thumbs/miracula-cabelo-4-blusa-3-mask.webp', 'assets/masks/thumbs/miracula-cabelo-4-blusa-4-mask.webp',
  'assets/masks/thumbs/valeria-cabelo-1-blusa-1-mask.webp', 'assets/masks/thumbs/valeria-cabelo-1-blusa-2-mask.webp', 'assets/masks/thumbs/valeria-cabelo-1-blusa-3-mask.webp', 'assets/masks/thumbs/valeria-cabelo-1-blusa-4-mask.webp',
  'assets/masks/thumbs/valeria-cabelo-2-blusa-1-mask.webp', 'assets/masks/thumbs/valeria-cabelo-2-blusa-2-mask.webp', 'assets/masks/thumbs/valeria-cabelo-2-blusa-3-mask.webp', 'assets/masks/thumbs/valeria-cabelo-2-blusa-4-mask.webp',
  'assets/masks/thumbs/valeria-cabelo-3-blusa-1-mask.webp', 'assets/masks/thumbs/valeria-cabelo-3-blusa-2-mask.webp', 'assets/masks/thumbs/valeria-cabelo-3-blusa-3-mask.webp', 'assets/masks/thumbs/valeria-cabelo-3-blusa-4-mask.webp',
  'assets/masks/thumbs/valeria-cabelo-4-blusa-1-mask.webp', 'assets/masks/thumbs/valeria-cabelo-4-blusa-2-mask.webp', 'assets/masks/thumbs/valeria-cabelo-4-blusa-3-mask.webp', 'assets/masks/thumbs/valeria-cabelo-4-blusa-4-mask.webp',
  'assets/masks/thumbs/serena-cabelo-1-blusa-1-mask.webp', 'assets/masks/thumbs/serena-cabelo-1-blusa-2-mask.webp', 'assets/masks/thumbs/serena-cabelo-1-blusa-3-mask.webp', 'assets/masks/thumbs/serena-cabelo-1-blusa-4-mask.webp',
  'assets/masks/thumbs/serena-cabelo-2-blusa-1-mask.webp', 'assets/masks/thumbs/serena-cabelo-2-blusa-2-mask.webp', 'assets/masks/thumbs/serena-cabelo-2-blusa-3-mask.webp', 'assets/masks/thumbs/serena-cabelo-2-blusa-4-mask.webp',
  'assets/masks/thumbs/serena-cabelo-3-blusa-1-mask.webp', 'assets/masks/thumbs/serena-cabelo-3-blusa-2-mask.webp', 'assets/masks/thumbs/serena-cabelo-3-blusa-3-mask.webp', 'assets/masks/thumbs/serena-cabelo-3-blusa-4-mask.webp',
  'assets/masks/thumbs/serena-cabelo-4-blusa-1-mask.webp', 'assets/masks/thumbs/serena-cabelo-4-blusa-2-mask.webp', 'assets/masks/thumbs/serena-cabelo-4-blusa-3-mask.webp', 'assets/masks/thumbs/serena-cabelo-4-blusa-4-mask.webp',
  'assets/masks/thumbs/dante-cabelo-1-blusa-1-mask.webp', 'assets/masks/thumbs/dante-cabelo-1-blusa-2-mask.webp', 'assets/masks/thumbs/dante-cabelo-1-blusa-3-mask.webp', 'assets/masks/thumbs/dante-cabelo-1-blusa-4-mask.webp',
  'assets/masks/thumbs/dante-cabelo-2-blusa-1-mask.webp', 'assets/masks/thumbs/dante-cabelo-2-blusa-2-mask.webp', 'assets/masks/thumbs/dante-cabelo-2-blusa-3-mask.webp', 'assets/masks/thumbs/dante-cabelo-2-blusa-4-mask.webp',
  'assets/masks/thumbs/dante-cabelo-3-blusa-1-mask.webp', 'assets/masks/thumbs/dante-cabelo-3-blusa-2-mask.webp', 'assets/masks/thumbs/dante-cabelo-3-blusa-3-mask.webp', 'assets/masks/thumbs/dante-cabelo-3-blusa-4-mask.webp',
  'assets/masks/thumbs/dante-cabelo-4-blusa-1-mask.webp', 'assets/masks/thumbs/dante-cabelo-4-blusa-2-mask.webp', 'assets/masks/thumbs/dante-cabelo-4-blusa-3-mask.webp', 'assets/masks/thumbs/dante-cabelo-4-blusa-4-mask.webp',
];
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
