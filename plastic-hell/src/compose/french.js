// FRENCH METRE (COMPOSE, style FRENCH ELECTRO): one skeleton of accents over two bars, in groups that do not fit the bar, shared by kick, bass, riff and chords.
// The snare holds 2 and 4, so the others can lean against it. Every four bars something is taken away; every eight the metre breaks.
import { Rng, clamp } from '../brain/rng.js'; import { hash01 } from '../brain/colour.js'; import { chordPcs, MODES } from '../brain/theory.js'; import { bassCell } from '../brain/writer.js';
const mod12 = (n) => ((n % 12) + 12) % 12; const rngOf = (k) => new Rng(Math.floor(hash01(k) * 4294967295) + 1); const r2 = (x) => +clamp(x, 0.05, 1).toFixed(2); const near = (l, m) => l.reduce((b, x) => (Math.abs(x - m) < Math.abs(b - m) ? x : b), l[0]);
// groups of sixteenths over 32 steps
export const METRES = [['long three', [3, 3, 3, 3, 3, 3, 3, 3, 4, 4]], ['6 6 4', [6, 6, 4, 6, 4, 6]], ['5 5 6', [5, 5, 6, 5, 5, 3, 3]], ['late', [2, 3, 3, 2, 3, 3, 2, 3, 3, 4, 4]], ['7 contro 8', [7, 7, 7, 7, 4]], ['3 3 4 6', [3, 3, 4, 6, 3, 3, 3, 3, 4]]];
const onsets = (g) => { const o = []; let s = 0; for (const x of g) { o.push(s); s += x; } return o; };
// chords: one per bar · again: a second chorus is not a copy of the first · page: the kicks you already wrote (steps 0..31): bass and chords lean on those
export function frenchSong({ key, chords, L = 8, seed, part = 'VERSE', again = '', page = null }) {
  const r = rngOf(`fr:${seed}`), q = rngOf(`fr:${seed}:${part}${again}`); const [name, g] = r.pick(METRES); const O = onsets(g); const big = part === 'CHORUS'; const E = L * 16;
  const acc = (t) => O.includes(t % 32); const bar = (t) => Math.floor(t / 16); const hole = new Set(); // the silences belong to everybody
  for (let b = 3; b < L; b += 4) { const from = b * 16 + (b % 8 === 7 ? 8 : q.pick([12, 12, 14])); const to = b * 16 + (b % 8 === 7 ? 10 : 16); for (let t = from; t < to; t++) hole.add(t); }
  const drums = [], bass = [], riff = [], stab = []; const hit = (t, n, v, l = 1) => { if (!hole.has(t)) drums.push({ t, n, l, v: r2(v) }); };
  // ---- kick: the downbeat, then the accents that do not fall on the snare; two sixteenths before a downbeat now and then
  const downbeat = r.chance(0.6); const kicks = []; for (let t = 0; t < 32; t++) { const s = t % 16; if (s === 4 || s === 12) continue; if (t === 0 || (t === 16 && downbeat) || (acc(t) && ![5, 13].includes(s))) kicks.push(t); } const thin = kicks.filter((t, i) => t % 16 === 0 || i % (big ? 4 : 3) !== 2); const push = r.pick([15, 31, 14, -1]);
  const cell = [...new Set([...(big ? kicks : thin), ...(push > 0 ? [push] : [])])].sort((a, b) => a - b);
  const turn = r.pick([[0, 3, 6, 10, 13], [0, 3, 6, 11, 14], [0, 1, 6, 10, 11, 14]]); const late = r.pick([11, 14, 10]);
  for (let b = 0; b < L; b++) { const last = b % 8 === 7, four = b % 4 === 3; const o = b * 16; if (!last) for (const t of cell) if (bar(t) === b % 2) hit(o + t % 16, 36, t % 16 === 0 ? 1 : 0.88);
    if (last) { turn.forEach((s, i) => hit(o + s, i % 2 ? 38 : 36, 0.95)); [12, 14, 15].forEach((s, i) => hit(o + s, 38, 0.6 + i * 0.16)); continue; } // the metre breaks: three against four, alone
    hit(o + 4, 38, 0.95); hit(o + (four ? late : 12), 38, 0.95); if (!four && q.chance(0.55)) hit(o + q.pick([7, 9, 15]), 38, 0.32);
    // ---- hats: sixteenths with the accent every three, so the accent walks over the bar
    for (let s = 0; s < 16; s++) { const t = o + s; if (s % 4 === 2 && big) { hit(t, s === 14 ? 46 : 42, 0.72); } else if (t % 3 === 0) hit(t, 42, 0.62); else if (big && s % 2 === 0) hit(t, 42, 0.34); } }
  if (big) hit(0, 49, 0.75, 4);
  // ---- bass: on the accents and off the beat, short, with octaves thrown on the weak ones
  const deg = (b) => chords[b % chords.length]; const low = (b, w) => bassCell(`0${w}`, { key }, deg(b), deg(b + 1))[0].n; const color = ['R', 'R', 'O', 'R', 'S', 'R', 'O', 'F']; const rot = r.int(0, 7); const cut = r.pick([2, 3, 5]);
  const lean = page ? [...new Set([...page, ...O.filter((t) => !page.some((p) => Math.abs(p - t) < 2))])] : O; const B = [...new Set([...lean.filter((t, i) => (page && page.includes(t)) || i % 7 !== cut), ...(page || kicks).filter((t) => t % 16 === 0)])].sort((a, b) => a - b).flatMap((t, i) => (i % 4 === 1 && t + 1 < 32 && !acc(t + 1) ? [[t, 0], [t + 1, 1]] : [[t, 0]]));
  for (let b = 0; b < L; b += 2) B.forEach(([t, gh], i) => { const at = b * 16 + t; if (at >= E || hole.has(at) || bar(at) % 8 === 7 && at % 16 > 9) return; const bb = bar(at); const nx = B[i + 1] ? B[i + 1][0] : 32; const w = at % 16 === 0 ? 'R' : color[(i + rot) % 8]; const lastOf = bb % 4 === 3 && at % 16 >= 8; bass.push({ t: at, n: lastOf ? bassCell('12N', { key }, deg(bb), deg(bb + 1))[0].n : low(bb, w), l: Math.max(1, Math.min(nx - t - (i % 3 === 2 ? 0 : 1), 4)), v: gh ? 0.5 : t % 16 === 0 ? 0.98 : 0.86 }); });
  // ---- riff: a tune of n notes on a rhythm of m steps: the two turn against each other and meet again at the end of the phrase
  const M = MODES[key.mode]; const sc = []; for (let m = 50; m <= 79; m++) if (M.includes(mod12(m - key.root))) sc.push(m); const tone = (b, m) => near(sc.filter((x) => chordPcs(key, { deg: deg(b).deg }).includes(mod12(x))), m);
  const rhy = r.pick([[0, 3, 4, 7, 10], [0, 2, 3, 6, 9, 10], [0, 1, 4, 6, 9], [0, 3, 6, 7, 10]]), per = r.pick([12, 12, 10, 14]); const tune = r.pick([[0, 0, 2, 0, -1], [0, 2, 1, 0], [0, 4, 3, 0, 2], [0, 0, 1, 3], [0, -1, 2]]); const home = 60 + r.int(-3, 4) + (big ? 5 : 0); let k = 0;
  for (let p = 0; p < E; p += 64) { k = 0; const end = Math.min(E, p + (64 - 8)); for (let c = p; c < end; c += per) for (const s of rhy) { const t = c + s; if (t >= end) break; if (hole.has(t)) continue; const b = bar(t); if (!big && b % 4 === 1 && t % 16 >= 6) { k++; continue; } const i0 = sc.indexOf(tone(b, home)); const i = clamp(i0 + tune[k % tune.length], 0, sc.length - 1); riff.push({ t, n: sc[i], l: k % 5 === 4 ? 2 : 1, v: s === 0 ? 0.92 : 0.7 }); k++; } }
  // ---- chords: only with the kick, together, short. In the chorus also just before the bar
  { const P = (page || kicks).filter((t) => t % 16 !== 0).slice(0, 3); for (let b = 0; b < L; b += 2) for (const t of big ? [...P, 30] : P.slice(0, 1)) { const at = b * 16 + t; if (at >= E || hole.has(at) || bar(at) % 8 === 7) continue; stab.push({ t: at, bar: bar(at), l: t === 30 ? 2 : 1, v: 0.82 }); } }
  const once = (l) => l.filter((n, i) => l.findIndex((x) => x.t === n.t && x.n === n.n) === i).sort((a, b) => a.t - b.t); return { name, drums: once(drums), bass: once(bass), riff: once(riff), stab };
}
