// Keeps Parity opening when the network is slow or gone (a home-screen app on iPhone would otherwise show a blank screen).
// App files: the newest version if it arrives quickly, otherwise the saved copy. The live rates are never saved here.
const CACHE = "parity-v1";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("parity-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const latest = (async () => { // done only when the whole file is in and saved, so a half-loaded page is never shown
    const res = await fetch(req);
    if (res.ok) await (await caches.open(CACHE)).put(req, res.clone());
    return res;
  })();
  e.waitUntil(latest.catch(() => {})); // a slow download still finishes, so the next opening has the newest version
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(req, {ignoreSearch: true}) || req.mode === "navigate" && await cache.match("index.html");
    if (!saved) return latest;
    const res = await Promise.race([latest, new Promise(done => setTimeout(done, 600))]).catch(() => {});
    return res && res.ok ? res : saved;
  })());
});
