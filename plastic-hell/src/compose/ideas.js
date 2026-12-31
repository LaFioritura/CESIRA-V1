// MORE IDEAS for PROPOSE (COMPOSE). The songwriter gives the first idea; from the second press on, every instrument also has its own ways of having ideas.
// Pure functions of (chords, key, press): every press is another idea and the same press is always the same one. What you wrote is never touched: it is only listened to.
import { Rng, clamp } from '../brain/rng.js';
import { hash01 } from '../brain/colour.js';
import { chordPcs, MODES } from '../brain/theory.js';
import { bassCell, voicing } from '../brain/writer.js';

const mod12 = (n) => ((n % 12) + 12) % 12; const near = (list, m) => list.reduce((b, x) => (Math.abs(x - m) < Math.abs(b - m) ? x : b), list[0]);
const rngOf = (key) => new Rng(Math.floor(hash01(key) * 4294967295) + 1); const r2 = (x) => +clamp(x, 0.05, 1).toFixed(2);
const scale = (key, lo, hi) => { const M = MODES[key.mode] || MODES.aeolian; const o = []; for (let m = lo; m <= hi; m++) if (M.includes(mod12(m - key.root))) o.push(m); return o; };
const tonesIn = (key, c, list) => { const p = chordPcs(key, { deg: c.deg }); const t = list.filter((m) => p.includes(mod12(m))); return t.length ? t : list; };
const hitsOf = (bars) => bars.map((b) => new Set(b.map((n) => Math.floor(n.s))));
const groups = (r, total, sizes) => { const out = []; let s = 0; while (s < total) { const l = Math.min(total - s, r.pick(sizes)); out.push([s, l]); s += l; } return out; };

// ---------------------------------------------------------------- ACID: a line of sixteenths with accents, octaves and slides (a note that runs into the next one slides)
export function acidIdea({ key, chords, L, seed, other }) {
  const r = rngOf(seed); const S = scale(key, 38, 62); const len = r.pick([16, 16, 12, 14, 10, 32]); const dens = r.pick([0.45, 0.6, 0.75, 0.9]); const jump = r.pick([0.1, 0.25, 0.4]), slide = r.pick([0.12, 0.25, 0.4]); const home = r.int(0, 4); const way = r.pick(['pedal', 'walk', 'arp', 'riff']); const cell = []; let k = 0;
  for (let s = 0; s < len; s++) { if (s && !r.chance(s % 4 === 2 ? dens + 0.15 : dens)) { cell.push(null); continue; } if (way === 'pedal') k = r.chance(0.62) ? 0 : r.pick([1, 2, 4, 6, -1]); else if (way === 'walk') k = clamp(k + r.pick([-2, -1, 0, 1, 1, 2]), -2, 8); else if (way === 'arp') k = r.pick([0, 2, 4, 7]); else k = r.pick([0, 0, 1, 2, 3, 4]); cell.push({ k, oct: r.chance(jump) ? 7 : 0, acc: r.chance(0.28), sl: r.chance(slide) }); }
  if (cell.filter(Boolean).length < 4) for (const s of [0, 3, 6, 10]) if (s < len) cell[s] = cell[s] || { k: r.pick([0, 2, 4]), oct: 0, acc: s === 6, sl: false };
  const hits = other ? hitsOf(other) : null; const out = []; const turn = r.chance(0.6);
  for (let t = 0; t < L * 16; t++) { const b = Math.floor(t / 16), s = t % 16; const c = cell[(len === 32 || 16 % len === 0 ? t : t % 64) % len]; if (!c || (hits && hits[b].has(s) && s % 4 !== 0)) continue; const root = S.indexOf(near(tonesIn(key, chords[b], S).filter((m, _, l) => mod12(m) === chordPcs(key, { deg: chords[b].deg })[0] || l.length === 1).concat(S[0]), S[Math.min(S.length - 1, home + 2)])); const up = turn && b % 4 === 3 && s >= 8 ? 2 : 0; out.push({ t, n: S[clamp(root + c.k + c.oct + up, 0, S.length - 1)], l: 1, v: c.acc ? 0.96 : r2(0.66 + 0.1 * (s % 4 === 0)), sl: c.sl }); }
  return out.map((n, i) => { const nx = out[i + 1]; const gap = nx ? nx.t - n.t : 1; return { t: n.t, n: n.n, l: n.sl && nx && gap <= 3 ? gap + 1 : 1, v: n.v }; });
}

