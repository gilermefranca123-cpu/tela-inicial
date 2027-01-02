// Atualização simples: ao abrir com internet, busca a versão nova;
// sem internet, abre a última guardada. O jogo online sempre usa a rede.
const CACHE = 'tela-inicial-v23';
// Miniaturas dos 35 personagens (avatar/quadradinho do seletor) e o mapa
// entram no precache; folha de poses só a do selecionado (e de quem está
// na sala) carrega e fica no cache de uso, ant bug.
const ASSETS = [
  './', 'index.html', 'styles.css?v=23', 'app.js?v=23',
  'manifest.webmanifest', 'icon.svg', 'assets/assets.json?v=23', 'assets/casa.webp?v=23',
  'assets/thumbs/gregory.webp?v=23', 'assets/thumbs/jinx.webp?v=23', 'assets/thumbs/bartolomeu.webp?v=23', 'assets/thumbs/ekko.webp?v=23',
  'assets/thumbs/miracula.webp?v=23', 'assets/thumbs/valeria.webp?v=23', 'assets/thumbs/serena.webp?v=23', 'assets/thumbs/dante.webp?v=23',
  'assets/thumbs/valentina.webp?v=23', 'assets/thumbs/rafaela.webp?v=23', 'assets/thumbs/yasmin.webp?v=23', 'assets/thumbs/giovanna.webp?v=23',
  'assets/thumbs/larissa.webp?v=23', 'assets/thumbs/helena.webp?v=23', 'assets/thumbs/alice.webp?v=23', 'assets/thumbs/sofia.webp?v=23',
  'assets/thumbs/manuela.webp?v=23', 'assets/thumbs/clara.webp?v=23', 'assets/thumbs/teresa.webp?v=23', 'assets/thumbs/aurora.webp?v=23',
  'assets/thumbs/isabela.webp?v=23', 'assets/thumbs/bruno.webp?v=23', 'assets/thumbs/rafael.webp?v=23', 'assets/thumbs/diego.webp?v=23',
  'assets/thumbs/andre.webp?v=23', 'assets/thumbs/lucas.webp?v=23', 'assets/thumbs/pedro.webp?v=23', 'assets/thumbs/thiago.webp?v=23',
  'assets/thumbs/felipe.webp?v=23', 'assets/thumbs/gustavo.webp?v=23', 'assets/thumbs/enzo.webp?v=23', 'assets/thumbs/caio.webp?v=23',
  'assets/thumbs/rex.webp?v=23', 'assets/thumbs/tiobag.webp?v=23', 'assets/thumbs/kn.webp?v=23',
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
    }).catch(() => caches.match(e.request)) // exato: ?v=23 nunca casa com arte velha sem versão
  );
});
