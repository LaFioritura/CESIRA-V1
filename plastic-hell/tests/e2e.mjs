// End-to-end: boot the instrument in Chromium, verify real audio output & live interaction.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
const outDir = process.argv[2] || '/tmp';
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5198', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1300 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.text().includes('late event')) console.log(m.text().slice(0,300)); }); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let fails = 0; const ok = (c, msg) => { console.log(c ? 'PASS' : 'FAIL', msg); if (!c) fails++; };
await page.goto('http://localhost:5198/plastic-hell/');
await page.getByText('POWER ON').click();
await page.waitForFunction(() => window.__plasticHell && window.__plasticHell.s.playing, null, { timeout: 15000 });
await page.waitForTimeout(6000);
const meter = await page.evaluate(() => window.__plasticHell.s.meter);
if (meter) for (let i = 0; i < 30; i++) { meter.rms = Math.max(meter.rms, await page.evaluate(() => window.__plasticHell.s.meter.rms)); await page.waitForTimeout(100); } // the loudest moment in three seconds: one instant can fall between two notes
ok(meter && meter.rms > 0.005, `audio engine produces sound (rms ${meter && meter.rms.toFixed(4)}, voices ${meter && meter.voices})`);
ok(meter && meter.late <= Math.max(3, meter.played * 0.05), `scheduler on time (late ${meter && meter.late}/${meter && meter.played} events, max ${meter && meter.maxLateMs} ms)`);
const st = await page.evaluate(() => window.__plasticHell.s.state);
ok(st.agents.filter((a) => a.enabled && a.level > 0).length >= 2, `multiple agents playing (${st.agents.filter((a) => a.level > 0).map((a) => a.id).join(',')})`);
await page.screenshot({ path: `${outDir}/ph-agents.png` });
// interventions
for (const [i, name] of [[1, 'drum'], [3, 'arrange'], [4, 'mutate'], [5, 'harmony'], [6, 'daw']]) { await page.keyboard.press(String(i)); await page.waitForTimeout(400); await page.screenshot({ path: `${outDir}/ph-${name}.png` }); }
await page.keyboard.press('1');
const before = await page.evaluate(() => JSON.stringify(window.__plasticHell.s.state.agents.find((a) => a.id === 'kick').pattern.lanes.kick));
await page.locator('[aria-label="KICK step 3"]').click();
await page.waitForTimeout(500);
const after = await page.evaluate(() => JSON.stringify(window.__plasticHell.s.state.agents.find((a) => a.id === 'kick').pattern.lanes.kick));
ok(before !== after, 'drum grid edits the kick pattern');
const log = await page.evaluate(() => window.__plasticHell.s.state.log.slice(-6).map((e) => e.msg).join(' | '));
ok(/Human contaminated KICK/.test(log), 'brain registered the human contamination');
await page.keyboard.press('s'); await page.waitForTimeout(600);
ok((await page.evaluate(() => window.__plasticHell.s.state.snapshots.length)) >= 1, 'snapshot saved without stopping');
ok(await page.evaluate(() => window.__plasticHell.s.playing), 'still playing after snapshot');
await page.keyboard.press('m'); await page.waitForTimeout(400);
const u = await page.evaluate(() => window.__plasticHell.s.state.undoDepth); ok(u >= 1, `mutation is undoable (depth ${u})`);
// recording
await page.evaluate(() => window.__plasticHell.startRecording()); await page.waitForTimeout(3000);
const dl = page.waitForEvent('download'); await page.evaluate(() => window.__plasticHell.stopRecording());
const d = await dl; await d.saveAs(`${outDir}/ph-live.wav`); const fs = await import('fs'); const size = fs.statSync(`${outDir}/ph-live.wav`).size;
ok(size > 48000 * 4 * 2.5, `live WAV recorded (${(size / 1e6).toFixed(2)} MB)`);
ok(await page.evaluate(() => window.__plasticHell.s.playing), 'performance continued through recording');
// DAW capture → arrangement playback
await page.evaluate(() => window.__plasticHell.arm(true)); await page.waitForTimeout(9000); await page.evaluate(() => window.__plasticHell.arm(false));
const cap = await page.evaluate(() => window.__plasticHell.s.daw.length); ok(cap >= 3, `DAW captured ${cap} bars of real material`);
await page.evaluate(() => window.__plasticHell.playArrangement(0)); await page.waitForTimeout(3000);
const m2 = await page.evaluate(() => window.__plasticHell.s.meter); ok(m2.late <= Math.max(3, m2.played * 0.05), `scheduler stays on time through interventions (late ${m2.late}/${m2.played})`); ok(m2.rms > 0.005 && (await page.evaluate(() => window.__plasticHell.s.source)) === 'arrangement', 'arrangement plays through the engine');
await page.screenshot({ path: `${outDir}/ph-daw-play.png` });
await page.evaluate(() => window.__plasticHell.backToBrain()); await page.waitForTimeout(2000);
// persistence
await page.evaluate(() => window.__plasticHell.autosave()); await page.waitForTimeout(800);
const barBefore = await page.evaluate(() => window.__plasticHell.s.state.bar);
const motifsBefore = await page.evaluate(() => window.__plasticHell.s.state.motifCount);
await page.reload(); await page.getByText('POWER ON').click(); await page.waitForTimeout(2500);
const restored = await page.evaluate(() => window.__plasticHell.s.state);
ok(restored.bar >= barBefore - 2 && restored.motifCount >= motifsBefore - 1 && restored.snapshots.length >= 1, `session restored (bar ${restored.bar}, motifs ${restored.motifCount}, snapshots ${restored.snapshots.length})`);
ok(errors.length === 0, `no page errors ${errors.slice(0, 3).join(' / ')}`);
await page.screenshot({ path: `${outDir}/ph-restored.png` });
await browser.close(); server.kill();
console.log(fails ? `${fails} FAILED` : 'ALL E2E PASSED'); process.exit(fails ? 1 : 0);
