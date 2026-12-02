// OPENINGS — offline renders (real brain + worklet) of the first seconds of several sessions, to hear the opening strategies.
// usage: node plastic-hell/tests/openings.mjs <outdir> [seconds=40]
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
import fs from 'fs';
const outDir = process.argv[2]; const seconds = Number(process.argv[3] || 40); fs.mkdirSync(outDir, { recursive: true });
const RUNS = [[2, 'destroyer'], [3, 'destroyer'], [1, 'destroyer'], [6, 'industrial'], [7, 'acid'], [4, 'destroyer'], [14, 'destroyer']];
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5189', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch(); const page = await browser.newPage({ acceptDownloads: true });
await page.goto('http://localhost:5189/plastic-hell/tests/offline.html'); await page.waitForFunction(() => window.renderOffline);
for (const [seed, pers] of RUNS) {
  const dl = page.waitForEvent('download', { timeout: 0 });
  const r = await page.evaluate((o) => window.renderOffline(o), { seconds, seed, mix: { [pers]: 1 }, download: true, sr: 44100 });
  const opening = (r.plans[0].log.find((m) => m.startsWith('Opening:')) || '?'); const kind = opening.replace('Opening: ', '').split(' ·')[0].replace(/[^a-z]+/gi, '-').toLowerCase();
  const name = `${outDir}/opening-${pers}-${seed}-${kind}.wav`; await (await dl).saveAs(name);
  console.log(name.split('/').pop(), '·', opening, '· peak', (20 * Math.log10(r.maxPeak)).toFixed(1), 'dBFS');
}
await browser.close(); process.exit(0);