// ---------------------------------------------------------------- a voice next to the one that is already there
const CENTRE = { lead: 69, riff: 62, acid: 50 }, RANGE = { lead: [57, 82], riff: [50, 77], acid: [38, 62] };
export function voiceIdea({ key, chords, L, seed, id, other, k }) {
  const r = rngOf(seed); const S = scale(key, ...RANGE[id]); const mid = CENTRE[id]; const hits = hitsOf(other); const seq = other.flatMap((b, i) => b.map((n) => ({ ...n, t: i * 16 + n.s }))).sort((a, b) => a.t - b.t).filter((n, i, a) => !i || n.t !== a[i - 1].t); const way = ['echo', 'holes', 'thirds', 'long', 'call', 'against'][k % 6]; const out = []; const put = (t, n, l, v) => { if (t >= 0 && t < L * 16) out.push({ t, n, l: Math.max(1, Math.min(l, L * 16 - t)), v: r2(v) }); }; const idx = (m) => S.indexOf(near(S, m)); const at = (i) => S[clamp(i, 0, S.length - 1)]; const tone = (t, m) => near(tonesIn(key, chords[Math.floor(t / 16)], S), m);
  if (way === 'echo') { const late = r.pick([2, 3, 4, 6]), sh = r.pick([-7, -4, -2, 2]); seq.forEach((n, i) => { const t = n.t + late; if (i % 4 === 3 || t >= L * 16) return; put(t, tone(t, at(idx(n.n) + sh)), Math.min(3, n.l), 0.62); }); }
  if (way === 'thirds') { const sh = r.pick([2, -2, 5, -5]); const every = r.int(2, 3); seq.forEach((n) => { if (Math.floor(n.t / 16) % every === 0) return; put(n.t, at(idx(n.n) + sh), n.l, 0.62); }); }
  if (way === 'long') { let cur = mid + r.int(-4, 5); for (const [b, l] of groups(r, L, [1, 1, 2])) { const from = r.pick([0, 0, 4, 6]); cur = tone(b * 16, cur + r.pick([-3, -2, 2, 3])); cur = clamp(cur, RANGE[id][0] + 3, RANGE[id][1] - 3); put(b * 16 + from, cur, l * 16 - from - 1, 0.62); if (r.chance(0.5)) put(b * 16 + l * 16 - 1 - r.pick([1, 2]), at(idx(cur) + r.pick([-1, 1])), 2, 0.55); } }
  if (way === 'call' || way === 'holes' || way === 'against') {
    const n = r.int(3, 5); const cell = groups(r, r.pick([8, 10, 12]), [1, 2, 2, 3, 4]).slice(0, n); const line = []; let i = 0; for (let q = 0; q < cell.length; q++) { line.push(i); i += r.pick([-2, -1, -1, 1, 1, 2, 3]); } const home = idx(mid + r.int(-4, 4)); const beats = r.pick([[8], [4, 10], [6]]);
    for (let b = 0; b < L; b++) { if (way === 'call' && b % 2 === 0) continue; const from = way === 'against' ? r.pick([0, 2, 3]) : beats[b % beats.length]; cell.forEach(([s, l], q) => { const t = b * 16 + from + s; if (from + s > 15) return; if (way !== 'against' && [...hits[b]].some((h) => h === from + s)) return; const m = at(home + line[q] + (b % 4 === 3 ? 1 : 0)); put(t, q === 0 || l > 2 ? tone(t, m) : m, l, q ? 0.66 : 0.78); }); } }
  if (out.length < Math.max(2, L / 2)) for (let b = 0; b < L; b++) put(b * 16 + 8, tone(b * 16 + 8, mid + (b % 3) * 2), 6, 0.6);
  return out.filter((n, i, a) => a.findIndex((x) => x.t === n.t) === i);
}

