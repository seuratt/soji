/* SOJI App service worker (APP-131). Minimal on purpose: it caches only the offline page and the icons.
 * Pages and data (all personal) are never cached: every navigation goes to the network; if it fails, the offline page is shown.
 * Served from the root so its scope covers /app, /pt/app and /es/app; it only touches app navigations, never the public site. */
const CACHE = "soji-app-v1";
const OFFLINE = "/app/offline.html";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/app/icon-192.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  if (!/^\/(?:(?:pt|es)\/)?app(?:\/|$)/.test(new URL(e.request.url).pathname)) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(OFFLINE)));
});
