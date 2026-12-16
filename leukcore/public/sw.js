/* LeukCore : garde la tablette de l'atelier utilisable sans réseau. */
const PAGES = "lk-pages-v1";
const STATIC = "lk-static-v1";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== PAGES && k !== STATIC).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Page de l'atelier : réseau d'abord, dernière version gardée si le réseau tombe.
  if (req.mode === "navigate" && url.pathname.startsWith("/atelier")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put("/atelier", copy));
          }
          return res;
        })
        .catch(() =>
          caches.match("/atelier").then(
            (hit) =>
              hit ||
              new Response("<h1>Hors connexion</h1><p>Ouvrez le poste une première fois avec le réseau.</p>", {
                headers: { "content-type": "text/html; charset=utf-8" },
              }),
          ),
        ),
    );
    return;
  }

  // Fichiers versionnés de l'application : en cache dès le premier chargement.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
  }
});
