// MIX REPORT — objective "chiasso" metrics for refinement rounds.
// usage: node plastic-hell/tests/mix-report.mjs [label] [seconds] [seed] [personality]
// writes plastic-hell/reports/<label>.json and prints a compact table; compare rounds with --compare a b
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
import fs from 'fs';
const root = new URL('../../', import.meta.url).pathname; const dir = root + 'plastic-hell/reports'; fs.mkdirSync(dir, { recursive: true });
if (process.argv[2] === '--compare') {
  const [a, b] = [3, 4].map((i) => JSON.parse(fs.readFileSync(`${dir}/${process.argv[i]}.json`)));
  const row = (k, x, y) => console.log(k.padEnd(26), String(x).padStart(8), '→', String(y).padStart(8));
  for (const k of ['rmsDb', 'crestDb', 'avgLayers', 'maxLayers', 'pctOver5']) row('master.' + k, a.master[k], b.master[k]);
  for (const k of Object.keys(a.master.bands)) row('master band ' + k + ' %', a.master.bands[k], b.master.bands[k]);
  console.log('top masking pairs before:', a.pairs.slice(0, 5).map((p) => p.join(' ')).join(', '));
  console.log('top masking pairs after: ', b.pairs.slice(0, 5).map((p) => p.join(' ')).join(', '));
  for (const ag of Object.keys(a.agents)) row(`${ag} active% / dB`, `${a.agents[ag].activePct}/${a.agents[ag].rmsDb}`, `${b.agents[ag].activePct}/${b.agents[ag].rmsDb}`);
  process.exit(0);
}
const label = process.argv[2] || 'current', seconds = Number(process.argv[3] || 120), seed = Number(process.argv[4] || 23), pers = process.argv[5] || 'destroyer', form = process.argv[6] || 'flow';
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5195', '--strictPort'], { cwd: root, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch(); const page = await browser.newPage();
page.on('pageerror', (e) => console.error('PAGEERR', e.message));
await page.goto('http://localhost:5195/plastic-hell/tests/offline.html'); await page.waitForFunction(() => window.analyzeMix);
const r = await page.evaluate((o) => window.analyzeMix(o), { seconds, seed, mix: { [pers]: 1 }, form });
r.label = label; r.date = new Date().toISOString();
fs.writeFileSync(`${dir}/${label}.json`, JSON.stringify(r, null, 1));
console.log(`MIX REPORT ${label} — ${pers} seed ${seed}, ${seconds}s`);
console.log('master', JSON.stringify(r.master));
console.log('masking (overlap %)', r.pairs.map((p) => p.join(' ')).join(', '));
for (const [a, x] of Object.entries(r.agents)) console.log(a.padEnd(6), `active ${String(x.activePct).padStart(3)}%`, `rms ${x.rmsDb}`, JSON.stringify(x.bands));
await browser.close(); server.kill(); process.exit(0);
