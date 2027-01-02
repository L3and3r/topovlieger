// bewaart het hele spel, zodat het ook zonder internet werkt
const V='topovlieger-7942add931',F=["./", "app.js", "europa.js", "icoon-180.png", "icoon-192.png", "icoon-512.png", "index.html", "kaart.js", "manifest.webmanifest", "overpass-500.woff2", "overpass-700.woff2", "overpass-900.woff2", "trystero.min.js", "wereld.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('topovlieger-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;e.respondWith(caches.open(V).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
