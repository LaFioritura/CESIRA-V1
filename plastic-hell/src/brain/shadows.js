// THE SHADOWS — the dark and irregular songs of the SONGWRITER (MOOD: MIXED or DARK). The eight characters of songwriter.js are not touched.
//   dark        the chords stay at home or sink: bII, iv, v, VI. No relative major, no bright climb. Endings that do not land
//   irregular   the idea lasts 7, 10, 11, 13… steps, so it falls each time on another place of the bar · phrases of 3, 5, 6, 7 bars · parts of 6, 9, 10, 14
//   empty       a phrase is an idea, a long note and then silence. The drums may lose the first beat, the grooves turn every three bars
// Pure functions of (seed, song, part), like the rest of the songwriter.
import { Rng, clamp } from './rng.js';
import { hash01 } from './colour.js';
import { chordPcs, MODES } from './theory.js';
import { voicing, bassCell, RANGES } from './writer.js';

const mod12 = (n) => ((n % 12) + 12) % 12; const r3 = (x) => +x.toFixed(3); const rngOf = (key) => new Rng(Math.floor(hash01(key) * 4294967295) + 1);
const near = (list, m) => list.reduce((b, x) => (Math.abs(x - m) < Math.abs(b - m) ? x : b), list[0]);

// cells = the idea in steps: a number is a note, a minus is a rest. Their sum is never a bar
// shapes = which way it moves · move = how the chords behave in verse and chorus · low = the bass: cells of two or three bars, 'drone' or 'lock' (one instrument with the riff)
export const SHADOWS = {
  iron: { label: 'IRON', dark: true, bpm: [98, 108], modes: ['phrygian', 'phrygdom', 'aeolian'], hook: ['riff'], kit: { VERSE: 'iron', CHORUS: 'iron' }, hold: 0.75, slap: 0.2, bassLed: 0.7, move: { VERSE: 'still', CHORUS: 'grind', BRIDGE: 'fall' },
    cells: [[3, 3, 2, -1, 4, -1], [2, 1, -1, 3, -1, 2, 3], [3, -1, 3, -1, 2, 1, -2], [2, 2, 3, -2, 2, -1, 1]], shapes: ['clutch', 'claw', 'sink'],
    low: ['0R/2 3R/2 6R/2 11S/2|0R/2 5R/2 8U/2 10R/2|2R/2 6R/2 9S/2 12R/3', '0R/3 7R/2 10R/2|1R/2 4R/3 10U/2 13R/2'], loud: 'lock',
    forms: [[['INTRO', 6], ['VERSE', 10], ['CHORUS', 12], ['VERSE', 14], ['CHORUS', 10], ['BRIDGE', 7], ['CHORUS', 14], ['OUTRO', 6]], [['INTRO', 4], ['CHORUS', 6], ['VERSE', 14], ['CHORUS', 12], ['BRIDGE', 6], ['VERSE', 9], ['CHORUS', 14], ['OUTRO', 8]]] },
  crypt: { label: 'CRYPT', dark: true, bpm: [76, 86], modes: ['phrygian', 'aeolian'], hook: ['lead'], kit: { VERSE: 'doom', CHORUS: 'doom' }, hold: 1, slap: 0, bassLed: 0, seventh: true, long: true, pedal: true, move: { VERSE: 'still', CHORUS: 'fall', BRIDGE: 'still' },
    cells: [[5, 5, 3, 6, -2], [4, 3, 4, 7], [3, 4, 6, 2, -4], [6, 2, 3, 5, -3]], shapes: ['sigh', 'sink', 'lament'],
    low: ['drone'], loud: 'drone',
    forms: [[['INTRO', 6], ['VERSE', 10], ['CHORUS', 10], ['VERSE', 6], ['BRIDGE', 7], ['CHORUS', 12], ['OUTRO', 6]], [['INTRO', 8], ['VERSE', 9], ['CHORUS', 10], ['BRIDGE', 6], ['CHORUS', 10], ['OUTRO', 6]]] },
  vertigo: { label: 'VERTIGO', dark: true, bpm: [124, 132], modes: ['phrygian', 'harmonic', 'aeolian'], hook: ['riff', 'lead'], kit: { VERSE: 'vertigo', CHORUS: 'vertigo' }, hold: 0.7, slap: 0, bassLed: 0.5, move: { VERSE: 'still', CHORUS: 'grind', BRIDGE: 'fall' },
    cells: [[2, 2, 2, 1], [2, 1, 2, 2, 2, 2], [3, 2, 2, 3], [2, 2, 3, 2, 2, 2]], shapes: ['clutch', 'spiral', 'lament'],
    low: ['0R 2r 5R 7R 10R 12r 15R|1R 4R 6r 9R 11R 14R|0R 3R 5r 8R 10S 13U', '2R/2 5R 7r 10R/2 13R|2R/2 5R 7r 9S/2 12R 14r'], loud: null,
    forms: [[['INTRO', 10], ['VERSE', 14], ['CHORUS', 14], ['BRIDGE', 9], ['VERSE', 10], ['CHORUS', 14], ['OUTRO', 8]], [['INTRO', 8], ['VERSE', 10], ['PRE', 6], ['CHORUS', 12], ['BRIDGE', 10], ['CHORUS', 14], ['OUTRO', 6]]] },
  limp: { label: 'LIMP', dark: true, bpm: [86, 96], modes: ['aeolian', 'phrygian'], hook: ['stab', 'riff'], kit: { VERSE: 'limp', CHORUS: 'limp' }, hold: 0.6, slap: 0.35, bassLed: 0.75, seventh: true, move: { VERSE: 'still', CHORUS: 'fall', BRIDGE: 'grind' },
    cells: [[2, 3, -4, 3, -1], [1, 2, -2, 4, -4], [3, 1, -3, 2, -2], [4, -3, 2, 2, -4]], shapes: ['sigh', 'claw', 'sink'],
    low: ['0R/4 5R/2 11S/3|2R/5 9R/2 13U/2|0R/3 7R/4', '0R/3 9R/3 14S/2|5R/5 12R/2'], loud: null,
    forms: [[['INTRO', 5], ['VERSE', 11], ['CHORUS', 10], ['VERSE', 7], ['CHORUS', 10], ['BRIDGE', 6], ['CHORUS', 12], ['OUTRO', 6]], [['INTRO', 6], ['VERSE', 10], ['CHORUS', 9], ['BRIDGE', 5], ['VERSE', 10], ['CHORUS', 14], ['OUTRO', 6]]] },
  requiem: { label: 'REQUIEM', dark: true, bpm: [80, 92], modes: ['harmonic', 'aeolian'], hook: ['lead', 'stab'], kit: { VERSE: 'doom', CHORUS: 'iron' }, hold: 0.95, slap: 0, bassLed: 0, long: true, move: { VERSE: 'fall', CHORUS: 'fall', BRIDGE: 'still' },
    cells: [[6, 6, 4, 6], [4, 2, 6, -3, 5], [5, 5, 4, -5], [3, 3, 6, 6, -4]], shapes: ['lament', 'sigh', 'sink'],
    low: ['drone', '0R/7 10R/5|0R/9 12S/3|0R/5 7R/8'], loud: 'drone',
    forms: [[['INTRO', 8], ['CHORUS', 6], ['VERSE', 12], ['CHORUS', 12], ['BRIDGE', 7], ['CHORUS', 14], ['OUTRO', 6]], [['INTRO', 6], ['VERSE', 10], ['CHORUS', 12], ['VERSE', 6], ['CHORUS', 14], ['OUTRO', 6]]] },
  panic: { label: 'PANIC', dark: true, bpm: [114, 123], modes: ['phrygian', 'harmonic', 'phrygdom'], hook: ['stab', 'riff'], kit: { VERSE: 'panic', CHORUS: 'panic' }, hold: 0.5, slap: 0.4, bassLed: 0.6, move: { VERSE: 'grind', CHORUS: 'grind', BRIDGE: 'still' },
    cells: [[1, 2, 1, -1, 2, -3], [2, 1, -1, 2, 1, 2, -2], [1, 1, 2, -2, 3, -2, 2], [2, 2, -1, 2, 2, -4]], shapes: ['siren', 'claw', 'spiral'],
    low: ['0R 3R 6R 9R 12R/2|0R 3R 7R 10U 13R/2', '0R 2r 5R 8R 10r 13R|0R 3R 5r 8U 11R/2'], loud: null,
    forms: [[['INTRO', 6], ['VERSE', 12], ['CHORUS', 10], ['VERSE', 7], ['CHORUS', 14], ['BRIDGE', 6], ['CHORUS', 12], ['OUTRO', 6]], [['INTRO', 4], ['VERSE', 10], ['PRE', 5], ['CHORUS', 14], ['BRIDGE', 9], ['CHORUS', 14], ['OUTRO', 7]]] },
};
export const DARK = Object.keys(SHADOWS);
// MIXED: two songs in the light, one in the dark. Where the dark one falls depends on the seed
const nightAt = (seed) => Math.floor(hash01(`${seed}:night`) * 3); const nights = (seed, n) => Math.floor((n + nightAt(seed)) / 3); // how many dark songs up to this one
export const lightAt = (seed, n) => n - nights(seed, n);
export const isDark = (seed, n, mood) => mood === 'dark' || (mood === 'mixed' && (n + nightAt(seed)) % 3 === 0);
export const darkOf = (seed, n, mood) => DARK[(Math.floor(hash01(`${seed}:shadow`) * DARK.length) + (mood === 'mixed' ? nights(seed, n) - 1 : n - 1) * 5) % DARK.length];

