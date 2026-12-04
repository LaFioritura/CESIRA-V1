// DARK LEAD VOICING — the lead becomes darker, dragged and polyphonic.
// Applied to the FINAL lead notes, after the brain has listened and decided: it uses no randomness and changes no decision,
// so the composition is exactly the same; only how the lead is played changes.
//   · dragged: slow phrases are held into the next note (legato), the last one rings to the end of the bar;
//     fast, rhythmic hooks (the next note within 2 steps) keep their own articulation
//   · polyphonic: long notes get one or two chord tones UNDER the melody (the melody stays on top)
//   · lower: the melody moves down an octave and lives between C3 and A#4 (the classic lead sat between C4 and E6)
import { degreeToMidi } from './theory.js';

export function darkLead(notes, ctx) {
  if (!notes || !notes.length || !ctx || !ctx.chord || !ctx.key) return notes;
  const ns = notes.map((n) => ({ ...n })).sort((a, b) => a.s - b.s);
  const c = ctx.chord; const degs = c.seventh ? [0, 2, 4, 6] : [0, 2, 4];
  const pcs = new Set(degs.map((t) => ((degreeToMidi(ctx.key, c.deg + t, 4) % 12) + 12) % 12));
  const busy = ns.length > 8;
  const out = [];
  for (let i = 0; i < ns.length; i++) {
    const n = ns[i]; const next = ns[i + 1];
    n.n -= 12; while (n.n > 70) n.n -= 12; while (n.n < 48) n.n += 12; /* lower register: C3 … A#4 */
    const until = next ? next.s : 16; const gap = until - n.s;
    if (!next || gap >= 3) n.l = Math.max(n.l || 1, Math.min(16, gap + (next ? 0.5 : 2))); /* dragged: legato into the next note on slow phrases; rhythmic hooks keep their staccato */
    out.push(n);
    if (n.l < 3 || (busy && n.s % 4 !== 0)) continue; /* short or busy notes stay single: no mud */
    const under = []; for (let m = n.n - 3; m >= n.n - 14 && under.length < (n.l >= 6 && n.n >= 57 ? 2 : 1); m--) if (pcs.has(((m % 12) + 12) % 12) && m >= 45) under.push(m); /* low melody: one tone only, never under A2 (the bass lives there) */
    under.forEach((m, k) => out.push({ s: n.s, n: m, v: +(n.v * (k === 0 ? 0.55 : 0.42)).toFixed(3), l: n.l, h: 1 }));
  }
  return out;
}