// ---------------------------------------------------------------- BASS: sixteen ways to stand under the chords
const LOW = [['0R/2 3R/2 6R/2 10R 12R/2', '0R/2 3R/2 6O/2 8F/2 12N/3'], ['2R 6R 10R 14R', '2R 6R 10O 14N'], ['0R 1r 3R 4R 6O 8R 9r 11R 12R 14O', '0R 1r 3R 4R 6O 8F 10T 12S 14N'], ['0R/3 4R/3 8F/3 12T/3', '0R/3 4T/3 8F/3 12N/3'], ['0R/6 8R/2 11R/4', '0R/6 8F/3 12S/2 14N/2'], ['0R 2R 3O 6R 8R 10R 11O 14R', '0R 2R 3O 6R 8F 10F 11S 14N'], ['0R/12', '0R/8 10S/2 12N/4'], ['0R/2 4O 6O 8R/2 12O 14O', '0R/2 4O 6O 8F/2 12S 14N'], ['3R/2 6R/2 11R/2 14R/2', '3R/2 6R/2 9F/2 12S/2 14N/2'], ['0R 3R 7r 8R 10F 15r', '0R 3R 7r 8F 10T 13N'], ['0R/4 6R/2 8O/4 14F/2', '0R/4 6R/2 8F/4 12N/4'], ['0R 2F 4O 6F 8R 10F 12O 14F', '0R 2F 4O 6F 8T 10F 12S 14N'], ['0R/5 5R/5 10R/5', '0R/5 5F/5 10S/3 13N/3'], ['0R/2 2U 3R/2 8R/2 10U 11R/2', '0R/2 3R/2 6U/2 8F/2 12N/3'], ['0R 4R 7R 10R 13R', '0R 4R 7F 10S 13N/2'], ['0R/2 10r 11R/2 14O', '0R/2 6F/2 10r 11S/2 14N']];
export function bassIdea({ key, chords, L, seed, k }) {
  const r = rngOf(seed); const [a, z] = LOW[(k * 5) % LOW.length]; const cut = r.pick([-1, -1, 1, 3]); const oct = r.pick([-1, 2, 4]); const rest = r.chance(0.35); const out = [];
  for (let b = 0; b < L; b++) { const cell = b % 4 === 3 || (b % 2 && r.chance(0.3)) ? z : a; let n = bassCell(cell, { key }, chords[b], chords[(b + 1) % L]); n = n.filter((x, i) => !(i && i === cut && b % 2) && !(rest && b % 4 === 2 && x.s >= 10)).map((x, i) => (i === oct && x.n < 40 ? { ...x, n: x.n + 12 } : x)); for (const x of n) out.push({ t: b * 16 + Math.round(x.s), n: x.n, l: Math.max(1, Math.round(x.l)), v: r2(x.v) }); }
  return out;
}

// ---------------------------------------------------------------- STABS: where the chords fall. chord(bar, prev) gives the notes with the colour you chose
export function stabIdea({ L, seed, chord }) {
  const r = rngOf(seed); const way = r.pick(['off', 'pairs', 'run', 'three', 'hold', 'late']); const bar = { off: () => r.pick([[2, 6, 10, 14], [2, 10], [6, 14], [2, 6, 14]]), pairs: () => r.pick([[0, 3], [4, 7], [6, 9], [10, 13]]).concat(r.chance(0.4) ? [r.pick([12, 14])] : []), run: () => { const s = r.pick([0, 4, 8]); return [s, s + 2, s + 3, s + 6]; }, three: () => [0, 3, 6, 9, 12].slice(0, r.int(3, 5)), hold: () => [r.pick([0, 0, 2, 4])], late: () => [r.pick([3, 5, 7]), r.pick([11, 13])] }[way]; const A = bar(), B = r.chance(0.65) ? bar() : A; const l = way === 'hold' ? r.pick([8, 12]) : r.pick([1, 1, 2, 3]); const hole = r.pick([-1, 1, 2]); const inv = r.pick([-12, 0, 0]); const out = []; let prev = null;
  for (let b = 0; b < L; b++) { prev = chord(b, prev); if (b % 4 === hole && L > 2) continue; const hits = [...new Set(b % 2 ? B : A)].filter((s) => s < 16).sort((x, y) => x - y); hits.forEach((s, i) => { const len = Math.min(l, (hits[i + 1] ?? 16) - s); prev.forEach((n, q) => out.push({ t: b * 16 + s, n: inv && q === prev.length - 1 && n + inv > 50 ? n + inv : n, l: len, v: r2(i ? 0.66 : 0.78) })); }); }
  return out.filter((n, i, a) => a.findIndex((x) => x.t === n.t && x.n === n.n) === i);
}

