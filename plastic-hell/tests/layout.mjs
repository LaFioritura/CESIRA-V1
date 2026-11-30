// Layout test: desktop fits one screen without page scroll; mobile has no horizontal overflow and every view works.
import { createRequire } from 'module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
const out = process.argv[2] || '/tmp';
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5194', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const errors = [];
for (const [w, h] of [[1920, 1080], [1440, 900], [1366, 768]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://localhost:5194/plastic-hell/'); await page.getByText('POWER ON').click();
  await page.waitForFunction(() => window.__plasticHell && window.__plasticHell.s.state, null, { timeout: 15000 }); await page.waitForTimeout(2500);
  for (const k of ['1', '2', '3', '4', '5', '6']) {
    await page.keyboard.press(k); await page.waitForTimeout(250);
    const m = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ih: innerHeight, sw: document.documentElement.scrollWidth, iw: innerWidth }));
    ok(m.sh <= m.ih + 1 && m.sw <= m.iw + 1, `${w}x${h} grid ${k}: no page scroll (${m.sw}x${m.sh})`);
    if (w !== 1366 || k === '1' || k === '2') await page.screenshot({ path: `${out}/lay-${w}-${k}.png` });
  }
  for (const r of ['DJ · PERFORMER', 'MIXER', 'TAP · GESTURE', 'PERSONALITY', 'REC · SAVE', 'SOUND LAB']) {
    await page.getByRole('button', { name: r, exact: true }).click(); await page.waitForTimeout(200);
    const m = await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1);
    ok(m, `${w}x${h} rack ${r}: no page scroll`);
    if (w === 1440) await page.screenshot({ path: `${out}/lay-${w}-rack-${r.split(' ')[0]}.png` });
  }
  await page.close();
}
const mob = await browser.newContext({ ...devices['iPhone 13'] });
const page = await mob.newPage(); page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://localhost:5194/plastic-hell/'); await page.getByText('POWER ON').click();
await page.waitForFunction(() => window.__plasticHell && window.__plasticHell.s.state, null, { timeout: 15000 }); await page.waitForTimeout(2500);
for (const v of ['GRID', 'BRAIN', 'MACRO', 'LIVE', 'SOUND', 'REC']) {
  await page.locator('.m-nav button', { hasText: v }).click(); await page.waitForTimeout(300);
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
  ok(m.sw <= 391 && m.iw <= 391, `mobile ${v}: no horizontal page overflow (${m.sw}/${m.iw})`);
  if (m.sw > 391) console.log(await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > 391 && !(e.parentElement && e.parentElement.getBoundingClientRect().right > 391)).slice(0, 6).map((e) => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().left) + '-' + Math.round(e.getBoundingClientRect().right) + ' [' + e.textContent.slice(0, 40) + ']').join(' | ')));
  await page.screenshot({ path: `${out}/lay-mobile-${v}.png` });
}
await page.locator('.m-nav button', { hasText: 'GRID' }).click(); await page.getByRole('button', { name: 'DRUM', exact: true }).click(); await page.waitForTimeout(300);
const before = await page.evaluate(() => JSON.stringify(window.__plasticHell.s.state.agents.find((a) => a.id === 'kick').pattern.lanes.kick));
await page.locator('[aria-label="KICK step 3"]').tap(); await page.waitForTimeout(500);
const after = await page.evaluate(() => JSON.stringify(window.__plasticHell.s.state.agents.find((a) => a.id === 'kick').pattern.lanes.kick));
ok(before !== after, 'mobile: tapping the drum grid edits the pattern');
await page.screenshot({ path: `${out}/lay-mobile-DRUM.png` });
ok(await page.evaluate(() => window.__plasticHell.s.meter && window.__plasticHell.s.meter.rms > 0.005), 'mobile: audio running');
ok(errors.length === 0, `no page errors ${errors.slice(0, 2).join(' / ')}`);
await browser.close(); server.kill(); console.log(fails ? `${fails} FAILED` : 'ALL LAYOUT TESTS PASSED'); process.exit(fails ? 1 : 0);
