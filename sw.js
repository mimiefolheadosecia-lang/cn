/* CN · service worker (rede primeiro, cache quando offline) */
var CACHE = 'cn-v1';
var ARQUIVOS = [
  'index.html',
  'app.css',
  'app.js',
  'manifest.webmanifest',
  'icon.svg'
];

self.addEventListener('install', function (evento) {
  evento.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ARQUIVOS); }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (evento) {
  evento.waitUntil(
    caches.keys().then(function (chaves) {
      return Promise.all(chaves.map(function (k) {
        if (k !== CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (evento) {
  var req = evento.request;
  if (req.method !== 'GET') return;
  evento.respondWith(
    fetch(req).then(function (resp) {
      var copia = resp.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copia); }).catch(function () {});
      return resp;
    }).catch(function () {
      return caches.match(req).then(function (r) {
        return r || caches.match('index.html');
      });
    })
  );
});
