const cacheName = "todo-v1";
const files = [
  "./", "index.html", "style.css", "tokens.css", "base.css",
  "app.js", "reorder.js", "quickadd.js", "categories.js", "storage.js", "backup.js", "crypto.js", "keystore.js", "calendar.js", "github.js",
  "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png",
];

// A new version takes over at once instead of waiting for every open window to close.
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(files)));
});
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Online: fetch the newest file and keep a copy. Offline: serve the copy.
// no-cache asks the server every time, so a new version is not hidden by the browser's 10-minute cache.
// Only the app's own files are cached; calls to GitHub pass straight through.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    fetch(request.url, { cache: "no-cache" })
      .then((response) => {
        const copy = response.clone();
        caches.open(cacheName).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