// ---------------------------------------------------------------- harmony. Only degrees that are minor, or that weigh down (bII, VI, the V of the harmonic minor). Nothing diminished, no III
const GLOOM = {
  phrygian: { still: [[0, 0, 0, 0, 0, 0, 1, 1], [0, 0, 0, 1, 1, 0, 0, 0], [0, 0, 0, 0, 6, 6, 1, 0]], fall: [[3, 3, 1, 1, 0, 0, 6, 1], [0, 6, 5, 1, 0, 6, 3, 1], [5, 5, 3, 3, 1, 1, 0, 0]], grind: [[0, 1, 0, 1, 0, 1, 3, 1], [0, 0, 1, 0, 0, 0, 6, 1], [1, 0, 1, 0, 3, 1, 0, 0]] },
  phrygdom: { still: [[0, 0, 0, 0, 0, 0, 1, 1], [0, 0, 0, 0, 3, 3, 1, 1]], fall: [[3, 3, 1, 1, 0, 0, 1, 1], [3, 1, 6, 6, 3, 1, 0, 0]], grind: [[0, 1, 0, 1, 0, 1, 3, 1], [0, 0, 1, 0, 0, 0, 6, 1]] },
  aeolian: { still: [[0, 0, 0, 0, 0, 0, 5, 5], [0, 0, 0, 0, 0, 0, 4, 4], [0, 0, 0, 3, 3, 0, 0, 0]], fall: [[0, 0, 4, 4, 3, 3, 0, 0], [0, 4, 3, 5, 0, 4, 3, 3], [5, 5, 4, 4, 3, 3, 4, 4]], grind: [[0, 0, 0, 5, 0, 0, 0, 4], [0, 5, 0, 4, 0, 5, 3, 3]] },
  harmonic: { still: [[0, 0, 0, 0, 0, 0, 4, 4], [0, 0, 0, 0, 5, 5, 0, 0]], fall: [[0, 0, 3, 3, 5, 5, 4, 4], [0, 5, 3, 4, 0, 5, 4, 4], [3, 3, 0, 0, 5, 5, 4, 4]], grind: [[0, 0, 0, 4, 0, 0, 0, 5], [0, 5, 0, 5, 0, 5, 4, 4]] },
  dorian: { still: [[0, 0, 0, 0, 1, 1, 0, 0], [0, 0, 0, 0, 0, 0, 4, 4]], fall: [[4, 4, 1, 1, 0, 0, 4, 4], [0, 4, 1, 1, 0, 4, 0, 0]], grind: [[0, 1, 0, 1, 0, 1, 4, 4], [0, 0, 1, 0, 0, 0, 4, 1]] },
  mixolydian: { still: [[0, 0, 0, 0, 4, 4, 4, 4], [1, 1, 1, 1, 4, 4, 4, 4]], fall: [[5, 5, 4, 4, 1, 1, 4, 4]], grind: [[1, 4, 1, 4, 1, 4, 5, 5]] },
};
export function darkChords(name, mode, part, key) { const C = SHADOWS[name]; const G = GLOOM[mode] || GLOOM.aeolian; return rngOf(`${key}:chords:${part}`).pick(G[C.move[part] || (part === 'PRE' ? 'grind' : 'fall')]).map((deg) => ({ deg, seventh: !!C.seventh })); }

