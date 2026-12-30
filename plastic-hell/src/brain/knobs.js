// THE MACRO KNOBS ON THE FINISHED BAR. The written score decides the notes; ENERGY, CHAOS, AGGRESSION and HARMONY
// bend them at the very end, so turning a knob is heard within a bar or two. Where a knob rests (its starting value) nothing is touched.
// No random generator is consumed (the piece does not take another road) and no melodic or chord voice is ever added (the computer is not loaded more).
// What you wrote yourself is played as you wrote it. EVOLUTION and REPETITION act inside the governor, on the phrases.
import { hash01 } from './colour.js'; import { degreeToMidi } from './theory.js';
const r3 = (x) => Math.round(x * 1000) / 1000; const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const REST = { energy: 0.6, harmony: 0.45, evolution: 0.55, repetition: 0.5, contamination: 0.6 }; // CHAOS and AGGRESSION rest where the personality puts them
// how far a knob is from its rest: -1 all the way down, 0 at rest, 1 all the way up
export function turn(b, k) { const ref = REST[k] ?? b.P[k]; const d = b.macros[k] - ref; if (Math.abs(d) < 0.005) return 0; return clamp(d < 0 ? d / Math.max(0.05, ref) : d / Math.max(0.05, 1 - ref), -1, 1); }

export function bend(b, id, notes, ctx) {
  if (!notes || !notes.length || id === 'fx' || id === 'noise') return notes;
  const E = turn(b, 'energy'), C = Math.max(0, turn(b, 'chaos')), A = turn(b, 'aggression'), H = turn(b, 'harmony');
  if (!E && !C && !A && !H) return notes; if (b.composer.humanHeld(id) || b.gov.human(id)) return notes;
  let out = notes.map((n) => ({ ...n })); const h = (k) => hash01(`${b.seed}:${ctx.bar}:${id}:${k}`); const drum = ['kick', 'snare', 'hat'].includes(id);
  if (H && (id === 'atmos' || id === 'stab')) out = colour(out, H, ctx);
  if (C && !drum && id !== 'atmos') out = wander(out, C, h, id === 'bass');
  if (id === 'hat') {
    if (E < -0.35) { const thin = out.filter((n) => n.s % (E < -0.7 ? 4 : 2) < 0.5); if (thin.length) out = thin; }
    const fill = Math.max(E > 0.3 ? E * 0.8 : 0, C * 0.6); if (fill) for (let s = 1; s < 16; s += 2) if (!out.some((n) => Math.abs(n.s - s) < 0.6) && h(`fill${s}`) < fill) out.push({ s, n: 42, v: 0.38, l: 1 });
    out.sort((x, y) => x.s - y.s);
  }
  if (id === 'snare' && E < -0.35) { const main = out.filter((n) => n.v >= 0.5); if (main.length) out = main; } // calm: no ghost notes
  const loud = (1 + (E < 0 ? 0.3 : 0.15) * E) * (id === 'atmos' ? 1 : 1 + (A < 0 ? 0.3 : 0.18) * A);
  if (loud !== 1) for (const n of out) n.v = r3(clamp(n.v * loud, 0.05, 1));
  if (A && ['bass', 'riff', 'stab', 'acid', 'lead'].includes(id)) out = bite(out, A);
  return out;
}
// AGGRESSION: up = short and bitten, down = long, tied and without accents
function bite(notes, A) {
  return notes.map((n) => { const l = n.l || 1; if (A > 0) return { ...n, l: r3(Math.max(0.3, l * (1 - 0.45 * A))) };
    const next = Math.min(16, ...notes.filter((x) => x.s > n.s + 0.05).map((x) => x.s)); const free = next - n.s - 0.05; return { ...n, l: r3(l >= free ? l : Math.min(free, l * (1 - 1.2 * A))), ...(A < -0.4 && n.a ? { a: 0 } : {}) }; });
}
// CHAOS: some notes jump an octave or slip by a sixteenth. The first beat stays where it is, or the groove is lost
function wander(notes, C, h, low) {
  const at = new Set(notes.map((n) => Math.round(n.s)));
  const move = {}; for (const s of at) { const t = s + (h(`side${s}`) < 0.5 ? -1 : 1); if (s >= 2 && t < 16 && !at.has(t) && h(`slip${s}`) < C * 0.3) { move[s] = t - s; at.add(t); } }
  return notes.map((n) => { const s = Math.round(n.s); const jump = h(`jump${s}`) < C * 0.35 ? (low || h(`up${s}`) < 0.65 ? 12 : -12) : 0; const p = n.n + jump; return { ...n, s: r3(n.s + (move[s] || 0)), n: p >= 28 && p <= 91 ? p : n.n }; }).sort((x, y) => x.s - y.s);
}
// HARMONY: up = the chord turns into a seventh, then a ninth; down = the third goes away and a bare fifth is left. Same number of voices, or fewer
function colour(notes, H, ctx) {
  const pc = (t) => ((degreeToMidi(ctx.key, ctx.chord.deg + t, 4) % 12) + 12) % 12; const of = (n) => ((n.n % 12) + 12) % 12; const out = [];
  for (const s of new Set(notes.map((n) => n.s))) {
    let g = notes.filter((n) => n.s === s); if (g.length < 2) { out.push(...g); continue; }
    if (H < -0.25) { const bare = g.filter((n) => of(n) === pc(0) || of(n) === pc(4) || (H > -0.6 && of(n) === pc(2))); if (bare.length >= 2) g = bare; }
    if (H > 0.25) g = swap(g, pc(6), [pc(0), pc(4)], of); if (H > 0.6) g = swap(g, pc(8), [pc(0), pc(4)], of);
    out.push(...g);
  }
  return out;
}
function swap(g, want, give, of) { // one doubled or plain voice moves to the nearest place of the new note, never a semitone from another voice
  if (g.length < 3 || g.some((n) => of(n) === want)) return g; const twin = g.findIndex((n, i) => g.some((x, j) => j < i && of(x) === of(n)));
  for (const i of [twin, ...give.map((p) => g.findIndex((n) => of(n) === p))]) { if (i < 0) continue;
    for (const d of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) { const p = g[i].n + d; if (((p % 12) + 12) % 12 === want && !g.some((x, j) => j !== i && Math.abs(x.n - p) < 2)) return g.map((x, j) => (j === i ? { ...x, n: p } : x)); } }
  return g;
}
