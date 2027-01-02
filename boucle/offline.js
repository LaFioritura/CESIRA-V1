// Vite plugin: after the build it writes dist/boucle/sw.js, which keeps BOUCLE's own files (and only those) so it opens with no network.
import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
const SW = (v, files) => `// BOUCLE offline, written by the build
const CACHE = 'boucle-${v}', FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { credentials: 'same-origin' })).catch(() => {}))))));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('boucle-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { const q = e.request; if (q.method !== 'GET' || new URL(q.url).origin !== self.location.origin) return;
  if (q.mode === 'navigate') return e.respondWith(fetch(q).catch(() => caches.match('/boucle/', { ignoreVary: true }).then((r) => r || Response.error())));
  e.respondWith(caches.match(q, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(q))); });
`;
export default function boucleOffline() {
  let out = 'dist'; return { name: 'boucle-offline', apply: 'build', configResolved(c) { out = path.resolve(c.root, c.build.outDir); }, closeBundle() {
    const dir = path.join(out, 'boucle'); const page = path.join(dir, 'index.html'); if (!fs.existsSync(page)) return; const found = new Set(); const scan = (t) => { for (const m of t.matchAll(/(?:assets\/|\.\/)([\w.-]+\.(?:js|css|woff2|wasm))/g)) if (!found.has(m[1]) && fs.existsSync(path.join(out, 'assets', m[1]))) { found.add(m[1]); if (/\.(js|css)$/.test(m[1])) scan(fs.readFileSync(path.join(out, 'assets', m[1]), 'utf8')); } }; scan(fs.readFileSync(page, 'utf8'));
    const files = ['/boucle/', ...fs.readdirSync(dir).filter((f) => !/^(index\.html|sw\.js)$/.test(f)).map((f) => `/boucle/${f}`), ...[...found].map((f) => `/assets/${f}`)]; const h = crypto.createHash('sha1'); h.update(fs.readFileSync(page)); for (const f of files.slice(1)) h.update(fs.readFileSync(path.join(out, f))); fs.writeFileSync(path.join(dir, 'sw.js'), SW(h.digest('hex').slice(0, 10), files)); } };
}