// ---------------------------------------------------------------- the idea
const SHAPE = { clutch: [0, 1, 0, -1, 0, -2], claw: [0, 0, 1, 0, -2, 0], sink: [2, 1, 0, -1, -2, -3], sigh: [1, 0, -2, -1, 0, -3], lament: [4, 3, 2, 1, 0, -1], spiral: [0, 2, 1, 3, -1, 2], siren: [0, 1, 0, 1, 3, 1] };
function idea(name, seedKey) {
  const C = SHADOWS[name]; const r = rngOf(`${seedKey}:shadow`); const cell = r.pick(C.cells); const n = cell.filter((x) => x > 0).length; const kind = r.pick(C.shapes); const steps = SHAPE[kind].slice(0, n); while (steps.length < n) steps.push(steps[steps.length % 3]);
  if (r.chance(0.6)) { const i = r.int(1, n - 1); steps[i] += r.pick([-1, 1, -2]); } if (new Set(steps).size < 3) steps[n - 1] = Math.min(...steps) - 1;
  const notes = []; let s = 0, i = 0; for (const l of cell) { if (l > 0) notes.push({ s, l, k: steps[i++] }); s += Math.abs(l); } return { C, notes, P: s, from: r.pick([0, 0, 2, 4]), tooth: r.int(1, n - 1), sags: r.pick([[0, -1, 0, -2], [0, 0, -1, -3], [0, 1, -1, -2]]), end: r.pick(['fifth', 'third', 'edge']) };
}
export const ideaLength = (name, seedKey) => idea(name, seedKey).P;
// uneven phrases, in bars
const PHRASES = { 4: [[3, 1], [4]], 5: [[3, 2], [2, 3]], 6: [[4, 2], [3, 3]], 7: [[4, 3], [3, 4]], 8: [[5, 3], [3, 5], [3, 3, 2]], 9: [[5, 4], [3, 3, 3]], 10: [[6, 4], [3, 4, 3], [5, 5]], 11: [[5, 3, 3], [4, 7]], 12: [[5, 4, 3], [7, 5], [3, 4, 5]], 13: [[5, 3, 5], [6, 7]], 14: [[5, 4, 5], [3, 5, 6], [7, 7]], 15: [[5, 5, 5], [7, 3, 5]], 16: [[5, 3, 5, 3], [6, 4, 6], [7, 5, 4], [3, 5, 3, 5]] };
const phrases = (L, r) => (PHRASES[L] ? r.pick(PHRASES[L]) : [L]);

