// THE WRITER — phrases, not loops (MELODY: WRITTEN).
// The old generators write one bar and move it in parallel under every chord. The writer writes whole phrases of 4 or 8 bars:
//   an idea, its repeat, its answer and an ending that closes (or asks) · the rests are part of the phrase
//   the notes stay where they are when the chord changes, and only the important ones lean on the new chord
//   for a tune it writes many versions and keeps the one that follows the rules of a singable line (judge())
//   chords move by the shortest way (voice leading) · the bass walks to the next chord · the second voice answers in the holes
// Pure functions of (seed, genre, part, key, chords): no random stream, so the same song always has the same tune.
import { Rng, clamp } from './rng.js';
import { hash01 } from './colour.js';
import { degreeToMidi, chordPcs, chordAtBar, MODES } from './theory.js';

const parse = (t) => t.trim().split(/\s+/).map((x) => { const [s, l] = x.split(':'); return [+s, +(l || 1)]; });
const P = (...a) => a.map(parse);
// rhythms: step:length. idea = the cell of the tune, end = how a phrase lands, hit = short chords, grid = one-bar machine lines
const RHYTHM = {
  house: { idea: P('0:3 3:3 6:4', '2:2 4:2 7:3 10:4', '0:2 3:2 6:2 10:3', '4:2 6:2 8:2 11:4'), end: P('0:3 3:3 6:8', '2:2 4:10', '0:2 2:2 4:2 6:6'), hit: P('2 5 10 13', '3 6 11 14', '0 3 6 10', '2 6 9 14'), grid: P('0 3 6 8 11 14', '2 3 6 10 11 14') },
  techno: { idea: P('0:2 6:2 12:2', '3:2 6:2 11:3'), end: P('0:2 6:6', '3:8'), hit: P('3 6', '2 9', '6 14', '3 8 11'), grid: P('0 3 6 9 12 15', '2 5 8 11 14', '0 2 6 8 11 14', '3 4 7 10 11 14', '0 5 6 10 11') },
  disco: { idea: P('0:2 2:2 4:4 10:2 12:4', '0:3 3:1 4:4 8:3 11:1 12:4', '2:2 4:2 6:4 12:4', '0:4 4:2 6:2 8:6'), end: P('0:2 2:2 4:10', '0:4 4:4 8:8', '0:3 3:3 6:8'), hit: P('2 6 10 14', '2 3 6 10 11 14', '0 3 6 10 12', '4 6 12 14'), grid: P('0 2 3 6 8 10 11 14') },
  garage: { idea: P('0:1 3:2 6:3', '3:2 6:1 7:3 13:2', '2:1 3:3 10:2 12:3', '0:2 5:2 7:4'), end: P('0:1 3:6', '3:2 5:7', '2:2 6:8'), hit: P('0 3 7', '3 10 13', '2 7 10', '6 7 13'), grid: P('0 3 7 10 13', '2 3 7 10 14') },
  breaks: { idea: P('0:3 3:3 6:6', '0:6 6:2 8:4', '2:4 6:4 12:4', '0:2 3:2 6:2 8:6'), end: P('0:10', '0:4 4:10', '0:3 3:3 6:9'), hit: P('0 6 11', '3 6 10', '0 7 14'), grid: P('0 3 6 8 10 13', '0 2 3 7 10 11 14') },
  acid: { idea: P('0:2 3:2 6:2 10:2', '2:2 6:2 9:3'), end: P('0:2 6:6'), hit: P('3 6', '6 14', '2 10'), grid: P('0 2 3 5 6 8 10 11 13 14', '0 1 3 4 6 7 10 12 13 15', '0 2 3 6 7 8 10 11 14 15', '0 3 4 6 9 10 12 14 15') },
  electro: { idea: P('0:2 3:3 6:2 8:2 11:3', '0:3 3:3 6:2 10:2 12:4', '0:2 2:2 4:4 10:2 12:3'), end: P('0:2 3:3 6:9', '0:2 2:2 4:2 6:8', '0:4 4:10'), hit: P('0 3 6 10', '0 2 3 6 8', '0 3 4 8 11 12', '0 6 7 10', '2 3 6 10 11'), grid: P('0 2 3 6 8 10 11 14', '0 3 6 8 11 14', '0 2 4 6 8 10 12 14') },
  downtempo: { idea: P('0:6 6:4 12:4', '4:4 8:6', '0:4 6:8', '2:4 6:2 8:7'), end: P('0:14', '0:4 4:11', '2:12'), hit: P('4 14', '0 6', '6 12', '4 10'), grid: P('0 3 6 10 12', '2 6 8 11') },
};
// the shape of four bars: A idea · B the idea moved · E ending · - rest
const FORMS = { VERSE: ['A-AE', 'AE--', 'A-E-', 'AAE-', 'AE-E'], CHORUS: ['ABAE', 'AAAE', 'AEAE', 'AABE'], BRIDGE: ['B-E-', 'BE--', 'A--E', 'BBE-'] };
// the bass: step, tone (R root O octave F fifth T third S the note under the root N the step into the next chord), length after /
const BASS = {
  house: { a: ['2R/2 6R/2 10R/2 14R/2', '2R/2 5R 6O/2 10R/2 14F', '2R/2 6R 9R 10O/2 14R/2'], f: ['2R/2 6R/2 10F/2 13S 14N/2', '2R/2 6O/2 10R 12F 14N/2'] },
  techno: { a: ['2R 3R 6R 7R 10R 11R 14R 15R', '1R 2R 3R 5R 6R 7R 9R 10R 11R 13R 14R 15R', '2R/2 6R 7O 10R/2 14R', '3R 6R 7R 11R 14R 15R'], f: ['2R 3R 6R 7R 10R 11O 14S 15R', '1R 2R 3R 5R 6R 7R 9R 10R 11R 13S 14R 15O'] },
  disco: { a: ['0R/2 2O 4R/2 6O 8R/2 10O 12R/2 14O', '0R/2 2O 3O 4R/2 6O 8R/2 10O 11O 12R/2 14O', '0R/2 3R 4O 6R/2 8R/2 11R 12O 14F'], f: ['0R/2 2O 4R/2 6O 8F/2 10S/2 12F/2 14N/2', '0R/2 2O 4T/2 6O 8F/2 10O 12S/2 14N/2'] },
  garage: { a: ['0R/3 3O 7R/2 10S/3', '0R/2 6R 7O/2 11R/3', '3R/2 6R/2 10O 13S/2'], f: ['0R/3 6T 7F/2 10N/3', '3R/2 6O 7R/2 12S/2 14N/2'] },
  breaks: { a: ['0R/5 10R/4', '0R/3 6O 10R/3 14S', '0R/2 3R/2 10F/4'], f: ['0R/4 8T/2 10F/2 12S/2 14N/2', '0R/6 10O/2 13S 14N/2'] },
  acid: { a: ['2R 3O 6R/2 10R 11S 14R', '2R/2 6R 7R 10O 14R/2'], f: ['2R 3O 6R/2 10S 11R 14N'] },
  electro: { a: ['0R/2 3r 4O 6R/2 8r 10R 11O 14S', '0R 2r 3R 6O 7r 8R/2 11R 12O 14r', '0R/3 6R 7O 10R/2 13r 14O', '0R 1r 3O 4R 6R 7r 10O 11R 14S/2'], f: ['0R/2 3r 4O 6R/2 8F/2 10T/2 12S/2 14N/2', '0R 2r 3R 6O 8R 9O 10T 11F 12O 14N/2', '0R/3 6O 8F 9r 10F 12T/2 14N/2'] },
  downtempo: { a: ['0R/7 10F/4', '0R/6 7O/2 10R/5', '0R/9 11S/4'], f: ['0R/5 8S/3 12N/3', '0R/6 8F/3 12N/3'] },
};
// harmony by genre: verse (still) · chorus (moves) · bridge (starts away from home). Degrees from the tonic, 0 = i
const HARMONY = {
  house: { modes: ['dorian', 'aeolian'], seventh: true, VERSE: [[0, 3], [0, 6], [0, 0, 3, 3]], CHORUS: [[0, 3, 6, 5], [5, 6, 0, 0], [0, 6, 5, 6], [0, 2, 3, 6]], BRIDGE: [[3, 5, 6, 6], [5, 3]], per: [1, 2] },
  techno: { modes: ['phrygian', 'aeolian'], seventh: false, VERSE: [[0]], CHORUS: [[0], [0, 0, 0, 1], [0, 0, 5, 6]], BRIDGE: [[5], [3, 0]], per: [2, 4] },
  disco: { modes: ['dorian', 'aeolian', 'mixolydian'], seventh: true, VERSE: [[0, 3], [0, 0, 3, 6]], CHORUS: [[3, 6, 2, 5], [5, 6, 0, 2], [0, 3, 6, 2], [0, 4, 5, 3]], BRIDGE: [[3, 4], [5, 4, 3, 4]], per: [1, 2] },
  garage: { modes: ['aeolian', 'dorian'], seventh: true, VERSE: [[0, 5], [0, 3]], CHORUS: [[5, 4, 0, 0], [5, 6, 0, 2], [3, 4, 0, 0]], BRIDGE: [[5, 3], [3, 5]], per: [1, 2] },
  breaks: { modes: ['aeolian', 'dorian'], seventh: false, VERSE: [[0], [0, 5]], CHORUS: [[0, 5, 2, 6], [0, 0, 5, 6], [5, 6, 0, 0]], BRIDGE: [[3, 5], [5]], per: [2, 2] },
  acid: { modes: ['phrygian', 'aeolian', 'dorian'], seventh: false, VERSE: [[0]], CHORUS: [[0], [0, 0, 2, 6], [0, 6]], BRIDGE: [[3], [0, 1]], per: [2, 4] },
  electro: { modes: ['harmonic', 'aeolian', 'harmonic'], seventh: false, VERSE: [[0], [0, 0, 5, 4], [0, 5]], CHORUS: [[0, 6, 5, 4], [0, 3, 4, 0], [5, 3, 0, 4], [0, 5, 3, 4]], BRIDGE: [[5, 4], [3, 0, 5, 4], [3, 4]], per: [1, 1, 2] },
  downtempo: { modes: ['dorian', 'aeolian', 'mixolydian'], seventh: true, VERSE: [[0, 5], [0, 3], [0, 2]], CHORUS: [[5, 2, 0, 6], [0, 5, 2, 6], [3, 0, 5, 6]], BRIDGE: [[3, 5], [5, 4]], per: [2, 2] },
};
export const RANGES = { riff: [55, 76], lead: [62, 81], acid: [41, 60], bass: [28, 52], stab: [60, 79], atmos: [48, 67] };
const MACHINE = new Set(['techno', 'acid']);
const rngOf = (key) => new Rng(Math.floor(hash01(key) * 4294967295) + 1);
const mod12 = (n) => ((n % 12) + 12) % 12;

