// LEVEL 5 — PERFORMANCE ENGINE.
// Converts step-based bar plans into absolute audio-frame events. The audio clock is the only clock.
import { AGENT_IDS } from './agents.js';

export function stepFrames(bpm, sr) { return (60 / bpm / 4) * sr; }

export function planToEvents(plan, barStart, sr) {
  const sf = stepFrames(plan.bpm, sr);
  const events = []; const autos = [];
  const swing = plan.swing || 0;
  for (const n of plan.notes) {
    let s = n.s;
    const r = Math.round(s);
    if (Math.abs(s - r) < 1e-6 && r % 2 === 1) s += swing; // swing odd 16ths
    // tiny agent-specific micro-timing (laid-back snare, pushed hats) — musical, deterministic
    const micro = n.ag === 1 ? 0.012 : n.ag === 2 ? -0.006 : 0;
    events.push({ f: Math.round(barStart + (s + micro) * sf), c: n.ag, n: n.n, v: n.v, d: Math.max(32, Math.round((n.l || 1) * sf * 0.94)), a: n.a ? 1 : 0, sl: n.sl ? 1 : 0, ...(n.root ? { r: n.root } : {}), ...(n.x ? { x: n.x } : {}), ...(n.k ? { k: n.k } : {}) });
  }
  autos.push({ f: Math.round(barStart), key: 'bpm', to: plan.bpm, dur: 0 });
  for (const a of plan.auto) autos.push({ f: Math.round(barStart + a.s * sf), key: a.key, to: a.to, dur: Math.round((a.dur || 0) * sf) });
  events.sort((a, b) => a.f - b.f); autos.sort((a, b) => a.f - b.f); // the dispatcher relies on time order
  return { events, autos, barFrames: 16 * sf };
}

// Render N seconds of the brain into event lists (used by offline rendering / export).
export function renderBrain(brain, seconds, sr, startFrame = 0) {
  const events = []; const autos = []; const plans = [];
  let f = startFrame; const end = startFrame + seconds * sr;
  while (f < end) {
    const plan = brain.nextBar();
    const r = planToEvents(plan, f, sr);
    for (const e of r.events) events.push(e);
    for (const a of r.autos) autos.push(a);
    plans.push({ bar: plan.bar, f, section: plan.section, chord: plan.chord, log: plan.log.map((e) => e.msg), notes: plan.notes.length, bpm: plan.bpm });
    f += r.barFrames;
  }
  return { events, autos, plans, frames: Math.ceil(f - startFrame) };
}
export { AGENT_IDS };
