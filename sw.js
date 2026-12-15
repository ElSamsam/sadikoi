const cacheName = "todo-v1";
const files = [
  "./", "index.html", "style.css", "tokens.css", "base.css",
  "app.js", "reorder.js", "quickadd.js", "categories.js", "storage.js", "backup.js", "crypto.js", "github.js",
  "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(files)));
});

// Online: fetch the newest file and keep a copy. Offline: serve the copy.
// Only the app's own files are cached; calls to GitHub pass straight through.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(cacheName).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
