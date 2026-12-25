// Opens the editor without a network. The build puts NAME and FILES in front of this.
// A new version waits until every tab with the old one is closed, so that no page mixes files of both.
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES))))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((n) => n.startsWith('sponge-app-') && n !== NAME).map((n) => caches.delete(n))))))
self.addEventListener('fetch', (e) => {
  const { request } = e, here = new URL('./', self.location).href
  if (request.method !== 'GET' || !request.url.startsWith(here)) return
  // the page itself comes fresh if possible, everything else has its version in its name. Without a network there are the editor and
  // the wiki, and the landing page leads to the editor
  if (request.mode === 'navigate') e.respondWith(fetch(request).catch(async () => (await caches.match(request.url.split(/[?#]/)[0], { ignoreVary: true })) ?? (request.url.startsWith(`${here}app`) ? caches.match('./app/') : Response.redirect(`${here}app/`))))
  // hosts often answer with "Vary: Origin", which would hide our own files from us
  else e.respondWith(caches.match(request, { ignoreVary: true }).then((r) => r ?? fetch(request)))
})