// ---------------------------------------------------------------- PAD: the same chords can lie, breathe, open, climb
export function padIdea({ key, chords, L, seed, k, low, pitches }) {
  const r = rngOf(seed); const way = ['breath', 'open', 'climb', 'high', 'pulse', 'one', 'swell', 'deep'][k % 8]; const out = []; let prev = null; const put = (t, n, l, v) => out.push({ t, n, l, v: r2(v) }); const S = scale(key, 48, 79); const box = { high: [58, 76], deep: [43, 60] }[way] || [50 + r.int(-2, 4), 69 + r.int(-2, 4)]; let top = 64 + r.int(0, 8);
  for (let b = 0; b < L; b++) { const c = chords[b]; const pcs = pitches(b); const use = pcs.length > 4 ? [pcs[1], pcs[3], pcs[4]] : pcs.length > 3 ? pcs.slice(1) : pcs; const V = (prev = voicing(key, { deg: c.deg, pcs: use }, prev, ...box)); const t = b * 16;
    if (way === 'breath') { const from = r.pick([0, 2, 4]); V.forEach((n) => put(t + from, n, 14 - from, 0.58)); if (b % 2 === 0) put(t, low(b), 16, 0.48); }
    if (way === 'open') { put(t, low(b), 16, 0.5); put(t, near(tonesIn(key, c, S), V[1]), 16, 0.55); put(t + 8, near(tonesIn(key, c, S), V[2] + 7), 8, 0.5); }
    if (way === 'climb') V.forEach((n, i) => put(t + i * r.pick([2, 4]), n, 16 - i * 4, 0.54 + i * 0.04));
    if (way === 'high') V.forEach((n) => put(t, n, 15, 0.5));
    if (way === 'pulse') for (const s of [0, 6, 12].slice(0, 2 + (b % 2))) V.forEach((n) => put(t + s, n, 4, s ? 0.48 : 0.6));
    if (way === 'one') { top = clamp(near(tonesIn(key, c, S), top + r.pick([-3, 2, 3])), 55, 78); put(t, top, 16, 0.6); if (b % 2) put(t, low(b), 16, 0.46); }
    if (way === 'swell') { V.forEach((n) => put(t + 8, n, 8, 0.62)); put(t, V[0], 8, 0.44); }
    if (way === 'deep') { V.slice(0, 2).forEach((n) => put(t, n, 16, 0.54)); put(t, low(b), 16, 0.5); }
  }
  return out.filter((n, i, a) => a.findIndex((x) => x.t === n.t && x.n === n.n) === i).map((n) => ({ ...n, l: Math.max(1, Math.min(n.l, L * 16 - n.t)) }));
}

// ---------------------------------------------------------------- DRUMS: kick, snare and cymbals are chosen apart, so they meet in hundreds of ways. No claps
const D = {
  four: ['X...X...X...X...', 'X...X...X...X.x.', 'X...X...X..xX...', 'X...X..xX...X...'], broken: ['X.....X...X.....', 'X..X......X..x..', 'X.X.......X.....', 'X..x..X...X.....', 'X.....X..X....x.'], slow: ['X.........x.....', 'X......x..X.....', 'X...............', 'X.....x.......x.'],
  back: ['....X.......X...', '....X.......X..o', '....X..o....X...'], half: ['........X.......', '........X.....o.'], odd: ['....X.....X.....', '......X.....X...', '....X........X..'],
  hats: ['..x...x...x...x.', 'x.x.x.x.x.x.x.x.', 'x.oxx.oxx.oxx.ox', 'x..x..x..x..x...', '....x.......x...', 'xoxoxoxoxoxoxoxo', 'x...x...x...x...', '................'], open: ['................', '..............O.', '..O...O...O...O.', '......O.........', '..........O.....'],
};
const FAM = { house: ['four', 'back'], disco: ['four', 'back'], techno: ['four', 'half'], acid: ['four', 'back'], garage: ['broken', 'back'], breaks: ['broken', 'back'], downtempo: ['slow', 'half'], dark: ['broken', 'odd'] };
export function drumIdea({ style, L, seed, k }) {
  const r = rngOf(seed); const [f, g] = FAM[style] || r.pick([['four', 'back'], ['broken', 'back'], ['four', 'half'], ['broken', 'half']]); const K = r.pick(D[f]), K2 = r.pick(D[f]), Sn = r.pick(D[g]), H = D.hats[(k * 3 + r.int(0, 1)) % D.hats.length], O = r.pick(D.open); const ride = r.chance(0.2); const F = r.pick(['........X..X..X.', '....X...X.X.X...', '............X.X.', '....X..X..X..X..', '................']); const out = []; const put = (str, n, b, v) => [...str].forEach((c, i) => { if (c !== '.') out.push({ t: b * 16 + i, n, l: 1, v: r2(c === 'o' ? v * 0.5 : c === 'x' ? v * 0.85 : v) }); });
  for (let b = 0; b < L; b++) { const last = b === L - 1; put(b % 2 ? K2 : K, 36, b, 1); put(last && F.includes('X') ? F : Sn, 38, b, 0.9); put([...H].map((c, i) => (O[i] === 'O' ? '.' : c)).join(''), ride ? 51 : 42, b, 0.68); put(O, 46, b, 0.72); } if (r.chance(0.4)) out.push({ t: 0, n: 49, l: 4, v: 0.7 }); return out;
}
