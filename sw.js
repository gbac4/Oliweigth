// OliWeight — service worker
// Change VERSION à chaque mise en ligne : les téléphones récupèrent alors la nouvelle version.
// Seulement nos propres caches : une autre app du même domaine (la bêta) garde les siens.
// Règle (v3.19.1) : la page et ses scripts viennent toujours du MÊME cache, donc de la même version.
// Avant, la page venait du réseau et les scripts du cache : à la 1re ouverture après une mise à jour,
// nouvelle page + anciens scripts (Réglages ne répondait plus). La nouvelle version s'installe en
// arrière-plan, puis l'app se recharge une fois (js/app.js, « controllerchange »).
const CACHE_PREFIX = 'oliweight-v';
const VERSION = 'oliweight-v3.30.2';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './css/app.css',
  './js/diag.js',
  './js/config.js',
  './js/cycle.js',
  './js/util.js',
  './js/unites.js',
  './js/store.js',
  './js/sante.js',
  './js/rules.js',
  './js/energy.js',
  './js/montee.js',
  './js/passe.js',
  './js/kcal.js',
  './js/weights.js',
  './js/photos.js',
  './js/menus.js',
  './js/foods.js',
  './js/aliments.js',
  './js/recipes.js',
  './js/semaine.js',
  './js/planedit.js',
  './js/calcul.js',
  './js/alertes.js',
  './js/creator.js',
  './js/pantry.js',
  './js/courses.js',
  './js/repeter.js',
  './js/today.js',
  './js/progress.js',
  './js/settings.js',
  './js/sync.js',
  './js/feedback.js',
  './js/sources.js',
  './js/profile.js',
  './js/inscription.js',
  './js/app.js',
  './js/glisser.js',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' : fichiers pris sur le serveur, jamais dans le cache HTTP du navigateur
  // (GitHub Pages autorise 10 minutes de cache : deux mises en ligne rapprochées donnaient d'anciens fichiers)
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(CORE.map((u) => new Request(u, {cache: 'reload'})))),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== VERSION).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // Page : celle de CETTE version, comme les scripts. Les mises à jour arrivent par un nouveau service worker.
  if (req.mode === 'navigate' || req.destination === 'document') {
    event.respondWith(
      caches
        .open(VERSION)
        .then((c) => c.match('./index.html'))
        .then((cached) => cached || fetch(req)),
    );
    return;
  }

  // Autres fichiers : cache de cette version d'abord, puis réseau (photos de la banque, base d'aliments)
  event.respondWith(
    caches.open(VERSION).then((c) =>
      c.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res.ok) c.put(req, res.clone());
            return res;
          }),
      ),
    ),
  );
});
