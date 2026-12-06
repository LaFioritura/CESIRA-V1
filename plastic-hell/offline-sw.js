// Build-time generator for PLASTIC HELL's offline service worker (vite plugin).
// After the build it lists every file in dist and writes dist/plastic-hell/sw.js, which
// stores them all on the first visit so the app opens and plays with no network.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const SW = (version, files) => `// PLASTIC HELL offline service worker — generated at build time, do not edit.
const CACHE = 'plastic-hell-${version}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { credentials: 'same-origin' })).catch(() => {})))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('plastic-hell-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // the page: fresh from the network when there is one, the stored copy when there is not
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('/plastic-hell/', copy)); } return r; })
      .catch(() => caches.match('/plastic-hell/', { ignoreVary: true }).then((r) => r || caches.match('/plastic-hell/index.html', { ignoreVary: true }))));
    return;
  }
  // everything else has a unique name per build: stored copy first
  e.respondWith(caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return r; })));
});
`;

export default function offlineSW() {
  let outDir = 'dist';
  return {
    name: 'plastic-hell-offline-sw',
    apply: 'build',
    configResolved(c) { outDir = path.resolve(c.root, c.build.outDir); },
    closeBundle() {
      const files = [];
      const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else files.push('/' + path.relative(outDir, p).split(path.sep).join('/')); } };
      walk(outDir);
      const list = files.filter((f) => f !== '/index.html' && !f.endsWith('/sw.js') && !f.endsWith('.map')).sort();
      list.unshift('/plastic-hell/');
      const version = crypto.createHash('sha1').update(list.join('\n')).digest('hex').slice(0, 10);
      fs.writeFileSync(path.join(outDir, 'plastic-hell', 'sw.js'), SW(version, list));
    },
  };
}
