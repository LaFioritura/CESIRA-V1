// UI audit: for many screen sizes and every view, measures
//   · overlaps between controls/text (boxes that cover each other, neither inside the other)
//   · visible scrollbars (any box whose content overflows a scrollable area, and page scroll)
//   · knob sizes per area
// Usage: node plastic-hell/tests/ui-audit.mjs [outDir] [--shots]   → prints a summary, writes ui-audit.json
import { createRequire } from 'module';
import { spawn } from 'child_process';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : '/tmp';
const shots = process.argv.includes('--shots');
const root = new URL('../../', import.meta.url).pathname;
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5196', '--strictPort'], { cwd: root, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

const DESK = [[1920, 1080], [1680, 1050], [1536, 864], [1440, 900], [1366, 768], [1280, 720], [1024, 768]];
const MOB = [[360, 740, 'phone-s'], [390, 844, 'phone'], [430, 932, 'phone-l'], [768, 1024, 'tablet'], [844, 390, 'phone-land']];
const TABS = ['DRUM', 'AGENTS', 'ARRANGE', 'MUTATE', 'HARMONY', 'DAW'];
const RACKS = ['DJ · PERFORMER', 'SOUND LAB', 'MY SOUND', 'MIXER', 'TAP · GESTURE', 'PERSONALITY', 'REC · SAVE'];
const MVIEWS = ['GRID', 'BRAIN', 'MACRO', 'LIVE', 'SOUND', 'REC'];

function measure() {
  const W = innerWidth, H = innerHeight;
  const zoneOf = (e) => { const z = e.closest('section.zone, .zone-bare, .d-rack, .d-left, .d-right, .m-main, header, nav'); if (!z) return '?'; const t = z.querySelector(':scope > .zone-title span'); return (z.className.split(' ')[0] + (t ? ':' + t.textContent.trim().slice(0, 18) : '')); };
  const name = (e) => { const t = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 22); return `${e.tagName.toLowerCase()}${e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : ''}${t ? ' "' + t + '"' : ''}`; };
  const visibleRect = (e) => { // the part of e actually visible (clipped by scroll/overflow ancestors and the viewport)
    let r = e.getBoundingClientRect(); let x1 = r.left, y1 = r.top, x2 = r.right, y2 = r.bottom;
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { const q = a.getBoundingClientRect(); x1 = Math.max(x1, q.left); y1 = Math.max(y1, q.top); x2 = Math.min(x2, q.right); y2 = Math.min(y2, q.bottom); } }
    x1 = Math.max(x1, 0); y1 = Math.max(y1, 0); x2 = Math.min(x2, W); y2 = Math.min(y2, H);
    return x2 - x1 > 1 && y2 - y1 > 1 ? { x1, y1, x2, y2 } : null;
  };
  const shown = (e) => { for (let a = e; a; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; } return true; };
  // scrollbars
  const scrolls = [];
  for (const e of document.querySelectorAll('*')) {
    const cs = getComputedStyle(e); const sy = /(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1; const sx = /(auto|scroll)/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 1;
    const always = cs.overflowY === 'scroll' || cs.overflowX === 'scroll';
    if ((sy || sx || always) && e.clientHeight > 0 && shown(e)) { const bl = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth), bt = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth); const bar = Math.max(e.offsetWidth - e.clientWidth - bl, e.offsetHeight - e.clientHeight - bt); scrolls.push({ el: name(e), zone: zoneOf(e), y: sy ? e.scrollHeight - e.clientHeight : 0, x: sx ? e.scrollWidth - e.clientWidth : 0, always, visibleBar: Math.round(bar), page: e === document.documentElement || e === document.body }); }
  }
  const page = { x: document.documentElement.scrollWidth - W, y: document.documentElement.scrollHeight - H };
  // atoms: controls and text-bearing leaves
  const atoms = [];
  for (const e of document.querySelectorAll('button, input, select, textarea, .knob, label.slider, .led, .pad, .lcd, span, b, i, small, strong, em, label, h1, h2, h3, div, p, a')) {
    const ownText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const isCtl = e.matches('button, input, select, textarea, .knob, label.slider, .pad');
    if (!ownText && !isCtl) continue;
    if (e.closest('.knob') && !e.matches('.knob')) continue; // a knob is one atom
    if (e.closest('label.slider') && !e.matches('label.slider')) continue;
    if (!isCtl && e.closest('button')) continue; // text inside a button belongs to the button
    if (!shown(e)) continue;
    const v = visibleRect(e); if (!v) continue;
    atoms.push({ e, v });
  }
  const fixedLayer = (e) => { for (let a = e; a; a = a.parentElement) { const p = getComputedStyle(a).position; if (p === 'fixed' || p === 'sticky') return a; } return null; };
  for (const A of atoms) A.f = fixedLayer(A.e);
  const overlaps = [];
  for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) {
    const A = atoms[i], B = atoms[j]; if (A.e.contains(B.e) || B.e.contains(A.e)) continue;
    if (A.f !== B.f) continue; // content scrolling under a fixed bar is hidden by it, not overlapping (checked separately: hiddenAtEnd)
    const ix = Math.min(A.v.x2, B.v.x2) - Math.max(A.v.x1, B.v.x1), iy = Math.min(A.v.y2, B.v.y2) - Math.max(A.v.y1, B.v.y1);
    if (ix <= 2 || iy <= 2) continue;
    const area = ix * iy, small = Math.min((A.v.x2 - A.v.x1) * (A.v.y2 - A.v.y1), (B.v.x2 - B.v.x1) * (B.v.y2 - B.v.y1));
    if (area < 12 || area / small < 0.08) continue;
    // ignore if one is painted under the other on purpose (absolutely positioned decoration behind content)
    overlaps.push({ a: name(A.e), b: name(B.e), zone: zoneOf(A.e), px: Math.round(area), pct: Math.round(100 * area / small) });
  }
  // knobs
  const knobs = {};
  for (const k of document.querySelectorAll('.knob')) { if (!shown(k) || !visibleRect(k)) continue; const s = k.querySelector('svg'); if (!s) continue; const z = zoneOf(k); const w = Math.round(s.getBoundingClientRect().width); (knobs[z] = knobs[z] || []).push(w); }
  // clipped text (cut off by its own box)
  const clipped = [];
  for (const { e } of atoms) { if (e.matches('input, select, textarea')) continue; if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0) { const cs = getComputedStyle(e); if (cs.overflowX === 'hidden' || cs.overflowX === 'clip') clipped.push({ el: name(e), zone: zoneOf(e), need: e.scrollWidth, have: e.clientWidth }); } }
  // content that stays hidden under a fixed bar even at the end of the scroll
  const hiddenAtEnd = [];
  const se = document.scrollingElement; const maxY = se.scrollHeight - se.clientHeight; const atEnd = se.scrollTop >= maxY - 1;
  const atStart = se.scrollTop <= 1; // a bar at the bottom may hide nothing at the end of the page, a bar at the top nothing at its start (what slides under it while scrolling comes back)
  for (const bar of new Set(atoms.map((a) => a.f).filter(Boolean))) { const q = bar.getBoundingClientRect(); if (!((q.top + q.bottom) / 2 > H / 2 ? atEnd : atStart)) continue; for (const A of atoms) if (!A.f && A.v.y2 > q.top + 2 && A.v.y1 < q.bottom - 2 && A.v.x2 > q.left && A.v.x1 < q.right) hiddenAtEnd.push({ el: name(A.e), zone: zoneOf(A.e), bar: name(bar) }); }
  return { page, scrolls, overlaps, knobs, clipped, hiddenAtEnd, atoms: atoms.length };
}

