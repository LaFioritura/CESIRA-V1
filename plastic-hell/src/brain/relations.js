// RELATIONAL BEHAVIOURS — agents cooperate or deliberately contradict each other.
// Each relation rewrites the agent's notes against a target's notes (real musical consequences, counted).
import { pitchRelation } from './theory.js';

export const REL_MODES = ['FOLLOW', 'ANSWER', 'CONTRADICT', 'AVOID', 'REINFORCE', 'INTERRUPT', 'MIRROR', 'TRANSFORM', 'COMPETE', 'DISPLACE'];
const st = (n) => Math.floor(n.s + 1e-6);

export function applyRelation(mode, notes, target, ctx, rng, opts = {}) {
  if (!notes || !target) return { notes, changed: 0 };
  const tOn = [...new Set(target.map(st))].sort((a, b) => a - b);
  const tAcc = [...new Set(target.filter((n) => n.v > 0.7).map(st))];
  let changed = 0; let out = notes;
  switch (mode) {
    case 'FOLLOW': // lock onto the target's rhythm
      out = notes.map((n) => { if (tOn.includes(st(n))) return n; const near = tOn.find((t) => Math.abs(t - n.s) <= 1.5); if (near === undefined) return n; changed++; return { ...n, s: near }; });
      break;
    case 'AVOID': // stay out of the target's way
      out = notes.map((n) => { if (!tOn.includes(st(n))) return n; changed++; const free = [1, -1, 2].map((d) => st(n) + d).find((s) => s >= 0 && s < 16 && !tOn.includes(s)); return free === undefined ? null : { ...n, s: free }; }).filter(Boolean);
      break;
    case 'ANSWER': { // speak when the target is silent: keep notes in the target's quieter half-bars or right after it
      const busy = [0, 1].map((h) => target.filter((n) => st(n) >= h * 8 && st(n) < h * 8 + 8).length);
      out = notes.filter((n) => { const h = st(n) < 8 ? 0 : 1; const after = tOn.some((t) => n.s - t > 0 && n.s - t <= 3); const keep = busy[h] <= busy[1 - h] || after; if (!keep) changed++; return keep; }).map((n) => (tOn.some((t) => n.s - t > 0 && n.s - t <= 3) ? { ...n, v: Math.min(1, n.v + 0.1) } : n));
      break;
    }
    case 'CONTRADICT': // push against the target's accents, and (when tension is high) bend pitches out of the chord
      out = notes.map((n) => {
        if (!tAcc.includes(st(n))) return n; changed++;
        const m = { ...n, s: Math.min(15, n.s + 1) };
        if ((ctx.tension > 0.5 || opts.chromatic) && n.n && pitchRelation(ctx.key, ctx.chord, n.n) === 'chord') m.n = n.n + (rng.chance(0.5) ? 1 : 6);
        return m;
      });
      break;
    case 'REINFORCE': { // double the target's accents
      const add = [];
      for (const s of tAcc.slice(0, 4)) if (!notes.some((n) => st(n) === s) && notes.length) { const src = notes[0]; const group = notes.filter((n) => st(n) === st(src)); for (const g of group) add.push({ ...g, s, v: Math.min(1, g.v + 0.05) }); changed++; }
      out = notes.concat(add);
      break;
    }
    case 'MIRROR': { // take the target's rhythm, keep own pitches
      if (!notes.length) break; const pitches = notes.map((n) => n.n);
      out = tOn.slice(0, 12).map((s, i) => ({ ...notes[i % notes.length], s, n: pitches[i % pitches.length] })); changed = out.length;
      break;
    }
    case 'TRANSFORM': { // play the target's phrase transformed: inverted around its first note, displaced by two steps
      if (!target.length || !notes.length) break; const ref = target[0].n; const reg = notes[0].n;
      out = target.slice(0, 8).map((n) => { let p = reg + (ref - n.n); while (p > reg + 12) p -= 12; while (p < reg - 12) p += 12; return { ...notes[0], s: (st(n) + 2) % 16, n: p, l: n.l }; }); changed = out.length;
      break;
    }
    case 'COMPETE': { // fight for the same space: own notes moved onto the target's strongest steps, played harder
      const strong = tAcc.length ? tAcc : tOn.slice(0, 4); if (!strong.length) break; const used = new Set();
      out = notes.map((n, i) => { if (i % 2 === 1) return n; const s = strong[(i >> 1) % strong.length]; const key = s + ':' + n.n; if (used.has(key)) return n; used.add(key); changed++; return { ...n, s, v: Math.min(1, n.v + 0.12) }; });
      break;
    }
    case 'DISPLACE': { // rolling displacement: the agent's phrase slides against the target by an offset that grows bar after bar
      const k = opts.k || 1; out = notes.map((n) => ({ ...n, s: (n.s + k) % 16 })); changed = notes.length;
      break;
    }
    default: break;
  }
  return { notes: out, changed };
}

// INTERRUPT is applied to the target: the agent cuts the groove for a beat and fills the hole itself
export function applyInterrupt(byAgent, agentId, ctx, chop = true) {
  let changed = 0;
  for (const d of ['kick', 'snare', 'hat']) if (byAgent[d]) { const before = byAgent[d].length; byAgent[d] = byAgent[d].filter((n) => n.s < 12); changed += before - byAgent[d].length; }
  if (chop) (byAgent[agentId] = byAgent[agentId] || []).push({ s: 12, n: 65, v: 0.85, l: 4, a: 1 }); /* without the chop it is a clean stop */
  return changed;
}
