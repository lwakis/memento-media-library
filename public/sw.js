/* Keep the archive usable when the network is not — including its covers. */
/* The build stamp below is injected by vite.config.ts after Vite copies it. */
const BUILD_ID = '__BUILD_ID__'
const CACHE = `memento-${BUILD_ID}`
const COVERS = `memento-covers-${BUILD_ID}`
const COVERS_META = `memento-covers-meta-${BUILD_ID}`
const ASSETS = __ASSETS__
const BASE = new URL(self.registration.scope).pathname
const SHELL = [BASE, `${BASE}index.html`, `${BASE}icon.svg`, `${BASE}manifest.webmanifest`, ...ASSETS]
const IMAGE_HOSTS = [
  'images.unsplash.com', 'covers.openlibrary.org', 'image.tmdb.org',
  'books.google.com', 'books.google.ru', 'i.imgur.com',
  'coverartarchive.org', 'upload.wikimedia.org', 'thumb.wikimedia.org', 'is1-ssl.mzstatic.com',
]
/* cover art is disposable; do not let a long-lived install grow without bound */
const COVER_TTL = 7 * 24 * 60 * 60 * 1000
const COVER_MAX = 200
/* external art must never hold up local chunks when the network is slow or gone */
const EXTERNAL_TIMEOUT = 3000

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url)))),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key !== COVERS && key !== COVERS_META).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

async function boundedPut(name, request, response) {
  if (!response || (!response.ok && response.type !== 'opaque')) return
  const cache = await caches.open(name)
  /* stamp the copy so the reader can expire it; opaque responses cannot be replayed */
  let stored = response.clone()
  let stamped = false
  try {
    stored = new Response(stored.body, {
      status: stored.status, statusText: stored.statusText, headers: stored.headers,
    })
    stored.headers.set('x-memento-cached-at', String(Date.now()))
    stamped = true
  } catch { /* opaque response: keep it as-is and stamp it in the meta cache */ }
  await cache.put(request, stored)
  if (name !== COVERS) return
  if (!stamped) {
    const meta = await caches.open(COVERS_META)
    await meta.put(request, new Response(String(Date.now())))
  }
  const keys = await cache.keys()
  if (keys.length <= COVER_MAX) return
  /* oldest first: Cache Storage keeps insertion order */
  const evicted = keys.slice(0, keys.length - COVER_MAX)
  await Promise.all(evicted.map((key) => cache.delete(key)))
  const meta = await caches.open(COVERS_META)
  await Promise.all(evicted.map((key) => meta.delete(key)))
}

function fresh(request, name) {
  return fetch(request).then(async (response) => {
    await boundedPut(name, request, response)
    return response
  })
}

async function coverAge(request, cached) {
  const header = Number(cached.headers.get('x-memento-cached-at') || 0)
  if (header) return header
  const meta = await caches.open(COVERS_META)
  const entry = await meta.match(request)
  return entry ? Number(await entry.text()) || 0 : 0
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  /* while the shell is being precached, let the page fetch directly instead of waiting on the cache */
  if (self.registration.installing) {
    event.respondWith(fetch(request))
    return
  }
  const url = new URL(request.url)

  const external = url.origin !== self.location.origin
  const cover = external && (IMAGE_HOSTS.includes(url.hostname) || request.destination === 'image')
  const font = external && (request.destination === 'style' || request.destination === 'font')
  if (external && !cover && !font) return

  /* navigation is network-first: a new deploy must not be hidden by a cached shell */
  if (request.mode === 'navigate') {
    /* query navigations (share target) are not cached; the shell fallback ignores the query */
    const network = url.search ? fetch(request) : fresh(request, CACHE)
    event.respondWith(
      network.catch(async () =>
        (await caches.match(request))
        || (await caches.match(request, { ignoreSearch: true }))
        || (await caches.match(`${BASE}index.html`))),
    )
    return
  }

  const name = cover ? COVERS : CACHE
  event.respondWith(
    caches.match(request).then(async (cached) => {
      let usable = cached
      if (cover && cached) {
        const at = await coverAge(request, cached)
        if (at && Date.now() - at > COVER_TTL) usable = undefined
      }
      if (usable) {
        if (external) event.waitUntil(fresh(request, name).catch(() => {}))
        return usable
      }
      const network = fresh(request, name).catch(() => cached || Response.error())
      if (!external) return network
      const timed = Promise.race([
        network,
        new Promise<Response>((_, reject) => setTimeout(() => reject(new Error('timeout')), EXTERNAL_TIMEOUT)),
      ]).catch(() => cached || Response.error())
      return timed
    }),
  )
})
