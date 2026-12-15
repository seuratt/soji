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
/* Avi fase 5 · web push (docs/AVI_FASE5_VOZ.md). The payload is { title, body, href, tag } from our server; only same-origin
 * App paths are opened on click. Nothing is cached. */
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = {}; }
  const title = typeof d.title === "string" ? d.title.slice(0, 120) : "SOJI";
  const href = typeof d.href === "string" && /^\/(?:(?:pt|es)\/)?app(?:[/?#]|$)/.test(d.href) ? d.href : "/app";
  e.waitUntil(self.registration.showNotification(title, { body: typeof d.body === "string" ? d.body.slice(0, 240) : "", icon: "/app/mascot/lembrar-160.png", badge: "/app/icon-192.png", tag: typeof d.tag === "string" ? d.tag : "avi", data: { href } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const href = (e.notification.data && e.notification.data.href) || "/app";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if (new URL(c.url).origin === self.location.origin && "focus" in c) { c.navigate(href); return c.focus(); }
    return self.clients.openWindow(href);
  }));
});