// ---------------------------------------------------------------- harmony
export function writeHarmony(seedKey, genre, tonic, harmony = 0.45) {
  const H = HARMONY[genre] || HARMONY.house; const r = rngOf(`${seedKey}:harmony`); const key = { root: tonic, mode: r.pick(H.modes) };
  const one = (part) => { let list = H[part].filter((x) => !(x.includes(1) && !['phrygian', 'phrygdom'].includes(key.mode))); if (harmony < 0.2) list = [[0]]; else if (harmony > 0.75) { const most = Math.max(...list.map((x) => new Set(x).size)); list = list.filter((x) => new Set(x).size === most); } const M = MODES[key.mode]; const dim = (d) => mod12(M[(d + 4) % 7] - M[d]) === 6; const degs = r.pick(list).map((d) => (dim(d) ? (d + 5) % 7 : d)); /* a diminished chord becomes the chord a third below, which contains it */ const barsPer = degs.length === 1 ? 4 : degs.length === 2 ? 2 : r.pick(H.per) > 1 && degs.length === 4 ? 2 : 1; return { id: `w:${degs.map((d) => d + 1).join('-')}`, chords: degs.map((deg) => ({ deg, seventh: H.seventh })), barsPer }; };
  return { key, progs: { CHORUS: one('CHORUS'), VERSE: one('VERSE'), BRIDGE: one('BRIDGE') } };
}
export function phraseChords(prog) { const cycle = prog.chords.length * prog.barsPer; const L = cycle > 4 ? 8 : 4; return Array.from({ length: L }, (_, i) => chordAtBar(prog, i)); }

