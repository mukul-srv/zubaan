/* Zubaan service worker: the app opens without internet once it has been opened online.
 * Navigations: network first, cached shell when offline. Hashed build assets: cache first (they never change).
 * Nothing user-made is ever cached here — agreements and recordings live in the page's own storage.
 * /api/* (the natural-voice service) is never cached. */
const SHELL = 'zubaan-shell-v2'
const ASSETS = 'zubaan-assets-v1'
// /app is the app on every host (Vercel, Docker, dev). On Vercel / is the landing page, so / is no longer assumed to be the app.
const APP_SHELL = '/app'
const PRECACHE = [APP_SHELL, '/manifest.webmanifest', '/favicon.svg', '/icons/icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (req.mode === 'navigate') {
    // Only app pages are kept for offline; the landing page (/site/, and / on Vercel) is not the app shell.
    const isApp = url.pathname === APP_SHELL || url.pathname.startsWith(APP_SHELL + '/')
    if (url.pathname.startsWith('/site')) return
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            if (isApp) void caches.open(SHELL).then((c) => c.put(APP_SHELL, copy))
          }
          return res
        })
        .catch(() => caches.match(APP_SHELL).then((hit) => hit ?? Response.error())),
    )
    return
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/fonts/')) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ??
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              void caches.open(ASSETS).then((c) => c.put(req, copy))
            }
            return res
          }),
      ),
    )
  }
})
