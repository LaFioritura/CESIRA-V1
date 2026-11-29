// TEST H (live): play in real time with continuous random interventions + recording; check timing & memory.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
const minutes = Number(process.argv[2] || 4);
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5196', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
const heap = async () => { const m = await cdp.send('Performance.getMetrics'); return m.metrics.find((x) => x.name === 'JSHeapUsedSize').value / 1e6; };
await page.goto('http://localhost:5196/plastic-hell/'); await page.getByText('POWER ON').click(); await page.waitForTimeout(4000);
const acts = [
  () => page.evaluate(() => window.__plasticHell.act({ type: 'mutate', target: 'all', mtype: 'chaos', intensity: Math.random() })),
  () => page.evaluate(() => window.__plasticHell.act({ type: 'macro', key: ['energy', 'chaos', 'density', 'aggression', 'harmony'][Math.floor(Math.random() * 5)], value: Math.random() })),
  () => page.evaluate(() => window.__plasticHell.sound('filter', 0.2 + Math.random() * 0.6)),
  () => page.evaluate(() => window.__plasticHell.act({ type: 'step', agent: 'kick', lane: 'kick', step: Math.floor(Math.random() * 16), cell: Math.random() < 0.5 ? null : { v: 1, p: 1, r: 1 } })),
  () => page.evaluate(() => window.__plasticHell.act({ type: 'chord', deg: Math.floor(Math.random() * 7), bars: 2 })),
  () => page.evaluate(() => window.__plasticHell.act({ type: 'snapshot' })),
  () => page.evaluate(() => { window.__plasticHell.stutter(true, 1); setTimeout(() => window.__plasticHell.stutter(false), 300); }),
  () => page.evaluate(() => window.__plasticHell.act({ type: 'section', sectionType: ['DROP', 'BREAKDOWN', 'BURST', 'TENSION'][Math.floor(Math.random() * 4)], when: 'next' })),
  () => page.keyboard.press(String(1 + Math.floor(Math.random() * 6))),
];
const h0 = await heap(); const t0 = Date.now(); let n = 0;
await page.evaluate(() => window.__plasticHell.startRecording());
const dl = page.waitForEvent('download', { timeout: 0 });
while (Date.now() - t0 < minutes * 60000) {
  const k = Math.floor(Math.random() * acts.length); const r = await Promise.race([acts[k]().then(() => 'ok'), new Promise((res) => setTimeout(() => res('TIMEOUT'), 10000))]); if (r !== 'ok') console.log('action', k, 'hung'); n++;
  await page.waitForTimeout(1500 + Math.random() * 2000);
  if (Date.now() - t0 > 60000 && !page.__recStopped) { page.__recStopped = true; await page.evaluate(() => window.__plasticHell.stopRecording()); }
}
const d = await Promise.race([dl, new Promise((res) => setTimeout(() => res(null), 15000))]); if (!d) console.log('no recording download'); else await d.saveAs('/tmp/soak-rec.wav');
const met = await page.evaluate(() => window.__plasticHell.s.meter); const st = await page.evaluate(() => window.__plasticHell.s.state);
await page.evaluate(() => { if (window.gc) window.gc(); }); const h1 = await heap();
console.log(`${minutes} min live, ${n} interventions, bar ${st.bar}, sections ${st.history.length}, motifs ${st.motifCount}`);
console.log(`events played ${met.played}, late ${met.late}, dropped ${met.dropped}, max late ${met.maxLateMs} ms, NaN resets ${met.nan}, still playing ${await page.evaluate(() => window.__plasticHell.s.playing)}`);
const berr = await page.evaluate(() => (window.__plasticHell.errors || []).map((e) => e.message + ' ' + e.stack.split('\n')[1]));
console.log('brain errors', berr.length, berr.slice(0, 3).join(' | '));
console.log(`JS heap ${h0.toFixed(1)} MB → ${h1.toFixed(1)} MB; page errors ${errors.length} ${errors.slice(0, 2).join(' / ')}`);
await browser.close(); server.kill(); process.exit(0);