// chords by the shortest way: every voice goes to the nearest free note of the next chord
export function voicing(key, chord, prev, lo, hi, size = 3) {
  let pcs = chord.pcs || chordPcs(key, chord); if (pcs.length > 3 && size <= 3) pcs = pcs.slice(1); /* the bass has the root: three voices say third, fifth and seventh */
  const all = []; for (let m = lo; m <= hi; m++) if (pcs.includes(mod12(m))) all.push(m);
  let best = null, cost = 1e9; const mid = (lo + hi) / 2;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) for (let k = j + 1; k < all.length; k++) {
    const v = [all[i], all[j], all[k]]; if (new Set(v.map(mod12)).size < 3 || v[2] - v[0] > 14 || v[1] - v[0] < 3 && v[0] < 55) continue;
    let c = v.reduce((t, x, q) => t + (prev ? Math.abs(x - prev[q]) : Math.abs(x - mid)), 0) + Math.abs((v[0] + v[2]) / 2 - mid) * 0.15 + (v[1] - v[0] < 2 || v[2] - v[1] < 2 ? 3 : 0); if (c < cost) { cost = c; best = v; }
  }
  return best || pcs.slice(0, 3).map((p) => { let m = p; while (m < lo) m += 12; return m; }).sort((a, b) => a - b);
}
export function voicings(key, chords, lo, hi) { let prev = null; return chords.map((c) => (prev = voicing(key, c, prev, lo, hi))); }

