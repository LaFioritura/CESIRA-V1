// MY SOUND: every knob of the editor really changes the sound, and the whole path works with real clicks
// (sculpt → A/B → save → reload → NEW SEED → delete), on desktop and on a phone. usage: node plastic-hell/tests/mysound.mjs [shotsDir]
import { createRequire } from 'module';
import { spawn } from 'child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const port = 5187, shots = process.argv[2] || null; let failed = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) failed++; };
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', String(port), '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const base = `http://localhost:${port}/plastic-hell/`;

// ---- 1. the engine: one knob at a time, from 0.1 to 0.9
{
  const page = await browser.newPage(); await page.goto(base + 'tests/offline.html'); await page.waitForFunction(() => window.testEvents);
  const rows = await page.evaluate(async () => {
    const { DESIGN } = await import('/plastic-hell/src/brain/mysounds.js'); const url = (await import('/plastic-hell/src/audio/plastic-worklet.js?url')).default;
    const sr = 48000; const render = async (c, params) => {
      const ctx = new OfflineAudioContext(2, sr * 2, sr); await ctx.audioWorklet.addModule(url);
      const n = c === 0 ? [36, 36] : c === 3 ? [33, 40] : [57, 64]; const events = n.map((x, i) => ({ f: 2400 + i * 24000, c, n: x, v: 0.9, d: 16000, a: 0, sl: i && c === 3 ? 1 : 0 }));
      const node = new AudioWorkletNode(ctx, 'plastic-hell', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { events, autos: [], params: [{ key: 'm.noise', value: 0 }, ...params], seed: 5 } });
      node.connect(ctx.destination); return (await ctx.startRendering()).getChannelData(0); };
    const out = []; for (const [ag, c] of [['kick', 0], ['bass', 3], ['lead', 10]]) { const d = Object.entries(DESIGN[ag]).map(([k, v]) => ({ key: `${ag}.${k}`, value: v }));
      const cmp = (a, b) => { let e = 0, t = 0, bad = 0, pk = 0; for (let i = 0; i < a.length; i++) { e += (a[i] - b[i]) ** 2; t += a[i] ** 2 + b[i] ** 2; if (!Number.isFinite(a[i] + b[i])) bad++; pk = Math.max(pk, Math.abs(a[i]), Math.abs(b[i])); } return { diff: Math.sqrt(e / (t || 1)), bad, pk }; };
      out.push({ k: `${ag} (same twice)`, same: true, ...cmp(await render(c, d), await render(c, d)) });
      for (const k of Object.keys(DESIGN[ag])) { const at = (v) => render(c, [...d, { key: `${ag}.${k}`, value: v }]); out.push({ k: `${ag}.${k}`, ...cmp(await at(0.1), await at(0.9)) }); } }
    return out; });
  const knobs = rows.filter((r) => !r.same); const mute = knobs.filter((r) => r.diff < 0.05);
  ok(rows.filter((r) => r.same).every((r) => r.diff < 0.001) && !mute.length, `every knob changes the sound (${knobs.length - mute.length}/${knobs.length}) · ${knobs.map((r) => `${r.k} ${Math.round(r.diff * 100)}`).join(' · ')}`);
  ok(rows.every((r) => r.bad === 0 && r.pk > 0.01 && r.pk <= 1), `no broken samples, never silent, never over full scale (peak ${Math.max(...rows.map((r) => r.pk)).toFixed(2)})`); await page.close();
}

