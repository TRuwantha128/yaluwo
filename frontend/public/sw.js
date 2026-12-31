// Keeps the website itself on the phone, so a saved trip pass opens without signal.
// Pages come from the network when there is one. Answers from the Yaluwo API are never stored here.
const SHELL = 'yaluwo-shell-1'
const PHOTOS = 'yaluwo-photos-1'

self.addEventListener('install', (e) => e.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/', '/brand/mark.png'])).then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => ![SHELL, PHOTOS].includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())))

async function keep(name, request, response, max) {
  const cache = await caches.open(name)
  await cache.put(request, response)
  const keys = await cache.keys()
  // The oldest go first; "/" is never dropped
  for (const k of keys.filter((k) => new URL(k.url).pathname !== '/').slice(0, Math.max(0, keys.length - max))) await cache.delete(k)
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => {
      if (r.ok) e.waitUntil(keep(SHELL, '/', r.clone(), 150))
      return r
    }).catch(() => caches.match('/')))
    return
  }
  const built = url.pathname.startsWith('/assets/') || url.pathname.startsWith('/brand/')
  const photo = url.pathname.endsWith('-sm.webp')
  if (!built && !photo) return
  e.respondWith(caches.match(e.request).then((hit) => hit ?? fetch(e.request).then((r) => {
    // A missing file is answered with the page itself on this host: never keep that as a script
    if (r.ok && !(r.headers.get('content-type') ?? '').includes('text/html')) e.waitUntil(keep(photo ? PHOTOS : SHELL, e.request, r.clone(), photo ? 80 : 150))
    return r
  })))
})