const CENTRE = { riff: 57, stab: 61, lead: 64, acid: 48 }, WIDE = { riff: [48, 70], stab: [54, 74], lead: [55, 77], acid: [38, 60] }; // lower than in the light
function room(key, [lo, hi]) { const M = MODES[key.mode] || MODES.aeolian; const scale = []; for (let m = lo; m <= hi; m++) if (M.includes(mod12(m - key.root))) scale.push(m); return { scale, tones: (c) => { const p = chordPcs(key, { deg: c.deg }); const t = scale.filter((m) => p.includes(mod12(m))); return t.length ? t : scale; } }; }
const chordAt = (o, t) => o.chords[Math.min(o.L - 1, Math.floor(t / 16)) % o.chords.length];
// from one line of steps to bars. A note may ring over the bar line: that is where the irregularity lives
function toBars(list, L) { const out = Array.from({ length: L }, () => []); const seq = list.filter((n) => n.t >= 0 && n.t < L * 16).sort((a, b) => a.t - b.t); seq.forEach((n) => { const nx = seq.find((x) => x.t > n.t); const l = Math.min(n.l, nx ? nx.t - n.t : 99, L * 16 - n.t); out[Math.floor(n.t / 16)].push({ s: n.t % 16, n: n.n, l: r3(Math.max(0.5, l)), v: r3(clamp(n.v, 0.1, 1)) }); }); return out; }

