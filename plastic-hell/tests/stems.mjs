// STEMS — offline render of the full mix and of every agent soloed (same seed → same performance), through the real
// brain + worklet. usage: node plastic-hell/tests/stems.mjs <outdir> [seconds=300] [seed] [personality=destroyer] [mixMode]
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
import fs from 'fs';
const [outDir, secA, seedA, pers = 'destroyer', mixMode] = process.argv.slice(2); const seconds = Number(secA || 300), seed = Number(seedA || 99739281);
if (!outDir) { console.error('usage: stems.mjs <outdir> [seconds] [seed] [personality] [mixMode]'); process.exit(1); }
fs.mkdirSync(outDir, { recursive: true });
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5198', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch(); const page = await browser.newPage({ acceptDownloads: true });
page.on('pageerror', (e) => console.error('PAGEERR', e.message));
await page.goto('http://localhost:5198/plastic-hell/tests/offline.html'); await page.waitForFunction(() => window.renderOffline);
const AGS = [null, 'kick', 'snare', 'hat', 'bass', 'acid', 'riff', 'stab', 'noise', 'atmos', 'fx', 'lead'];
for (const solo of AGS) {
  const dl = page.waitForEvent('download', { timeout: 0 });
  const r = await page.evaluate((o) => window.renderOffline(o), { seconds, seed, mix: { [pers]: 1 }, mixMode: mixMode || null, solo, download: true, sr: 44100 });
  const name = `${outDir}/${pers}-${seed}-${solo || 'MIX'}.wav`; await (await dl).saveAs(name);
  const rms = r.secs.map((x) => x.rms); console.log(`${(solo || 'MIX').padEnd(6)} ${name.split('/').pop()} · avg ${(rms.reduce((a, b) => a + b, 0) / rms.length).toFixed(1)} dB · peak ${(20 * Math.log10(r.maxPeak + 1e-9)).toFixed(1)} dBFS · clip ${r.clip}`);
}
await browser.close(); process.exit(0);
