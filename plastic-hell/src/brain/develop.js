// DEVELOP — an idea that comes back is not a copy. Pure functions: the same input always gives the same music.
//   vary()    the same phrase told again: its opening is never touched, the second half finds another ending, a pickup, a turn
//   lift()    the same tune for a chorus: higher, its strongest bar said twice
//   thirds()  a second voice that sings along, for the last chorus
// Used by the machine (CREW) and by COMPOSE (✦ VARY, ✦ CHORUS FROM THIS). A bar is a list of { s, n, l, v }.
import { Rng, clamp } from './rng.js';
import { hash01 } from './colour.js';
import { chordPcs, MODES } from './theory.js';

const mod12 = (n) => ((n % 12) + 12) % 12;
const rngOf = (key) => new Rng(Math.floor(hash01(key) * 4294967295) + 1);
export const scaleOf = (key, lo, hi) => { const pcs = (MODES[key.mode] || MODES.aeolian).map((s) => mod12(s + key.root)); const out = []; for (let n = lo; n <= hi; n++) if (pcs.includes(mod12(n))) out.push(n); return out; };
const near = (list, m) => list.reduce((b, x) => (Math.abs(x - m) < Math.abs(b - m) ? x : b), list[0]);
const step = (scale, n, d) => { const i = scale.indexOf(near(scale, n)); return scale[clamp(i + d, 0, scale.length - 1)]; };
const hits = (bar) => { const m = new Map(); for (const n of bar) { if (!m.has(n.s)) m.set(n.s, []); m.get(n.s).push(n); } return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([s, notes]) => ({ s, notes })); };

