/* dSociety Docs, Sheets, Text, Mail and Folders: an offline copy.
   With a connection, pages come from the site, so an update is never held back. Without one, or if the site is slow or broken, they come from the copy.
   The copy is taken as one set, because the pages share a vault. It holds the pages themselves and nothing that anybody writes in them. */
const CACHE = 'dsociety-apps-0841254c0cc21a52'
const PAGES = ["./","./docs/","./sheets/","./text/","./mail/","./folders/"], FILES = [...PAGES, ...["./manifest.webmanifest","./icons/icon-192.png","./icons/icon-512.png"]]
const base = new URL('./', self.location)
const keyOf = address => {
  const u = new URL(address); if (u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return null
  let k = './' + u.pathname.slice(base.pathname.length).replace(/(^|\/)index\.html$/, '$1'); if (PAGES.includes(k + '/')) k += '/'
  return FILES.includes(k) ? k : null
}
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(new URL(f, base), { cache: 'reload' })))).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('dsociety-apps-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const key = e.request.method === 'GET' ? keyOf(e.request.url) : null; if (!key) return
  e.respondWith((async () => {
    const kept = await caches.match(new URL(key, base), { cacheName: CACHE }); if (!kept) return fetch(e.request)
    const live = fetch(e.request).then(r => r.status >= 500 ? kept : r, () => kept)
    return Promise.race([live, new Promise(done => setTimeout(done, 4000, kept))])
  })())
})