function tune(o0) {
  const T = idea(o0.name, o0.seedKey); const { C } = T; const o = { ...o0, range: WIDE[o0.id] || WIDE.riff, centre: CENTRE[o0.id] || 58 }; const { scale, tones } = room(o.key, o.range); const end = o.L * 16; const out = []; const r = rngOf(`${o.seedKey}:phrases:${o.part}`);
  const root = near(scale.filter((m) => mod12(m) === mod12(o.key.root)), o.centre - 2); const lows = Math.min(...T.notes.map((n) => n.k)) + Math.min(...T.sags); const home = clamp(scale.indexOf(root) + T.from, -lows, scale.length - 6); const at = (k) => scale[clamp(home + k, 0, scale.length - 1)];
  const say = (t0, shift, o2 = {}) => T.notes.forEach((n, i) => { if (o2.head && i >= o2.head || o2.skip === i) return; let m = at(n.k + shift); if (i === 0) m = near(tones(chordAt(o, t0 + n.s)), m); /* only the first note leans on the chord: the others may rub against it */ out.push({ t: t0 + n.s, n: m, l: n.l * C.hold, v: (i === 0 ? 0.92 : n.l >= 4 ? 0.86 : 0.76) * (o2.soft || 1) }); });
  const rest = (t, len, k, v, closing) => { const c = chordAt(o, t); const ts = tones(c); const want = mod12(o.key.root); const open = ts.filter((m) => mod12(m) !== want); const goal = closing && o.last ? ts : T.end === 'edge' && c.deg === 0 && C.modes.includes('phrygian') ? [at(1)] : open.length ? open : ts; out.push({ t, n: near(goal, at(k)), l: len, v }); }; // where a phrase stops: almost never on the home note
  if (o.part === 'BRIDGE') { const gaps = r.pick([[10, 14, 8], [12, 7, 21], [9, 13, 18]]); let t = 0, i = 0; while (t < end - 8) { const g = gaps[i % 3]; if (i % 3 !== 2) { const n = T.notes[i % T.notes.length]; out.push({ t, n: near(tones(chordAt(o, t)), at(n.k - 1)), l: g, v: 0.66 }); } t += g; i++; } return toBars(out, o.L); } // the notes of the idea, one at a time
  if (o.part === 'PRE') { let t = 0, gap = Math.max(12, T.P), k = 0; const h = Math.min(3, T.notes.length); while (t < end - 12) { say(t, Math.floor(k / 3), { head: gap < 6 ? 1 : h, soft: 0.75 + (0.2 * t) / end }); t += gap; gap = Math.max(3, gap - 1); k++; } return toBars(out, o.L); } // the idea comes back sooner and sooner
  let t0 = 0; const list = phrases(o.L, r);
  list.forEach((n, k) => {
    const span = n * 16; const sag = T.sags[(k + (k ? o.occ || 0 : 0)) % 4]; const much = { CHORUS: C.long ? 0.9 : 0.84, VERSE: k % 2 ? 0.45 : 0.62, INTRO: 0.1, OUTRO: 0.5 - 0.2 * k }[o.part] ?? 0.6; const soft = { CHORUS: 1, VERSE: 0.86, INTRO: 0.74, OUTRO: 0.8 - 0.1 * k }[o.part] ?? 0.9; let pos = 0, j = 0; const arc = o.part === 'CHORUS' ? (k % 2 ? [0, 2, 3, 1] : [0, 0, 2, -1]) : o.part === 'VERSE' && k % 2 ? [0, 1, 0, -2] : [0, 0, 0, -1]; /* the idea is said, then it climbs and falls back: a melody, not a loop */
    while (j === 0 || pos + T.P <= span * much) { if (pos + 4 > span) break; say(t0 + pos, sag + arc[j % 4], { soft, head: o.part === 'INTRO' ? 3 : 0, skip: j % 3 === 2 ? T.tooth : -1 }); pos += T.P; j++; }
    if (o.part !== 'INTRO' && pos < span - 5) rest(t0 + pos, Math.min(span - pos - 3, C.long ? 14 : 9), sag - 1, 0.8 * soft, k === list.length - 1); t0 += span;
  });
  return toBars(out, o.L);
}
const under = (bars, o) => { const { tones } = room(o.key, WIDE.stab); return bars.map((b, i) => b.flatMap((n) => [n, ...tones(chordAt(o, i * 16 + n.s)).filter((m) => m < n.n - 2).slice(-2).map((m) => ({ ...n, n: m, v: r3(n.v * 0.8) }))].sort((x, y) => x.n - y.n))); };
const main = (o) => (o.main && o.main.some((b) => b.length) ? o.main : tune({ ...o, id: o.M && o.M !== 'bass' ? o.M : 'riff' }));

