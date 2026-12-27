// Keeps the whole game on the phone, so it opens without a signal. A new version is fetched in one go
// under its own name and used from the next launch, so files from two versions never mix.
// >>> generated
const VERSION = 'cl7-dfff141b63';
const FILES = ["assets/highway-night.jpg","assets/highway.jpg","assets/lane-night.jpg","assets/lane.jpg","assets/props.txt","assets/touge-night.jpg","assets/touge.jpg","css/app.css","icons/icon-180.png","icons/icon-192.png","icons/icon-512-mask.png","icons/icon-512.png","index.html","js/app.js","js/audio/sound.js","js/audio/synth.js","js/car/aero.js","js/car/atlas.js","js/car/body.js","js/car/cabin.js","js/car/cluster.js","js/car/details.js","js/car/engine.js","js/car/index.js","js/car/kit.js","js/car/materials.js","js/car/shape.js","js/car/surface.js","js/car/wheels.js","js/compat.js","js/data/car.js","js/data/hk.js","js/data/lamps.js","js/data/parts.js","js/data/places.js","js/data/route9.js","js/data/twisk.js","js/drive/coach.js","js/drive/controls.js","js/drive/electrics.js","js/drive/session.js","js/drive/traffic.js","js/save.js","js/sim/bench.js","js/sim/driver.js","js/sim/spec.js","js/sim/vehicle.js","js/sim/worker.js","js/stage.js","js/ui/dom.js","js/ui/dyno.js","js/ui/garage.js","js/ui/hud.js","js/ui/lamps.js","js/ui/panes.js","js/world/boards.js","js/world/build.js","js/world/cars.js","js/world/corridor.js","js/world/course.js","js/world/hillroad.js","js/world/land.js","js/world/lane.js","js/world/maps.js","js/world/motorway.js","js/world/night.js","js/world/paint.js","js/world/props.js","js/world/real.js","js/world/road.js","js/world/scene.js","js/world/sites.js","js/world/skid.js","js/world/sky.js","js/world/workshop.js","manifest.webmanifest","vendor/fonts/barlow-condensed-latin-500-normal.woff2","vendor/fonts/barlow-condensed-latin-600-normal.woff2","vendor/fonts/barlow-condensed-latin-700-normal.woff2","vendor/three/three.core.min.js","vendor/three/three.module.min.js"];
// <<< generated
const local = p => new URL(p, self.registration.scope).href;
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(local(f), { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('cl7-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  const key = r.mode === 'navigate' ? local('index.html') : u.origin + u.pathname;
  e.respondWith(caches.open(VERSION).then(c => c.match(key)).then(hit => hit || fetch(r)));
});
