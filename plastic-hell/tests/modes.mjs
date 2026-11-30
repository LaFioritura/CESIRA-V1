// Compare the three mix behaviours on real renders (same seed): level, crest, peak, clipping, DC.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
const seconds = Number(process.argv[2] || 120), seed = Number(process.argv[3] || 23);
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5190', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto('http://localhost:5190/plastic-hell/tests/offline.html'); await p.waitForFunction(() => window.renderOffline);
for (const mode of ['clean', 'pushed', 'destroyed']) {
  const r = await p.evaluate((o) => window.renderOffline(o), { seconds, seed, mixMode: mode });
  const rms = r.secs.map((x) => x.rms); const avg = rms.reduce((a, c) => a + c, 0) / rms.length; const pk = 20 * Math.log10(r.maxPeak);
  const bands = [0, 1, 2, 3].map((k) => (r.secs.reduce((s, x) => s + x.bands[k], 0) / r.secs.length).toFixed(2));
  console.log(mode.padEnd(10), `rms ${avg.toFixed(1)} dB · peak ${pk.toFixed(1)} dBFS · crest ${(pk - avg).toFixed(1)} dB · clipped s ${r.clip} · DC ${r.dc} · NaN ${r.nans} · bands <150/600/3k/>3k ${bands.join(' ')}`);
}
await b.close(); process.exit(0);
