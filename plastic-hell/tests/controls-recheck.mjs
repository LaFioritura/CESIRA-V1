// Targeted re-check of the controls the broad audit could not judge (downloads, scrolled lists, knob feedback).
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
const port = 5194;
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', String(port), '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1700, height: 1100 }, acceptDownloads: true });
const downloads = []; page.on('download', (d) => downloads.push(d.suggestedFilename()));
await page.goto(`http://localhost:${port}/plastic-hell/?seed=23`);
await page.getByText('POWER ON').click();
await page.waitForFunction(() => window.__plasticHell && window.__plasticHell.s.playing, null, { timeout: 15000 });
await page.waitForTimeout(3000);
const st = () => page.evaluate(() => window.__plasticHell.s.state);
const rack = async (name) => { await page.locator('.rack-tabs button', { hasText: name }).first().click(); await page.waitForTimeout(400); };
const out = (ok, msg) => console.log(ok ? 'OK  ' : 'BAD ', msg);
// knob feedback while dragging: does the knob follow the hand?
async function dragKnob(sel, label) {
  const el = page.locator(`${sel} [role=slider][aria-label="${label}"]`).first(); await el.scrollIntoViewIfNeeded();
  const v0 = Number(await el.getAttribute('aria-valuenow')); const bb = await el.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.down();
  const dir = v0 > 50 ? 1 : -1; await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2 + dir * 60, { steps: 6 }); await page.waitForTimeout(150);
  const during = Number(await el.getAttribute('aria-valuenow')); await page.mouse.up();
  await page.waitForTimeout(400); const after400 = Number(await el.getAttribute('aria-valuenow'));
  await page.waitForTimeout(3000); const after3s = Number(await el.getAttribute('aria-valuenow'));
  const moved = Math.abs(during - v0) >= 10;
  out(moved, `${label}: knob shows ${v0} → while dragging ${during} → 0.4 s after ${after400} → 3 s after ${after3s}`);
  return { v0, during, after400, after3s };
}
await rack('SOUND LAB');
await dragKnob('.d-rack', 'DISTORTION'); await dragKnob('.d-rack', 'FILTER');
const firstTimbre = await page.locator('.d-rack [role=slider]').nth(10).getAttribute('aria-label'); await dragKnob('.d-rack', firstTimbre);
await rack('DJ');
for (const l of ['MOOG CUTOFF', 'DELAY THROW', 'REVERB THROW']) await dragKnob('.d-rack', l);
await dragKnob('.d-left', 'ENERGY');
// DJ knob: after grabbing, does the performer leave it alone?
{ const el = page.locator('.d-rack [role=slider][aria-label="MOOG CUTOFF"]').first(); const seq = []; for (let i = 0; i < 8; i++) { seq.push(Number(await el.getAttribute('aria-valuenow'))); await page.waitForTimeout(2500); } console.log('INFO MOOG CUTOFF after grab, every 2.5 s:', seq.join(' ')); }
// snapshots
await rack('REC');
await page.evaluate(() => window.__plasticHell.act({ type: 'snapshot', label: 'probe' })); await page.waitForTimeout(800);
const before = (await st()).bar;
await page.locator('.d-rack button', { hasText: /^NOW$/ }).last().click(); await page.waitForTimeout(1500);
const log = (await st()).log.slice(-6).map((e) => e.msg).join(' | '); out(/recall|Recall|snapshot|SNAPSHOT/i.test(log), `snapshot NOW: log → ${log.slice(0, 200)}`);
for (const [label, re] of [['SAVE PROJECT', /json/], ['EXPORT IDENTITY', /json/], ['EXPORT PATTERNS', /json/]]) { const n = downloads.length; await page.locator('.d-rack button', { hasText: label }).first().click(); await page.waitForTimeout(2500); out(downloads.length > n, `${label}: download ${downloads.slice(n).join(', ') || 'none'}`); }
{ const n = downloads.length; await page.locator('.d-rack button', { hasText: 'RENDER FUTURE 2 MIN' }).first().click(); await page.waitForTimeout(60000); out(downloads.length > n, `RENDER FUTURE 2 MIN: download ${downloads.slice(n).join(', ') || 'none within 60 s'}`); }
// gestures: REC GESTURE then turn a sound knob for 2 bars
await rack('TAP'); await page.locator('.d-rack button', { hasText: 'REC GESTURE 2 BARS' }).click();
await rack('SOUND LAB'); const k = page.locator('.d-rack [role=slider][aria-label="FILTER"]').first(); const bb = await k.boundingBox();
await page.mouse.move(bb.x + 20, bb.y + 20); await page.mouse.down(); for (let i = 0; i < 20; i++) { await page.mouse.move(bb.x + 20, bb.y + 20 + Math.sin(i / 3) * 50); await page.waitForTimeout(250); } await page.mouse.up(); await page.waitForTimeout(4000);
const g = (await st()).gestures.length; out(g > 0, `REC GESTURE → ${g} gesture loop(s) registered`);
await browser.close(); process.exit(0);
