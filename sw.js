// Guarda la app en el móvil para usarla sin conexión.
// Al cambiar cualquier archivo hay que ejecutar herramientas/version.sh, que actualiza VERSION.
const VERSION = '184d21b69b';
const FILES = ['./', 'index.html', 'app.js', 'calculo.js', 'banco-1.json', 'banco-2.json', 'banco-3.json', 'casos.json', 'casos-2.json', 'casos-3.json',
  'fuentes/inter.woff2', 'fuentes/caslon.woff2', 'manifest.webmanifest', 'iconos/192.png', 'iconos/180.png'];
const CACHE = 'tests-pmp-' + VERSION;

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tests-pmp-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