function bass(o) {
  const C = SHADOWS[o.name]; const r = rngOf(`${o.seedKey}:bass`); const own = r.pick(C.low); const loud = o.part === 'CHORUS' || o.part === 'OUTRO'; const how = o.part === 'BRIDGE' || o.part === 'INTRO' ? 'drone' : loud && C.loud ? C.loud : own;
  const cs = Array.from({ length: o.L }, (_, b) => { const c = o.chords[b % o.chords.length]; return C.pedal && o.part !== 'CHORUS' ? { ...c, deg: 0 } : c; }); const go = (cell, b) => bassCell(cell, o, cs[b], cs[(b + 1) % o.L]);
  if (how === 'drone') { const gap = r.pick([10, 11, 13]); return cs.map((c, b) => { const fresh = b === 0 || cs[b - 1].deg !== c.deg || b % 4 === 0; const moves = b < o.L - 1 && cs[b + 1].deg !== c.deg; if (o.part === 'BRIDGE' || o.part === 'INTRO') return b % 2 === 0 || fresh ? go(moves || b === o.L - 1 || b % 2 ? '0R/15' : '0R/31', b) : []; if (b % 4 === 3 || moves) return go(`0R/${gap - 1} ${gap}S/2 ${gap + 2}${moves ? 'N' : 'R'}/${14 - gap || 1}`, b); return b % 2 ? go(`${16 - gap}R/${gap - 1}`, b) : go('0R/14', b); }); }
  if (how === 'lock') { const M = main(o); return M.map((bar, b) => { const hits = [...new Map(bar.map((n) => [n.s, n])).values()].sort((x, y) => x.s - y.s); if (!hits.length) return b % 2 ? [] : go('0R/6', b); return hits.map((n) => { let m = n.n; while (m > 45) m -= 12; return { s: n.s, n: m, l: r3(Math.min(4, n.l)), v: n.s % 8 === 0 ? 0.95 : 0.86 }; }); }); }
  const pat = (how === 'drone' ? '0R/14' : how).split('|'); return cs.map((_, b) => go(pat[(b % 8) % pat.length], b).map((n) => (o.part === 'PRE' ? { ...n, v: r3(n.v * (0.7 + (0.25 * b) / o.L)) } : n)));
}
// the chords do not keep time: they fall every 7, 9, 11… steps. In a slow song they are one long breath
function comp(o) {
  const C = SHADOWS[o.name]; const r = rngOf(`${o.seedKey}:comp:${o.part === 'CHORUS'}`); const Q = r.pick(C.long ? [20, 22, 26] : [7, 9, 11, 13]); let prev = null; const V = Array.from({ length: o.L }, (_, b) => (prev = voicing(o.key, o.chords[b % o.chords.length], prev, 51, 70))); const out = Array.from({ length: o.L }, () => []); const busy = main(o);
  for (let t = o.part === 'VERSE' ? Q : r.pick([0, 3, 6]), i = 0; t < o.L * 16; t += Q, i++) { const b = Math.floor(t / 16), s = t % 16; if (o.part !== 'CHORUS' && b % 4 > 1 || i % 5 === 4) continue; const clash = busy[b].some((n) => Math.abs(n.s - s) < 1); const l = Math.min(o.L * 16 - t, C.long ? 12 : 1.4); for (const n of V[b]) out[b].push({ s, n, l, v: r3((i % 2 ? 0.6 : 0.7) * (clash ? 0.85 : 1)) }); }
  return out;
}
// the second voice: one held note that moves only when it must, or the shadow of the idea, late and lower
function second(o) {
  const { tones, scale } = room(o.key, WIDE[o.id] || WIDE.riff); const r = rngOf(`${o.seedKey}:second`); const M = main(o); const late = r.pick([3, 5, 7]);
  if (r.chance(0.5) || o.id === 'stab' || o.M === 'bass' && o.part === 'CHORUS') { let cur = near(scale, (CENTRE[o.id] || 58) + 5), was = -1; const out = Array.from({ length: o.L }, () => []); for (let b = 0; b < o.L; b++) { const c = o.chords[b % o.chords.length]; if (c.deg === was && b % 4 !== 0) continue; cur = near(tones(c), cur); was = c.deg; let k = b + 1; while (k < o.L && k % 4 !== 0 && o.chords[k % o.chords.length].deg === c.deg) k++; out[b].push({ s: 0, n: cur, l: (k - b) * 16 - 2, v: 0.5 }); } return o.id === 'stab' ? under(out, o) : out; }
  const list = []; M.forEach((bar, b) => { const seen = new Set(); for (const n of bar.slice().sort((x, y) => y.n - x.n)) { if (seen.has(n.s) || n.s % 16 > 11 && b % 2) continue; seen.add(n.s); const t = b * 16 + n.s + late; const i = scale.indexOf(near(scale, n.n)); list.push({ t, n: scale[clamp(i - 2, 0, scale.length - 1)], l: n.l, v: n.v * 0.62 }); } }); return toBars(list, o.L).map((b, i) => (o.part === 'VERSE' && i % 4 < 2 ? [] : b));
}
function pads(o) { let prev = null; return Array.from({ length: o.L }, (_, b) => (prev = voicing(o.key, o.chords[b % o.chords.length], prev, RANGES.atmos[0], RANGES.atmos[1] - 3)).map((n) => ({ s: 0, n, l: 16, v: 0.45 }))); }
export function playDark(o) { const bars = o.role === 'M' ? (o.id === 'stab' ? under(tune(o), o) : tune(o)) : { B: bass, C: second, A: comp, P: pads }[o.role](o); return bars.map((b) => b.filter((n) => n.s < 16)); }