// ---------------------------------------------------------------- tunes
const nearest = (list, m) => list.reduce((b, x) => (Math.abs(x - m) < Math.abs(b - m) ? x : b), list[0]);
function toolbox(key, lo, hi) { const pcs = (MODES[key.mode] || MODES.aeolian).map((s) => mod12(s + key.root)); const scale = []; for (let m = lo; m <= hi; m++) if (pcs.includes(mod12(m))) scale.push(m); const tones = (c) => { const p = chordPcs(key, { ...c, seventh: false }); return scale.filter((m) => p.includes(mod12(m))); }; return { scale, tones }; }
const strong = (s, l, i) => i === 0 || s % 8 === 0 || l >= 3;

function tryTune(r, { genre, part, key, chords, lo, hi }) {
  const R = RHYTHM[genre]; const { scale, tones } = toolbox(key, lo, hi); const L = chords.length; const half = r.pick(FORMS[part] || FORMS.VERSE); const form = L === 8 ? half + (r.chance(0.6) ? half : r.pick(FORMS[part] || FORMS.VERSE)) : half;
  const cell = r.pick(R.idea), end = r.pick(R.end); const up = r.chance(0.5) ? 1 : -1; const turn = r.int(1, Math.max(1, cell.length - 1));
  const mid = Math.round(scale.length * (part === 'CHORUS' ? 0.58 : 0.42)); let k = scale.indexOf(nearest(tones(chords[0]), scale[clamp(mid + r.int(-2, 2), 0, scale.length - 1)])); const idea = [k];
  for (let i = 1; i < cell.length; i++) { const dir = (i < turn ? up : -up) * (r.chance(0.8) ? 1 : -1); k = clamp(k + dir * r.weighted([[0, 0.7], [1, 2.6], [2, 1.2], [3, 0.5], [4, 0.35]]), 0, scale.length - 1); idea.push(k); }
  const shift = r.pick([-2, -1, 1, 2]); const bars = []; let last = idea[idea.length - 1];
  for (let b = 0; b < L; b++) {
    const t = form[b], c = chords[b], T = tones(c); const out = []; const closing = b === L - 1 || (L === 8 ? b === 7 : b === 3) || form.slice(b + 1).split('').every((x) => x === '-');
    if (t === 'A' || t === 'B') cell.forEach(([s, l], i) => { let m = scale[clamp(idea[i] + (t === 'B' ? shift : 0), 0, scale.length - 1)]; if (strong(s, l, i)) m = nearest(T, m); out.push({ s, l, n: m }); });
    if (t === 'E') { const goal = closing ? nearest(T.filter((m) => mod12(m) === mod12(degreeToMidi(key, c.deg, 4))).concat(T.length ? [] : scale), scale[last]) : nearest(T.filter((m) => mod12(m) !== mod12(degreeToMidi(key, c.deg, 4))), scale[last]); const g = scale.indexOf(goal); const n = end.length;
      end.forEach(([s, l], i) => { const left = n - 1 - i; let from = b && form[b - 1] !== '-' ? last : g + up * 2; if (Math.abs(from - g) < n - 1) from = g + (from < g ? -1 : from > g ? 1 : up) * (n - 1); /* an ending goes somewhere: it walks to its last note */ let q = left === 0 ? g : Math.round(g + (from - g) * (left / n)); if (left === 1 && q === g) q = clamp(g + (r.chance(0.7) ? 1 : -1), 0, scale.length - 1); let m = scale[clamp(q, 0, scale.length - 1)]; if (left && strong(s, l, i)) m = nearest(T, m); out.push({ s, l, n: m }); }); }
    if (out.length) last = scale.indexOf(out[out.length - 1].n); bars.push(out);
  }
  return { bars, form };
}
// what makes a line singable, as numbers: higher is better
export function judge(bars, key, chords) {
  const seq = bars.flatMap((b, i) => b.map((n) => ({ ...n, bar: i }))); if (seq.length < 4) return -9; let steps = 0, rep = 0, wild = 0, jumps = 0, open = 0; const iv = [];
  for (let i = 1; i < seq.length; i++) { const d = seq[i].n - seq[i - 1].n; iv.push(d); const a = Math.abs(d); if (!a) rep++; else if (a <= 2) steps++; if (a > 7) wild++; if (a === 6) wild++; if (a > 4) { jumps++; const nx = seq[i + 1]; if (nx && Math.sign(nx.n - seq[i].n) === Math.sign(d) && nx.bar === seq[i].bar) open++; } }
  for (const b of bars) if (b.length > 2 && new Set(b.map((x) => x.n)).size < 2) wild++; /* a bar on one note is not a tune */
  const flat = bars.filter((b) => b.length > 2 && Math.max(...b.map((x) => x.n)) - Math.min(...b.map((x) => x.n)) < 4).length / bars.length; /* bars that wobble around one note */ const shapes = new Set(bars.filter((b) => b.length).map((b) => b.map((x, i) => `${x.s}${i ? Math.sign(x.n - b[i - 1].n) : ''}`).join())).size;
  const N = iv.length; const hi = Math.max(...seq.map((x) => x.n)), lo = Math.min(...seq.map((x) => x.n)); const peaks = new Set(seq.filter((x) => x.n === hi).map((x) => x.bar)).size; const range = hi - lo; const pcs = new Set(seq.map((x) => mod12(x.n))).size;
  const S = seq.filter((x, i) => strong(x.s, x.l, x.s === bars[x.bar][0].s ? 0 : 1)); const on = S.filter((x) => chordPcs(key, chords[x.bar]).includes(mod12(x.n))).length / Math.max(1, S.length); const end = seq[seq.length - 1];
  return 3 * on - 2.5 * Math.abs(steps / N - 0.58) - 2 * Math.max(0, rep / N - 0.25) - 1.2 * wild - 0.8 * open - 0.25 * Math.max(0, jumps - 3) - 0.18 * (range < 7 ? 2 * (7 - range) : range > 14 ? range - 14 : 0) - 2 * flat - 0.4 * Math.max(0, 3 - shapes) - 0.3 * Math.max(0, peaks - 2) - 0.5 * Math.max(0, 4 - pcs) + (mod12(end.n) === mod12(degreeToMidi(key, chords[end.bar].deg, 4)) ? 0.8 : 0);
}
export function tune(o, tries = 120) {
  const r = rngOf(`${o.seedKey}:tune:${o.part}:${o.id}`); const [lo, hi] = RANGES[o.id] || RANGES.riff; let best = null, top = -99;
  for (let i = 0; i < tries; i++) { const t = tryTune(r, { ...o, lo, hi }); const j = judge(t.bars, o.key, o.chords); if (j > top) { top = j; best = t; } }
  return best.bars.map((b) => b.map((n) => ({ s: n.s, n: n.n, l: o.id === 'riff' && !['downtempo', 'breaks'].includes(o.genre) ? Math.min(n.l, 3) * 0.85 : n.l * 0.95, v: n.s % 8 === 0 ? 0.92 : n.l >= 4 ? 0.88 : 0.78 })));
}
// a machine line: few notes, one bar, hypnotic; the fourth bar turns
export function machineLine(o) {
  const r = rngOf(`${o.seedKey}:line:${o.part}:${o.id}`); const acid = o.id === 'acid'; const [lo, hi] = RANGES[o.id] || RANGES.riff; const R = RHYTHM[acid ? 'acid' : o.genre]; const cell = r.pick(R.grid);
  const home = (c) => { let m = degreeToMidi(o.key, c.deg, 3); while (m > lo + 11) m -= 12; while (m < lo) m += 12; return m; }; const rise = r.pick([[0, 2], [0, 6], [0, 2, 6], [0, 7, 6], [0, 4], [0, 7, 2]]); // degrees over the root
  const degs = cell.map(([s], i) => (i === 0 ? 0 : r.chance(acid ? 0.5 : 0.6) ? 0 : r.pick(rise))); if (new Set(degs).size === 1) degs[Math.floor(degs.length / 2)] = rise[1]; const acc = cell.map(([s], i) => i === 0 || r.chance(0.3)), sl = cell.map(() => acid && r.chance(0.25)); const last = degs.slice(); last[last.length - 1] = r.pick([6, 7, 4, 2]); if (last.length > 4 && r.chance(0.5)) last[last.length - 2] = r.pick([2, 4]);
  return o.chords.map((c, b) => { const base = home(c); const D = b % 4 === 3 ? last : degs; const root = degreeToMidi(o.key, c.deg, 3); return cell.map(([s], i) => { let n = base + degreeToMidi(o.key, c.deg + D[i], 3) - root; if (n > hi) n -= 12; return { s, n, l: acid ? (sl[i] ? 1.3 : 0.8) : 0.8, v: acc[i] ? 0.95 : 0.7, a: acc[i] ? 1 : 0, sl: sl[i] ? 1 : 0 }; }); });
}
// chords as a hook: the rhythm is the idea, the voices move by the shortest way, the last bar lifts
export function chordHook(o) {
  const r = rngOf(`${o.seedKey}:hook:${o.part}`); const R = RHYTHM[o.genre]; const a = r.pick(R.hit); let b = r.pick(R.hit); const form = r.pick(o.part === 'CHORUS' ? ['aaab', 'abab', 'aaab'] : ['a-ab', 'a-a-', 'a-b-']); const V = voicings(o.key, o.chords, ...RANGES.stab); if (o.genre === 'electro' && o.part === 'BRIDGE') return V.map((v) => v.map((n) => ({ s: 0, n, l: 15, v: 0.72 }))); /* the organ: whole bars, held */ const long = o.genre === 'downtempo' ? 3 : o.genre === 'techno' ? 1.4 : 0.7;
  return o.chords.map((c, i) => { const t = form[i % 4]; if (t === '-') return []; return (t === 'a' ? a : b).flatMap(([s], k) => V[i].map((n) => ({ s, n, l: long, v: k === 0 ? 0.9 : 0.78 }))); });
}
// broken chords, like a harpsichord through a distortion: one figure, turned by every chord
export function arpLine(o) {
  const r = rngOf(`${o.seedKey}:arp:${o.part}:${o.id}`); const [lo, hi] = RANGES[o.id] || RANGES.riff; const { tones, scale } = toolbox(o.key, lo, hi); const fig = r.pick([[0, 1, 2, 3, 2, 1], [0, 2, 1, 2], [3, 2, 1, 0, 1, 2], [0, 1, 2, 1, 3, 1, 2, 1], [0, 0, 2, 1]]); const cell = r.pick(o.part === 'CHORUS' ? P('0 2 3 4 6 7 8 10 11 12 14', '0 2 4 6 8 10 12 14', '0 1 2 3 6 7 8 9 10 11 14') : P('0 3 6 8 11', '0 2 3 6')); let at = (lo + hi) / 2 - 5;
  return o.chords.map((c, b) => { const T = tones(c); const base = T.indexOf(nearest(T.slice(0, Math.max(1, T.length - 3)), at)); at = T[base]; const line = cell.map(([s], i) => ({ s, n: T[Math.min(T.length - 1, base + fig[i % fig.length])], l: 0.9, v: s % 4 === 0 ? 0.95 : s % 2 ? 0.66 : 0.8, a: s % 8 === 0 ? 1 : 0 })); if (b % 4 === 3) line.slice(-3).forEach((n, i) => { n.n = scale[Math.max(0, scale.indexOf(line[line.length - 4] ? line[line.length - 4].n : n.n) - i - 1)]; }); return line; }); // the fourth bar runs down the scale
}
export function lead(o) { if (o.genre === 'electro' && o.id === 'riff' && hash01(`${o.seedKey}:arp?:${o.part}`) < 0.55) return arpLine(o); return o.id === 'stab' ? chordHook(o) : MACHINE.has(o.genre) && o.id !== 'lead' || o.id === 'acid' ? machineLine(o) : tune(o); }

