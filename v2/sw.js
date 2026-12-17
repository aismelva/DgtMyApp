const CACHE = 'dgt-v2-4009a2977e';
const FILES = [
  "./",
  "./index.html",
  "./questions.js",
  "./questions.js?v=131",
  "./engine.js",
  "./explanations.js",
  "./learning.js",
  "./mascot.js",
  "./signs.js",
  "./cloud.js",
  "./engine.js?v=028",
  "./manifest.json",
  "./icon.svg",
  "./signs/R-1.svg",
  "./signs/R-2.svg",
  "./signs/R-3.svg",
  "./signs/R-4.svg",
  "./signs/R-5.svg",
  "./signs/R-6.svg",
  "./signs/P-1.svg",
  "./signs/P-2.svg",
  "./signs/P-3.svg",
  "./signs/P-4.svg",
  "./signs/P-7.svg",
  "./signs/P-13a.svg",
  "./signs/P-13b.svg",
  "./signs/P-14a.svg",
  "./signs/P-15a.svg",
  "./signs/P-15b.svg",
  "./signs/P-16a.svg",
  "./signs/P-16b.svg",
  "./signs/P-17.svg",
  "./signs/P-18.svg",
  "./signs/P-19.svg",
  "./signs/P-20b.svg",
  "./signs/P-21a.svg",
  "./signs/P-22b.svg",
  "./signs/P-23.svg",
  "./signs/P-24.svg",
  "./signs/P-25.svg",
  "./signs/P-26.svg",
  "./signs/P-29.svg",
  "./signs/P-34.svg",
  "./signs/P-50.svg",
  "./signs/R-100.svg",
  "./signs/R-101.svg",
  "./signs/R-301.svg",
  "./signs/R-302.svg",
  "./signs/R-303.svg",
  "./signs/R-304.svg",
  "./signs/R-305.svg",
  "./signs/R-306.svg",
  "./signs/R-307.svg",
  "./signs/R-308.svg",
  "./signs/R-400a.svg",
  "./signs/R-400b.svg",
  "./signs/R-400c.svg",
  "./signs/R-402.svg",
  "./signs/R-500.svg",
  "./signs/R-501.svg",
  "./signs/S-1.svg",
  "./signs/S-3.svg",
  "./signs/S-5.svg",
  "./signs/S-13.svg",
  "./signs/S-17.svg",
  "./signs/S-23.svg",
  "./icon-192.png",
  "./icon-512.png",
  "../motion.js",
  "./visual.js",
  "../motion.js?v=134",
  "./visual.js?v=136",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith("dgt-v2-") && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return; // la API nunca se cachea
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) {
          const copy = r.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
        }
        return r;
      })
      .catch(
        async () =>
          (await caches.match(e.request)) ||
          (e.request.mode === "navigate" ? await caches.match("./index.html") : Response.error()),
      ),
  );
});
