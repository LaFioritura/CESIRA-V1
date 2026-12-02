// usage: node plastic-hell/tests/bass-demo.mjs <outdir> — the same bassline, NORMAL → SLAP → REVERSE, with a 4/4 kick and house hats
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
const outDir = process.argv[2] || '.';
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5198', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname });
process.on('exit', () => { try { server.kill(); } catch {} });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch(); const page = await browser.newPage({ acceptDownloads: true });
await page.goto('http://localhost:5198/plastic-hell/tests/offline.html'); await page.waitForFunction(() => window.renderEventsWav);
const sr = 48000, bpm = 124, step = sr * 60 / bpm / 4; const ev = [];
const root = [33, 33, 36, 31]; // A, A, C, G
const slap = [[0, 0, 0, 1, 0.95], [2, 0, 0, 0.5, 0.42], [3, 0, 12, 0.5, 0.92], [6, 0, 0, 1, 0.85], [7, 0, 12, 0.5, 0.82], [10, 7, 0, 1, 0.85], [11, 7, 12, 0.5, 0.9], [14, 0, 12, 0.5, 0.88]];
const rev = [[2, 0, 0, 1.9, 0.9], [6, 0, 0, 1.9, 0.9], [10, 0, 0, 1.9, 0.9], [14, 7, 0, 1.9, 0.9]];
const norm = [[0, 0, 0, 1.5, 0.9], [3, 0, 12, 0.5, 0.8], [6, 0, 0, 1, 0.85], [8, 0, 0, 1.5, 0.9], [11, 0, 12, 0.5, 0.8], [14, 7, 0, 1, 0.85]];
const parts = [[norm, 0], [slap, 1], [rev, 2]]; let bar = 0;
for (const [line, x] of parts) for (let r = 0; r < 4; r++, bar++) {
  const b0 = bar * 16 * step; const rt = root[r];
  for (let k = 0; k < 4; k++) ev.push({ f: Math.round(b0 + k * 4 * step), c: 0, n: 36, v: 0.95, d: 4000, a: 0, sl: 0 });
  for (let h = 0; h < 16; h++) ev.push({ f: Math.round(b0 + h * step), c: 2, n: h % 4 === 2 ? 46 : 42, v: h % 4 === 2 ? 0.7 : 0.3, d: 2000, a: 0, sl: 0 });
  ev.push({ f: Math.round(b0 + 4 * step), c: 1, n: 38, v: 0.8, d: 3000, a: 0, sl: 0 }, { f: Math.round(b0 + 12 * step), c: 1, n: 38, v: 0.8, d: 3000, a: 0, sl: 0 });
  for (const [s, d, o, l, v] of line) ev.push({ f: Math.round(b0 + s * step + (x === 1 && s % 4 === 0 ? 0.12 * step : 0)), c: 3, n: rt + d + o, v, d: Math.round(l * step * 0.94), a: v > 0.9 ? 1 : 0, sl: 0, ...(x ? { x } : {}) });
}
ev.sort((a, b) => a.f - b.f);
const dl = page.waitForEvent('download', { timeout: 0 });
const res = await page.evaluate(([list, secs]) => window.renderEventsWav(list, [], secs, 'bass-normal-slap-reverse'), [ev, Math.ceil(bar * 16 * step / sr) + 1]);
const d = await dl; await d.saveAs(`${outDir}/bass-normal-slap-reverse.wav`);
console.log(JSON.stringify(res)); await browser.close(); server.kill(); process.exit(0);
