// Atualização simples: ao abrir com internet, busca a versão nova;
// sem internet, abre a última guardada. O jogo online sempre usa a rede.
const CACHE = 'tela-inicial-v22';
// Miniaturas dos 35 personagens (avatar/quadradinho do seletor) e o mapa
// entram no precache; folha de poses só a do selecionado (e de quem está
// na sala) carrega e fica no cache de uso, ant bug.
const ASSETS = [
  './', 'index.html', 'styles.css?v=22', 'app.js?v=22',
  'manifest.webmanifest', 'icon.svg', 'assets/assets.json?v=22', 'assets/casa.webp?v=22',
  'assets/thumbs/gregory.webp?v=22', 'assets/thumbs/jinx.webp?v=22', 'assets/thumbs/bartolomeu.webp?v=22', 'assets/thumbs/ekko.webp?v=22',
  'assets/thumbs/miracula.webp?v=22', 'assets/thumbs/valeria.webp?v=22', 'assets/thumbs/serena.webp?v=22', 'assets/thumbs/dante.webp?v=22',
  'assets/thumbs/valentina.webp?v=22', 'assets/thumbs/rafaela.webp?v=22', 'assets/thumbs/yasmin.webp?v=22', 'assets/thumbs/giovanna.webp?v=22',
  'assets/thumbs/larissa.webp?v=22', 'assets/thumbs/helena.webp?v=22', 'assets/thumbs/alice.webp?v=22', 'assets/thumbs/sofia.webp?v=22',
  'assets/thumbs/manuela.webp?v=22', 'assets/thumbs/clara.webp?v=22', 'assets/thumbs/teresa.webp?v=22', 'assets/thumbs/aurora.webp?v=22',
  'assets/thumbs/isabela.webp?v=22', 'assets/thumbs/bruno.webp?v=22', 'assets/thumbs/rafael.webp?v=22', 'assets/thumbs/diego.webp?v=22',
  'assets/thumbs/andre.webp?v=22', 'assets/thumbs/lucas.webp?v=22', 'assets/thumbs/pedro.webp?v=22', 'assets/thumbs/thiago.webp?v=22',
  'assets/thumbs/felipe.webp?v=22', 'assets/thumbs/gustavo.webp?v=22', 'assets/thumbs/enzo.webp?v=22', 'assets/thumbs/caio.webp?v=22',
  'assets/thumbs/rex.webp?v=22', 'assets/thumbs/tiobag.webp?v=22', 'assets/thumbs/kn.webp?v=22',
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
    }).catch(() => caches.match(e.request)) // exato: ?v=22 nunca casa com arte velha sem versão
  );
});