// ---- 2. the editor, with real clicks
const errors = [];
async function open(ctx, url) { const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await p.goto(url); await p.getByText('POWER ON').click({ timeout: 8000 }).catch(() => { throw new Error('the app did not open: ' + errors.join(' ')); }); await p.waitForFunction(() => window.__plasticHell && window.__plasticHell.s.playing && window.__plasticHell.s.state, null, { timeout: 20000 }); return p; }
const agent = (p, id) => p.evaluate((x) => { const a = window.__plasticHell.s.state.agents.find((y) => y.id === x); return { preset: a.preset, id: a.presetId, t: a.timbre }; }, id);
const until = (p, f, a) => p.waitForFunction(f, a, { timeout: 9000 }).then(() => true, () => false);
const drag = async (p, label, dy) => { const k = p.locator('.ds .knob', { hasText: label }).first(); const b = await k.locator('svg').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + dy, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500); };
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: shots ? 2 : 1 }); let p = await open(ctx, base + '?seed=23');
  await p.locator('.rack-tabs .btn', { hasText: 'MY SOUND' }).click(); const before = await agent(p, 'kick');
  await drag(p, 'LENGTH', -45); const mine = await agent(p, 'kick');
  ok(Math.abs(mine.t.decay - before.t.decay) > 0.1, `turning LENGTH moves the kick (${before.t.decay} → ${mine.t.decay})`);
  await p.locator('.ds .btn', { hasText: 'B · MINE' }).click(); await p.waitForTimeout(500); const a = await agent(p, 'kick');
  await p.locator('.ds .btn', { hasText: 'A · BEFORE' }).click(); await p.waitForTimeout(500); const b = await agent(p, 'kick');
  ok(Math.abs(a.t.decay - before.t.decay) < 0.002 && b.t.decay === mine.t.decay, `A/B: before ${a.t.decay} · mine ${b.t.decay}`);
  await p.locator('.ds .btn', { hasText: 'TRY' }).click();
  await p.locator('.ds-save input').fill('nome mio'); await p.keyboard.press('Enter');
  ok(await until(p, () => window.__plasticHell.s.state.agents[0].presetId === 'my:kick:NOME MIO'), 'typed a name and pressed ENTER: saved and playing');
  if (shots) await p.screenshot({ path: `${shots}/desktop.png` });
  await p.locator('.ds .btn', { hasText: 'ONLY MINE' }).click(); await until(p, () => window.__plasticHell.s.state.mineMode === 'only');
  await p.locator('.d-quick .btn', { hasText: 'NEW SEED' }).click();
  ok(await until(p, () => window.__plasticHell.s.state.seed !== 23 && window.__plasticHell.s.state.agents[0].presetId === 'my:kick:NOME MIO'), 'NEW SEED: another piece, still your kick');
  await p.evaluate(() => { localStorage.removeItem('plastic-hell.session.v1'); }); await p.close();
  p = await open(ctx, base + '?seed=101');
  const st = await p.evaluate(() => { const s = window.__plasticHell.s.state; return { n: s.mySounds.length, mode: s.mineMode, id: s.agents[0].presetId, d: s.agents[0].timbre.decay }; });
  ok(st.n === 1 && st.mode === 'only' && st.id === 'my:kick:NOME MIO', `page reopened: the sound is still there and in use (${JSON.stringify(st)})`);
  await p.locator('.rack-tabs .btn', { hasText: 'MY SOUND' }).click(); const x = p.locator('.ds-item .btn').nth(1); await x.click(); await x.click();
  ok(await until(p, () => window.__plasticHell.s.state.mySounds.length === 0) && await p.evaluate(() => JSON.parse(localStorage.getItem('plastic-hell.mysounds.v1')).list.length) === 0, 'delete asks once, then removes it');
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: shots ? 3 : 1 }); const p = await open(ctx, base + '?seed=23');
  await p.locator('.m-nav button', { hasText: 'SOUND' }).tap(); await p.locator('.ds .btn', { hasText: 'LEAD' }).first().tap();
  await p.locator('.ds-save input').fill('voce'); await p.locator('.ds-save .btn').tap();
  ok(await until(p, () => window.__plasticHell.s.state.mySounds.some((s) => s.id === 'my:lead:VOCE')), 'phone: choose the lead, name it, save it'); if (shots) await p.screenshot({ path: `${shots}/phone.png` }); await ctx.close();
}
ok(!errors.length, `no errors in the page ${errors.slice(0, 3).join(' | ')}`);
console.log(failed ? `${failed} FAILED` : 'MY SOUND OK'); await browser.close(); server.kill(); process.exit(failed ? 1 : 0);