// the second voice listens: it speaks only where the first one is silent, with the first one's own words. When the first one
// leaves no room at all it does not fight for space: it holds one long chord tone per bar, moving by the shortest way
export function answer(o, first) {
  const r = rngOf(`${o.seedKey}:answer:${o.part}:${o.id}`); const [lo, hi] = RANGES[o.id] || RANGES.riff; const { tones, scale } = toolbox(o.key, lo, hi); const V = o.id === 'stab' ? voicings(o.key, o.chords, lo, hi) : null; const src = (first.find((b) => b.length >= 2) || []).filter((n, i, a) => !i || n.s !== a[i - 1].s).slice(-3); const L = o.chords.length;
  const out = o.chords.map((c, b) => {
    const busy = new Array(16).fill(false); const fill = (n, off) => { for (let s = Math.floor(n.s) - off; s < n.s - off + Math.min(4, Math.max(1, n.l)); s++) if (s >= 0 && s < 16) busy[s] = true; }; /* the tail of a long note can be answered */
    for (const n of first[b]) fill(n, 0); for (const n of first[(b + L - 1) % L]) fill(n, 16);
    let at = -1, len = 0; for (let s = 0; s < 16; s++) { let e = s; while (e < 16 && !busy[e]) e++; if (e - s > len) { len = e - s; at = s; } if (e > s) s = e; } if (len < 4 || (b % 2 === 0 && len < 12)) return [];
    const start = at + (at % 2) + (len >= 10 ? 2 : 0); const room = at + len - start;
    if (V) return [0, 3, 6].filter((x) => x < room && (x < 6 || r.chance(0.5))).flatMap((x) => V[b].map((n) => ({ s: start + x, n, l: 0.7, v: 0.66 })));
    if (!src.length) return []; const T = tones(c); let m = nearest(T, (lo + hi) / 2 + 2); const line = []; let s = start;
    src.forEach((n, i) => { if (s >= at + len) return; if (i) { const d = Math.sign(n.n - src[i - 1].n); const q = scale.indexOf(m); m = scale[clamp(q + d * Math.min(2, Math.abs(n.n - src[i - 1].n)), 0, scale.length - 1)]; } if (i === src.length - 1) m = nearest(T, m); const l = Math.min(i === src.length - 1 ? 4 : 2, at + len - s); line.push({ s, n: m, l: l * 0.9, v: 0.68 }); s += 2 + (i % 2); }); return line;
  });
  if (out.filter((b) => b.length).length >= L / 4) return out;
  if (V) return o.chords.map((c, b) => (b % 2 ? V[b].map((n) => ({ s: 0, n, l: 3, v: 0.6 })) : [])); let m = (lo + hi) / 2;
  return o.chords.map((c) => { const T = tones(c).filter((x) => mod12(x) !== mod12(degreeToMidi(o.key, c.deg, 4))); m = nearest(T.length ? T : tones(c), m); return [{ s: 0, n: m, l: 14, v: 0.6 }]; });
}
// the same tune on another instrument
export function handTo(id, bars) { const [lo, hi] = RANGES[id]; const all = bars.flat().map((n) => n.n); if (!all.length) return bars; const mid = (Math.min(...all) + Math.max(...all)) / 2; const k = 12 * Math.round(((lo + hi) / 2 - mid) / 12); return bars.map((b) => b.map((n) => ({ ...n, n: n.n + k, l: id === 'lead' ? Math.max(n.l, 1.8) : n.l }))); }
// a phrase written over some chords, played over others (a chord or a key forced by the human): same shape, new place
export function degreeOf(key, n) { const M = MODES[key.mode] || MODES.aeolian; const x = n - 12 - key.root; const oct = Math.floor(x / 12), pc = x - 12 * oct; let i = 0; M.forEach((s, q) => { if (Math.abs(s - pc) < Math.abs(M[i] - pc)) i = q; }); return i + 7 * oct; } // degree counted from octave 0
export function retune(notes, k0, d0, k1, d1) { if (k0.root === k1.root && k0.mode === k1.mode && d0 === d1) return notes; const d = ((d1 - d0 + 10) % 7) - 3; return notes.map((n) => { let m = degreeToMidi(k1, degreeOf(k0, n.n) + d, 0); while (m - n.n > 7) m -= 12; while (n.n - m > 7) m += 12; return { ...n, n: m }; }); }
// one written bar as an editable pattern (what the grid shows and what a human edit starts from)
export function toPattern(notes, key, deg, oct, chords = false) {
  const lane = new Array(16).fill(null); for (const n of notes) { const s = Math.floor(n.s + 1e-6); if (s > 15 || lane[s]) continue; lane[s] = { d: chords ? 0 : degreeOf(key, n.n) - 7 * oct - deg, o: 0, c: 0, l: +Math.max(0.5, n.l).toFixed(2), v: n.v, p: 1, a: !!n.a, s: !!n.sl }; }
  return { len: 16, lanes: { n: lane }, follow: 'chord', style: 'written' };
}

