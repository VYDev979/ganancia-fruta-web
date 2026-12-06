const CACHE = 'ganancia-fruta-v1';
const ARCHIVOS = [
    './', 'index.html', 'manifest.webmanifest', 'icono.svg',
    'css/estilos.css',
    'js/config.js', 'js/modelos.js', 'js/calculadora.js', 'js/almacen.js', 'js/app.js'
];

self.addEventListener('install', function (evento) {
    evento.waitUntil(
        caches.open(CACHE)
            .then(function (cache) { return cache.addAll(ARCHIVOS); })
            .then(function () { return self.skipWaiting(); })
    );
});

self.addEventListener('activate', function (evento) {
    evento.waitUntil(
        caches.keys()
            .then(function (claves) {
                return Promise.all(claves.filter(function (c) { return c !== CACHE; })
                    .map(function (c) { return caches.delete(c); }));
            })
            .then(function () { return self.clients.claim(); })
    );
});

self.addEventListener('fetch', function (evento) {
    if (evento.request.method !== 'GET') return;

    evento.respondWith(
        fetch(evento.request)
            .then(function (respuesta) {
                if (respuesta.ok) {
                    const copia = respuesta.clone();
                    caches.open(CACHE).then(function (cache) { cache.put(evento.request, copia); });
                }
                return respuesta;
            })
            .catch(function () {
                return caches.match(evento.request).then(function (guardada) {
                    return guardada || caches.match('index.html');
                });
            })
    );
});