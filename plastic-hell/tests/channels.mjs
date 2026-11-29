import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
const seconds = Number(process.argv[2] || 60), seed = Number(process.argv[3] || 7);
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5199', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('PAGEERR', e.message));
await page.goto('http://localhost:5199/plastic-hell/tests/offline.html');
await page.waitForFunction(() => window.renderOffline);
for (const solo of [null, 'kick', 'snare', 'hat', 'bass', 'acid', 'riff', 'stab', 'noise', 'atmos', 'fx', 'lead']) {
  const r = await page.evaluate((o) => window.renderOffline(o), { seconds, seed, solo });
  const rm = r.secs.map((x) => x.rms);
  console.log((solo || 'MASTER').padEnd(7), 'avg', (rm.reduce((a, b) => a + b, 0) / rm.length).toFixed(1), 'peak', r.maxPeak.toFixed(2), 'nan', r.nans, '|', rm.map((x) => Math.round(x)).join(' '));
}
await browser.close(); server.kill(); process.exit(0);
