// CONTROLS AUDIT: press every button, turn every knob and move every slider of the real app, one at a time,
// and record what happened: a message to the brain or to the audio engine, a change in the brain state, a log line.
// Then check whether knob values SURVIVE (or the brain overwrites them a few bars later).
// usage: node plastic-hell/tests/controls-audit.mjs [outFile] [port]
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
const outFile = process.argv[2] || '/tmp/controls-audit.json', port = Number(process.argv[3] || 5193);
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', String(port), '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1700, height: 1100 }, acceptDownloads: true });
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
page.on('dialog', (d) => d.dismiss().catch(() => {}));
page.on('download', (d) => d.cancel().catch(() => {}));
await page.goto(`http://localhost:${port}/plastic-hell/?seed=23`);
await page.getByText('POWER ON').click();
await page.waitForFunction(() => window.__plasticHell && window.__plasticHell.s.playing, null, { timeout: 15000 });
await page.waitForTimeout(4000);
// spy on every message that leaves the UI
await page.evaluate(() => {
  const m = window.__plasticHell; window.__msgs = [];
  const wrap = (obj, tag) => { const orig = obj.postMessage.bind(obj); obj.postMessage = (msg, tr) => { try { const t = msg.type; const d = t === 'act' ? `act:${msg.action.type}${msg.action.prop ? '.' + msg.action.prop : ''}${msg.action.key ? '.' + msg.action.key : ''}` : t === 'param' ? `param:${msg.fullKey || msg.key}` : t === 'ramp' ? `ramp:${msg.key}` : t; if (!['meterReq'].includes(t)) window.__msgs.push(`${tag}:${d}`); } catch {} return orig(msg, tr); }; };
  wrap(m.worker, 'brain'); wrap(m.node.port, 'audio');
});
// a stable fingerprint of the brain state (what a control could legitimately change)
const snap = () => page.evaluate(() => {
  const st = window.__plasticHell.s.state; const s = window.__plasticHell.s;
  const flat = {}; const walk = (o, p, d) => { if (o === null || o === undefined) { flat[p] = String(o); return; } if (typeof o !== 'object') { flat[p] = o; return; } if (d > 4) { flat[p] = JSON.stringify(o).length; return; } if (Array.isArray(o)) { flat[p + '#'] = o.length; if (o.length <= 24) o.forEach((x, i) => walk(x, `${p}[${i}]`, d + 1)); return; } for (const [k, v] of Object.entries(o)) walk(v, p ? `${p}.${k}` : k, d + 1); };
  walk(st, '', 0); walk({ daw: { armed: s.daw.armed, length: s.daw.length, tracks: s.daw.tracks && s.daw.tracks.length }, recording: s.recording, source: s.source, playing: s.playing }, 'ui', 0);
  return { flat, logN: st.log.length ? st.log[st.log.length - 1].n : 0, log: st.log.slice(-12).map((e) => ({ n: e.n, msg: e.msg })) };
});
const VOLATILE = /^(bar|energy|tension|dims|staleBars|log|history|queue|scheduled|signals|meter|act\.|motifCount|themes|sources|anti|negotiation|conflicts|bpm|chord|root|section\.|plan\.|song\.|agents\[\d+\]\.(pattern|lastNotes|notes|motif|motifId|activity|level|playing|preset|timbre|bus|relation|mode|fg|role|style|oct|density)|tensionPlan|human|undoDepth|progText|strategy|recent|obsession|evaluator|spaces|noiseRole|targetEnergy|hypnotic|tolerance|dj|auto|performer|mixGains|mix\b)/;
// learn what changes by itself: sample the state with nobody touching anything
const natural = new Set();
{ let a = await snap(); for (let i = 0; i < 14; i++) { await page.waitForTimeout(900); const b = await snap(); for (const k of new Set([...Object.keys(a.flat), ...Object.keys(b.flat)])) if (a.flat[k] !== b.flat[k]) natural.add(k); a = b; } }
const diff = (a, b) => [...new Set([...Object.keys(a.flat), ...Object.keys(b.flat)])].filter((k) => a.flat[k] !== b.flat[k] && !natural.has(k) && !VOLATILE.test(k));
const results = [];
const REGIONS = [];
const TABS = ['DRUM', 'AGENTS', 'ARRANGE', 'MUTATE', 'HARMONY', 'DAW'];
const RACKS = ['DJ · PERFORMER', 'SOUND LAB', 'MIXER', 'TAP · GESTURE', 'PERSONALITY', 'REC · SAVE'];
REGIONS.push({ name: 'HEADER', sel: '.d-head', setup: null });
REGIONS.push({ name: 'LEFT (master + pads)', sel: '.d-left', setup: null });
for (const t of TABS) REGIONS.push({ name: `GRID ${t}`, sel: '.d-center .grid-body', setup: t, kind: 'tab' });
for (const r of RACKS) REGIONS.push({ name: `RACK ${r}`, sel: '.d-rack .rack-body', setup: r, kind: 'rack' });
const SKIP = /POWER|^NEW$|● REC|■ \d|^■ STOP|▶ PLAY/;
const label = (el) => el.evaluate((e) => { const t = (e.getAttribute('aria-label') || e.innerText || e.title || e.getAttribute('name') || '').replace(/\s+/g, ' ').trim(); const z = e.closest('.zone, .zone-bare'); const zt = z && z.querySelector('.zone-title > span') ? z.querySelector('.zone-title > span').innerText : ''; let sub = ''; let p = e.parentElement; for (let i = 0; i < 4 && p; i++, p = p.parentElement) { const h = p.previousElementSibling; if (h && h.classList && h.classList.contains('zone-title')) { sub = h.innerText; break; } } return { t: t.slice(0, 40), zone: zt, sub: sub.slice(0, 30), tag: e.tagName, role: e.getAttribute('role'), type: e.getAttribute('type'), on: e.classList.contains('on'), disabled: e.disabled }; });
for (const R of REGIONS) {
  if (R.setup) { const tabBtn = page.locator(R.kind === 'tab' ? '.tabs .tab' : '.rack-tabs button', { hasText: R.setup }).first(); await tabBtn.click(); await page.waitForTimeout(500); }
  const count = await page.locator(`${R.sel} button, ${R.sel} [role=slider], ${R.sel} input, ${R.sel} select`).count();
  console.log(`== ${R.name}: ${count} controls`);
  const seen = new Set();
  for (let i = 0; i < count; i++) {
    const el = page.locator(`${R.sel} button, ${R.sel} [role=slider], ${R.sel} input, ${R.sel} select`).nth(i);
    if (!(await el.count())) continue;
    let info; try { info = await label(el); } catch { continue; }
    const key = `${info.zone}|${info.sub}|${info.t}`;
    if (SKIP.test(info.t) || info.disabled) { results.push({ region: R.name, ...info, verdict: 'SKIPPED' }); continue; }
    // the drum/agent step grids have dozens of identical cells: test the first 3 of each kind only
    const kind = info.t.replace(/\d+/g, '#'); const kc = (seen[kind] = (seen[kind] || 0) + 1); if (kc > 3 && /step #|cell|#$/.test(kind)) continue;
    if (!(await el.isVisible().catch(() => false))) { results.push({ region: R.name, ...info, verdict: 'HIDDEN' }); continue; }
    const a = await snap(); await page.evaluate(() => { window.__msgs.length = 0; });
    try {
      if (info.role === 'slider') { const bb = await el.boundingBox(); await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.down(); await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2 - 40, { steps: 4 }); await page.mouse.up(); }
      else if (info.type === 'range') { await el.focus(); for (let k = 0; k < 8; k++) await page.keyboard.press('ArrowRight'); }
      else if (info.tag === 'SELECT') { const opts = await el.locator('option').allTextContents(); if (opts.length > 1) await el.selectOption({ index: 1 }); }
      else if (info.tag === 'INPUT' && info.type !== 'checkbox') { await el.fill('42'); await el.press('Enter'); }
      else { const bb = await el.boundingBox(); await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.down(); await page.waitForTimeout(250); await page.mouse.up(); }
    } catch (e) { results.push({ region: R.name, ...info, verdict: 'ERROR', err: e.message.slice(0, 120) }); continue; }
    await page.waitForTimeout(1300);
    const b = await snap(); const msgs = await page.evaluate(() => [...new Set(window.__msgs)]);
    const changed = diff(a, b); const newLog = b.log.filter((x) => x.n > a.logN).map((x) => x.msg).filter((x) => /human|Human|→|Mode|Interventions|FORM|DRUM|Fill|Gesture|SNAPSHOT|released|Progression|Section|Density|FREEZE|Unfrozen|personality|Personality|preset|mutat|Mutat|Key|chord|Chord/.test(x)).slice(0, 3);
    const uiChanged = (await el.evaluate((e) => e.classList.contains('on')).catch(() => info.on)) !== info.on;
    const verdict = changed.length || newLog.length ? 'WORKS' : msgs.some((x) => x.startsWith('audio:param') || x.startsWith('audio:now') || x.startsWith('audio:ramp') || x.startsWith('audio:stutter')) ? 'SOUND ONLY' : msgs.length ? 'SENT, NO VISIBLE EFFECT' : uiChanged ? 'UI ONLY' : 'DEAD';
    results.push({ region: R.name, ...info, verdict, msgs: msgs.slice(0, 6), changed: changed.slice(0, 6), log: newLog });
    console.log(`  ${verdict.padEnd(24)} ${info.zone} › ${info.sub} › ${info.t}  ${msgs.slice(0, 3).join(' ')}  ${changed.slice(0, 3).join(' ')}`);
    // put toggles back as they were, so one control does not change the context for the next
    const nowOn = await el.evaluate((e) => e.classList.contains('on')).catch(() => info.on);
    if (nowOn !== info.on && info.tag === 'BUTTON' && !/MODE|FORM|MIX BEHAVIOUR|DRUM NOISE|NOISE|COLOUR|LEAD|INTERVENTIONS/.test(info.sub)) { try { await el.click(); await page.waitForTimeout(300); } catch {} }
  }
  // restore defaults that the left panel can change
  await page.evaluate(() => { const m = window.__plasticHell; m.act({ type: 'mode', value: 'autonomous' }); m.act({ type: 'form', value: 'song' }); m.act({ type: 'drumNoise', value: false }); m.act({ type: 'mixMode', value: 'pushed' }); m.act({ type: 'freeze', value: false }); });
  fs.writeFileSync(outFile, JSON.stringify({ results, errors }, null, 1));
}
// PERSISTENCE: set every macro and sound knob to an unusual value, wait ~30 s, see who overwrote what
const persist = await page.evaluate(async () => {
  const m = window.__plasticHell; const st0 = m.s.state; const set = {};
  for (const k of Object.keys(st0.macros)) { const v = st0.macros[k] > 0.5 ? 0.12 : 0.88; set[`macro.${k}`] = v; await m.act({ type: 'macro', key: k, value: v }); }
  for (const k of Object.keys(st0.sound)) { const v = st0.sound[k] > 0.5 ? 0.15 : 0.85; set[`sound.${k}`] = v; m.sound(k, v); }
  return set;
});
const at1 = await page.evaluate(() => ({ macros: window.__plasticHell.s.state.macros, sound: window.__plasticHell.s.state.sound }));
await page.waitForTimeout(30000);
const at30 = await page.evaluate(() => ({ macros: window.__plasticHell.s.state.macros, sound: window.__plasticHell.s.state.sound }));
const persistence = Object.entries(persist).map(([k, v]) => { const [g, n] = k.split('.'); const grp = g === 'macro' ? 'macros' : 'sound'; return { control: k, set: v, after1s: +(at1[grp][n] ?? NaN).toFixed(2), after30s: +(at30[grp][n] ?? NaN).toFixed(2), kept: Math.abs((at30[grp][n] ?? -9) - v) < 0.05 }; });
console.log('PERSISTENCE'); for (const p of persistence) console.log(`  ${p.kept ? 'KEPT       ' : 'OVERWRITTEN'} ${p.control} set ${p.set} → 1s ${p.after1s} → 30s ${p.after30s}`);
fs.writeFileSync(outFile, JSON.stringify({ results, persistence, errors }, null, 1));
const tally = results.reduce((o, r) => { o[r.verdict] = (o[r.verdict] || 0) + 1; return o; }, {});
console.log('TALLY', JSON.stringify(tally), 'errors', errors.length, errors.slice(0, 3));
await browser.close(); process.exit(0);