// ---------------------------------------------------------------- bass and pad: written against the chord that really sounds (a chord forced by the human is followed)
export function bassBar(o, i, chord, next, singing) {
  const r = rngOf(`${o.seedKey}:bass:${o.part}`); const B = BASS[o.genre]; const a = r.pick(B.a), f = r.pick(B.f), f2 = r.pick(B.f); const cell = i % 4 === 3 ? f : singing && i % 4 === 1 ? f2 : a; return bassCell(cell, o, chord, next);
}
// one bar of bass from its shorthand, against the chord and the one that follows
export function bassCell(cell, o, chord, next) {
  const low = (deg) => { let m = degreeToMidi(o.key, deg, 1); while (m > 40) m -= 12; while (m < 28) m += 12; return m; }; const R = low(chord.deg), root = degreeToMidi(o.key, chord.deg, 1); const rel = (d) => R + degreeToMidi(o.key, chord.deg + d, 1) - root;
  return cell.split(' ').map((t) => { const [, s, w, l] = t.match(/^(\d+)([ROFTSUNr])(?:\/(\d+))?$/); let n = { R, r: R, O: R + 12, F: rel(4), T: rel(2), S: rel(-1), U: rel(1) }[w]; if (w === 'N') { if (!next || next.deg === chord.deg) n = rel(4); else { const g = low(next.deg); const x = [next.deg - 1, next.deg + 1].map(low).map((m) => (Math.abs(m - g) > 6 ? m + Math.sign(g - m) * 12 : m)); n = Math.abs(x[0] - R) < Math.abs(x[1] - R) ? x[0] : x[1]; } } while (n < 28) n += 12; if (w === 'r') return { s: +s, n, l: 0.4, v: 0.45 }; /* ghost note: felt, not heard */ return { s: +s, n, l: +(l || 1) * 0.92, v: +s % 4 === 0 || w === 'R' && +s === 2 ? 0.95 : w === 'O' ? 0.82 : 0.86 }; });
}
