// REFERENCE TRACK — 32 hand-written bars (original French-electro-style writing) rendered by the SAME engine.
// Purpose: separate "the sounds are bad" from "the brain composes badly".
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
import { degreeToMidi } from '../src/brain/theory.js';
const out = process.argv[2] || '/tmp';
const KEY = { root: 6, mode: 'aeolian' }; // F# minor
const BPM = 123;
const PROG = [0, 0, 5, 5, 2, 2, 6, 6]; // i – VI – III – VII, two bars each
const K = 0, SN = 1, HT = 2, BS = 3, RF = 5, ST = 6, AT = 8, FX = 9;
const n = (ag, s, note, v = 0.9, l = 1, extra = {}) => ({ ag, s, n: note, v, l, ...extra });
const deg = (chord, d, oct) => degreeToMidi(KEY, chord + d, oct);

function bar(i, part) {
  const c = PROG[i % 8]; const notes = []; const auto = [];
  const kick = part !== 'break';
  if (kick) for (const s of [0, 4, 8, 12]) notes.push(n(K, s, 36, 1));
  if (['groove', 'drop', 'drop2'].includes(part)) for (const s of [4, 12]) notes.push(n(SN, s, 39, 0.95), n(SN, s, 38, 0.7));
  if (part !== 'break') {
    for (let s = 0; s < 16; s++) if (s % 4 !== 2) notes.push(n(HT, s, 42, s % 2 ? 0.45 : 0.7)); // 16ths, offbeat gap for the open hat
    for (const s of [2, 6, 10, 14]) notes.push(n(HT, s, 46, 0.8));
  }
  if ((part === 'drop' || part === 'drop2' || part === 'groove') && i % 8 === 0) notes.push(n(HT, 0, 49, 0.95, 16));
  // bass: octave eighths on the chord root, ducked by the kick
  if (['groove', 'drop', 'drop2'].includes(part)) for (let s = 0; s < 16; s += 2) notes.push(n(BS, s + 1 - 1 + (s % 4 === 0 ? 0 : 0), deg(c, 0, 1) + ((s / 2) % 2 ? 12 : 0), s % 4 === 0 ? 0.95 : 0.8, 1.6));
  // the hook: same rhythm every bar, pitches follow the chord (root, root, b7 below, octave, fifth, root)
  if (part === 'drop' || part === 'drop2') {
    const hook = [[0, 0, 0, 2], [3, 0, 0, 1], [6, -1, 1, 2], [8, 0, 1, 1], [10, 4, 0, 1], [11, 0, 1, 1], [14, 0, 0, 2]];
    const ans = [[0, 0, 0, 2], [3, 0, 0, 1], [6, -1, 1, 2], [8, 0, 1, 1], [10, 2, 1, 1], [11, 4, 0, 1], [14, 6, 0, 2]];
    for (const [s, d, o, l] of (i % 2 ? ans : hook)) notes.push(n(RF, s, deg(c, d, 3 + o), s % 4 === 0 ? 0.95 : 0.85, l, { a: s === 0 ? 1 : 0 }));
  }
  // disco stabs on the offbeats in the second drop and in the breakdown
  if (part === 'drop2' || part === 'break') for (const s of part === 'break' ? [0] : [2, 6, 10, 14]) for (const t of [0, 2, 4, 6]) notes.push(n(part === 'break' ? AT : ST, s, deg(c, t, part === 'break' ? 3 : 4), 0.7, part === 'break' ? 32 : 1));
  if (part === 'break' && i % 2) for (const s of [0, 3, 6, 10]) notes.push(n(RF, s, deg(c, s === 6 ? 4 : 0, 4), 0.6, 2)); // hook ghost in the break
  if (part === 'build' || (part === 'break' && i % 8 === 7)) for (let s = 0; s < 16; s += (i % 4 === 3 ? 1 : 2)) notes.push(n(SN, s, 38, 0.4 + s / 30));
  if (i === 0) auto.push({ s: 0, key: 'auto.filter', to: -0.6, dur: 0 }, { s: 0, key: 'auto.filter', to: 0, dur: 16 * 8 });
  if (part === 'break' && i % 8 === 0) { auto.push({ s: 0, key: 'auto.filter', to: -0.25, dur: 32 }, { s: 0, key: 'auto.reverb', to: 0.5, dur: 16 }); notes.push(n(FX, 0, 71, 0.8, 32)); }
  if (part === 'break' && i % 8 === 4) notes.push(n(FX, 0, 70, 0.85, 64));
  if ((part === 'drop' || part === 'drop2') && i % 8 === 0) { auto.push({ s: 0, key: 'auto.filter', to: 0, dur: 0 }, { s: 0, key: 'auto.reverb', to: 0.1, dur: 0 }); notes.push(n(FX, 0, 72, 1, 32)); }
  return { bar: i, bpm: BPM, swing: 0.04, notes, auto, section: { type: part.toUpperCase(), barInSection: i % 8, len: 8 }, chord: '', log: [] };
}
const parts = ['intro', 'groove', 'drop', 'break', 'drop2'];
const plans = []; for (let i = 0; i < 40; i++) plans.push(bar(i, parts[Math.floor(i / 8)]));
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5193', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch(); const page = await browser.newPage({ acceptDownloads: true });
page.on('pageerror', (e) => console.error('PAGEERR', e.message));
await page.goto('http://localhost:5193/plastic-hell/tests/offline.html'); await page.waitForFunction(() => window.renderPlans);
const dl = page.waitForEvent('download');
const r = await page.evaluate((p) => window.renderPlans({ plans: p, name: 'reference' }), plans);
await (await dl).saveAs(`${out}/reference.wav`);
console.log('reference rendered', r.seconds.toFixed(1), 's →', `${out}/reference.wav`);
await browser.close(); server.kill(); process.exit(0);