// ---------------------------------------------------------------- who plays. Fewer people than in the light, and the drums can go away in the middle of a chorus
export function darkness(part, { occ, last, bassLeads, len, key, first, name }) {
  const pick = (list) => list[Math.floor(hash01(`${key}:cast:${part}`) * list.length)]; const V = bassLeads ? 'C' : 'M';
  const T = { INTRO: first ? ['KBMP', 'KSBM'] : pick([['PB', 'KBM'], ['PM', 'KSBP'], ['KBP', 'KSBM']]), VERSE: pick(occ ? [[`KSB${V}`, `KSHB${V}`, `KSHBA${V}`, 'KSBP'], [`KB${V}`, `KSHB${V}`, `KSHBA`, `KSHB${V}A`]] : [[`KSB${V}`, `KSHB${V}`, `KSHB${V}P`], ['KSBP', `KSHB${V}`, `KSHBP`, `KSHB${V}A`]]), PRE: ['PB', 'PBM'],
    CHORUS: last ? ['KSHBMC', 'KSHBAM', 'KSHBMP', 'KSHBAMC'] : pick([['KSHBMC', 'KSHBAM', 'KSHBMP', 'KSHBAM'], ['KSHBMP', 'KSBMC', 'KSHBMC', 'KSHBAM'], ['KSHBAM', 'KSHBMC', 'KSHBAMC']]), BRIDGE: pick([['PM', 'PBM'], ['PB', 'PMC'], ['PM', 'KBM']]), OUTRO: pick([['KSHBM', 'KBP'], ['KSBM', 'PBM']]) }[part] || ['KSB'];
  const nb = Math.max(1, Math.ceil(len / 4)); return Array.from({ length: nb }, (_, i) => T[nb === 1 ? 0 : Math.min(T.length - 1, Math.floor((i * T.length) / nb))]).map((x) => (SHADOWS[name].long && !/[PA]/.test(x) ? `${x}P` : x)); // a slow song always has something that rings
}
