// Atualização simples: ao abrir com internet, busca a versão nova;
// sem internet, abre a última guardada. O jogo online sempre usa a rede.
const CACHE = 'tela-inicial-v21';
// Miniaturas dos 35 personagens (avatar/quadradinho do seletor) e o mapa
// entram no precache; folha de poses só a do selecionado (e de quem está
// na sala) carrega e fica no cache de uso, ant bug.
const ASSETS = [
  './', 'index.html', 'styles.css?v=21', 'app.js?v=21',
  'manifest.webmanifest', 'icon.svg', 'assets/assets.json', 'assets/casa.webp',
  'assets/thumbs/gregory.webp', 'assets/thumbs/jinx.webp', 'assets/thumbs/bartolomeu.webp', 'assets/thumbs/ekko.webp',
  'assets/thumbs/miracula.webp', 'assets/thumbs/valeria.webp', 'assets/thumbs/serena.webp', 'assets/thumbs/dante.webp',
  'assets/thumbs/valentina.webp', 'assets/thumbs/rafaela.webp', 'assets/thumbs/yasmin.webp', 'assets/thumbs/giovanna.webp',
  'assets/thumbs/larissa.webp', 'assets/thumbs/helena.webp', 'assets/thumbs/alice.webp', 'assets/thumbs/sofia.webp',
  'assets/thumbs/manuela.webp', 'assets/thumbs/clara.webp', 'assets/thumbs/teresa.webp', 'assets/thumbs/aurora.webp',
  'assets/thumbs/isabela.webp', 'assets/thumbs/bruno.webp', 'assets/thumbs/rafael.webp', 'assets/thumbs/diego.webp',
  'assets/thumbs/andre.webp', 'assets/thumbs/lucas.webp', 'assets/thumbs/pedro.webp', 'assets/thumbs/thiago.webp',
  'assets/thumbs/felipe.webp', 'assets/thumbs/gustavo.webp', 'assets/thumbs/enzo.webp', 'assets/thumbs/caio.webp',
  'assets/thumbs/rex.webp', 'assets/thumbs/tiobag.webp', 'assets/thumbs/kn.webp',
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