const results = [];
async function boot(ctxOpts) {
  const ctx = await browser.newContext(ctxOpts); const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://localhost:5196/plastic-hell/'); await page.getByText('POWER ON').click();
  await page.waitForFunction(() => window.__plasticHell && window.__plasticHell.s.state, null, { timeout: 20000 }); await page.waitForTimeout(2500);
  return { ctx, page, errs };
}
const record = async (page, vp, view, end = false) => { if (end) { await page.evaluate(() => window.scrollTo(0, 1e6)); await page.waitForTimeout(150); } const m = await page.evaluate(measure.toString().replace(/^function measure\(\) /, '(() => ') + ')()'); m.vp = vp; m.view = view + (end ? ' @end' : ''); results.push(m); if (end) await page.evaluate(() => window.scrollTo(0, 0)); if (shots) await page.screenshot({ path: `${out}/ui-${vp}-${view.replace(/[^A-Z0-9]+/gi, '_')}.png` }); };

const jobs = []; // each screen size is independent: three at a time
for (const [w, h] of DESK) jobs.push(async () => {
  const { ctx, page, errs } = await boot({ viewport: { width: w, height: h } }); const vp = `${w}x${h}`; await page.locator('.maskbar .btn', { hasText: 'FRENCH' }).click();
  for (const t of TABS) { await page.locator('.tabs:not(.rack-tabs) .tab', { hasText: t }).first().click(); await page.waitForTimeout(250); await record(page, vp, 'tab ' + t); }
  await page.locator('.tabs:not(.rack-tabs) .tab', { hasText: 'DRUM' }).first().click();
  for (const r of RACKS) { await page.getByRole('button', { name: r, exact: true }).click(); await page.waitForTimeout(250); await record(page, vp, 'rack ' + r); }
  await page.getByRole('button', { name: '✎ COMPOSE' }).click(); await page.waitForTimeout(250); await record(page, vp, 'compose empty'); await page.getByRole('button', { name: '✦ FILL THE REST' }).click(); for (const v of ['LEAD SYNTH', 'DRUM MACHINE', 'BASS', 'RIFF SYNTH', 'CHORD SYNTH', 'ACID BOX', 'PAD MACHINE', 'CUTTER', 'MASTER']) { await page.locator('.cp-name', { hasText: v }).click(); await page.waitForTimeout(200); await record(page, vp, 'compose ' + v); } for (const v of ['MIXER']) { await page.getByRole('button', { name: v, exact: true }).click(); await page.waitForTimeout(200); await record(page, vp, 'compose ' + v); }
  if (errs.length) results.push({ vp, view: 'errors', errs }); await ctx.close();
});
for (const [w, h, label] of MOB) jobs.push(async () => {
  const { ctx, page, errs } = await boot({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); const vp = `${label}-${w}x${h}`;
  for (const v of MVIEWS) { await page.locator('.m-nav button', { hasText: v }).click(); await page.waitForTimeout(300); if (v === 'MACRO') { await page.locator('.maskbar .btn', { hasText: 'FRENCH' }).click(); await page.waitForTimeout(200); } await record(page, vp, 'view ' + v); await record(page, vp, 'view ' + v, true);
    if (v === 'GRID') for (const t of TABS.slice(1)) { const b = page.locator('.tabs .tab', { hasText: t }).first(); if (await b.count()) { await b.click(); await page.waitForTimeout(250); await record(page, vp, 'grid ' + t); } } }
  await page.locator('.m-nav button', { hasText: 'GRID' }).click(); await page.evaluate(() => window.scrollTo(0, 0)); await page.getByRole('button', { name: '✎ COMPOSE' }).click(); await page.waitForTimeout(250); await record(page, vp, 'compose empty'); await record(page, vp, 'compose empty', true); await page.getByRole('button', { name: '✦ FILL THE REST' }).click(); for (const v of ['LEAD SYNTH', 'DRUM MACHINE', 'BASS', 'RIFF SYNTH', 'CHORD SYNTH', 'ACID BOX', 'PAD MACHINE', 'CUTTER', 'MASTER']) { await page.locator('.cp-name', { hasText: v }).click(); await page.waitForTimeout(200); await record(page, vp, 'compose ' + v); } for (const v of ['MIXER']) { await page.getByRole('button', { name: v, exact: true }).click(); await page.waitForTimeout(200); await record(page, vp, 'compose ' + v); }
  if (errs.length) results.push({ vp, view: 'errors', errs }); await ctx.close();
});
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await jobs.shift()(); }));
results.sort((a, b) => (a.vp < b.vp ? -1 : a.vp > b.vp ? 1 : 0));
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(`${out}/ui-audit.json`, JSON.stringify(results, null, 1));
// summary
const tot = { overlaps: 0, scroll: 0, pageScroll: 0, clipped: 0 };
for (const r of results) { if (!r.scrolls) continue; tot.overlaps += r.overlaps.length; tot.scroll += r.scrolls.filter((s) => !s.page).length; tot.bars = (tot.bars || 0) + r.scrolls.filter((s) => !s.page && s.visibleBar > 0).length; tot.pageScroll += (r.page.x > 1 || r.page.y > 1) ? 1 : 0; tot.clipped += r.clipped.length; tot.hidden = (tot.hidden || 0) + r.hiddenAtEnd.length; }
console.log(`views measured ${results.length} · overlaps ${tot.overlaps} · scrollable areas ${tot.scroll} · VISIBLE scrollbars ${tot.bars} · page scroll ${tot.pageScroll} · clipped text ${tot.clipped} · hidden under a bar at scroll end ${tot.hidden}`);
const deskPage = results.filter((r) => r.page && /^\d/.test(r.vp) && (r.page.x > 1 || r.page.y > 1)).length;
const mobX = results.filter((r) => r.page && !/^\d/.test(r.vp) && r.page.x > 1).length;
const errs = results.filter((r) => r.view === 'errors').length;
const fail = tot.overlaps + (tot.bars || 0) + (tot.hidden || 0) + deskPage + mobX + errs;
console.log(fail ? `FAIL ui audit: overlaps ${tot.overlaps}, visible scrollbars ${tot.bars || 0}, hidden ${tot.hidden || 0}, desktop page scroll ${deskPage}, phone sideways scroll ${mobX}, page errors ${errs}` : 'PASS ui audit: no overlaps, no visible scrollbars, no page scroll on desktop, no sideways scroll on phones');
await browser.close(); server.kill(); process.exit(fail ? 1 : 0);
