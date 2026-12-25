// Makes the app work offline. Raise VERSION with every change, so devices pick up the update.
const PREFIX = "workout-coach-", VERSION = PREFIX + "1";
const FILES = ["./", "index.html", "app.css", "manifest.json", "icon-180.png", "icon-192.png", "icon-512.png",
  "js/app.js", "js/coach.js", "js/data.js", "js/demos.js", "js/store.js", "js/voice.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => { // other apps on this address have their own caches: leave those alone
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Everything comes from one cached version, so files never mix between versions. An update arrives as
// a new sw.js. That also keeps the app opening if its web address ever stops working.
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