// o = { key, chords (one per bar), lo, hi, seed, depth 1..3, tune: true when single notes may change pitch, ops: only these changes (a bass keeps its roots) }
export function vary(bars, o) {
  const r = rngOf(`${o.seed}:vary`); const scale = scaleOf(o.key, o.lo, o.hi); const L = bars.length; const out = bars.map((b) => b.map((n) => ({ ...n }))); const from = L > 1 ? Math.floor(L / 2) : 0;
  const can = []; for (let b = from; b < L; b++) if (bars[b].length) can.push(b); if (!can.length) return out; const last = can[can.length - 1]; const tone = (c, m, not) => { const p = chordPcs(o.key, { ...c, seventh: false }); const T = scale.filter((x) => p.includes(mod12(x)) && x !== not); return T.length ? near(T, m) : m; };
  const single = (H) => H.notes.length === 1;
  const OPS = {
    end: (b) => { const H = hits(out[b]); const e = H[H.length - 1]; if (!o.tune || !single(e)) return false; const n = e.notes[0]; const was = n.n; n.n = tone(o.chords[b], was + (r.chance(0.6) ? 3 : -3), was); return n.n !== was; }, // the phrase lands somewhere else, still on the chord
    turn: (b) => { const H = hits(out[b]).filter((h) => h.notes.every((n) => n.l >= 2.5)); if (!H.length) return false; const h = r.pick(H); const l = h.notes[0].l; const at = h.s + (l >= 4 ? 2 : 1.0); if (at >= 16 || out[b].some((n) => n.s === at)) return false; const rest = h.s + l - at; for (const n of h.notes) n.l = Math.min(n.l, (at - h.s) * 0.95); for (const n of h.notes) out[b].push({ ...n, s: at, n: o.tune && single(h) ? step(scale, n.n, r.chance(0.5) ? 1 : -1) : n.n, l: Math.max(0.8, rest * 0.95), v: n.v * 0.88 }); return true; }, // a long note becomes two
    pickup: (b) => { const nb = out[(b + 1) % L]; const g = nb.length ? hits(nb)[0] : null; const H = hits(out[b]); const e = H[H.length - 1]; const free = Math.max(...e.notes.map((n) => e.s + n.l)); if (!g || free > 14.05) return false; const sgn = r.chance(0.6) ? -1 : 1; for (const [k, s] of (free <= 12 && r.chance(0.5) ? [[2, 13], [1, 14.0]] : [[1, 14.0]])) { if (o.tune && single(g)) out[b].push({ s, n: step(scale, g.notes[0].n, sgn * k), l: 0.9, v: 0.62 + (2 - k) * 0.08 }); else for (const n of g.notes) out[b].push({ s, n: n.n, l: 0.7, v: 0.6 }); } return true; }, // two small steps that lead into the next bar
    breath: (b) => { const H = hits(out[b]); if (H.length < 4) return false; const i = r.int(1, H.length - 2); out[b] = out[b].filter((n) => n.s !== H[i].s); return true; }, // one note less
    move: (b) => { if (!o.tune || b === last || !hits(out[b]).every(single)) return false; const d = r.pick([1, 2, -1]); const H = hits(out[b]); const was = H.map((h) => h.notes[0].n); H.forEach((h) => { const n = h.notes[0]; n.n = step(scale, n.n, d); if (h.s % 8 === 0 || n.l >= 3) n.n = tone(o.chords[b], n.n); }); return H.some((h, i) => h.notes[0].n !== was[i]); }, // the bar is said again a step away
  };
  const depth = clamp(o.depth || 1, 1, 3); let done = 0; const order = ['end', 'pickup', 'turn', 'move', 'breath']; const names = (o.ops || (o.tune ? order : ['pickup', 'turn', 'breath'])).map((k) => [r.next(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  for (let i = 0; i < names.length * 2 && done < depth; i++) { const k = names[i % names.length]; const b = k === 'end' ? last : r.pick(can); if (OPS[k](b)) done++; }
  return out.map((b) => b.sort((x, y) => x.s - y.s || x.n - y.n).map((n) => ({ ...n, v: +clamp(n.v, 0.05, 1).toFixed(2) })));
}
// a verse melody as a chorus: up to the best register, and the bar that says most comes back, so it can be remembered
export function lift(bars, o) {
  const scale = scaleOf(o.key, o.lo, o.hi); const L = bars.length; const all = bars.flat(); if (!all.length) return bars; const top = Math.max(...all.map((n) => n.n)), low = Math.min(...all.map((n) => n.n)); const goal = o.hi - 4;
  let d = 0; for (let k = 5; k >= 0; k--) if (step(scale, top, k) <= goal || !k) { d = k; break; } if (!d && low - 12 >= o.lo && top > goal) d = -7; const up = bars.map((b) => b.map((n) => { const i = scale.indexOf(near(scale, n.n)); return { ...n, n: scale[clamp(i + d, 0, scale.length - 1)] }; }));
  const score = (b) => new Set(b.map((n) => n.s)).size + new Set(b.map((n) => n.n)).size * 0.5 + (b.some((n) => n.s === 0) ? 1 : 0); let best = 0; up.forEach((b, i) => { if (score(b) > score(up[best])) best = i; }); const hook = up[best];
  return up.map((b, i) => { const src = i % 4 === 0 || i % 4 === 1 ? hook : i % 4 === 2 ? up[(best + 1) % L].length ? up[(best + 1) % L] : hook : b.length ? b : hook; const p = chordPcs(o.key, { ...o.chords[i], seventh: false }); const T = scale.filter((x) => p.includes(mod12(x)));
    return src.map((n) => ({ ...n, n: n.s % 8 === 0 || n.l >= 3 ? near(T, n.n) : n.n, v: +clamp(n.v * 1.06, 0.05, 1).toFixed(2) })); });
}
export function thirds(bar, key, lo, hi) { const scale = scaleOf(key, lo, hi); if (new Set(bar.map((n) => n.s)).size !== bar.length) return bar; return bar.flatMap((n) => { if (n.l < 1.6) return [n]; const m = step(scale, n.n, 2); return m === n.n ? [n] : [n, { ...n, n: m, v: +(n.v * 0.6).toFixed(2) }]; }); }
// the breath of four bars: it leans forward, then lets go
export const swell = (bar, i, L) => { const k = [0.95, 0.98, 1.05, 1][i % 4] * (L > 4 && i >= L / 2 ? 1.03 : 1); return bar.map((n) => ({ ...n, v: +clamp(n.v * k, 0.05, 1).toFixed(3) })); };
