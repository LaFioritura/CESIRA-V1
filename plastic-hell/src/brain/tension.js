// MUSICAL TENSION ENGINE — tension is not energy. Before a release the director PREPARES it, step by step:
//   1 strip percussion · 2 hold the bass motif · 3 raise harmonic instability · 4 filter the riff
//   5 a short rhythmic interruption · 6 restore the full groove with a variation (the release).
// Micro scale: occasional one-beat drop-outs at phrase ends. Meso: phrase fills. Macro: act arcs (intelligence.js).
import { clamp } from './rng.js';

export class TensionEngine {
  constructor(brain) { this.brain = brain; this.plan = null; this.boost = 0; this.history = []; }

  bar(sec, bis, next, flags, auto) {
    const b = this.brain; const A = b.agents; const rng = b.rng;
    const left = sec.len - bis; // bars left in this section (1 = last bar)
    this.boost = Math.max(0, this.boost - 0.05);
    if (b.mode === 'manual' || b.freezeAll) return;
    // ---- start a preparation plan when a release is coming
    if (!this.plan && next && ['DROP', 'RELEASE', 'BURST'].includes(next.type) && left <= (sec.len >= 8 ? 8 : 4) && left >= 2) {
      this.plan = { start: b.bar, len: left, target: next.type, steps: [], hat: A.hat.level, bassLocked: A.bass.locked };
      b.say('tension', `Preparing the ${next.type.toLowerCase()} over ${left} bars: strip the hats, hold the bass, raise the harmony, filter the riff, cut, release`);
    }
    const P = this.plan;
    if (P) {
      const k = b.bar - P.start; const pLeft = P.len - k; const progress = k / P.len;
      this.boost = clamp(0.25 + progress * 0.6);
      if (k === 0 && b.canModify('hat')) { A.hat.level = Math.min(A.hat.level, 1); P.steps.push('hats thinned'); }
      if (k === 0 && A.bass.playing && !A.bass.hold) { A.bass.hold = true; P.lockedBass = true; P.steps.push('bass motif held'); }
      if (pLeft === Math.min(4, P.len) && (!b.forcedChord || b.forcedChord.until <= b.bar)) {
        const phryg = b.key.mode === 'phrygian' || b.key.mode === 'phrygdom';
        const deg = phryg ? 1 : rng.pick([4, 4, 6]);
        b.forcedChord = { deg, seventh: !phryg, from: b.bar, until: b.bar + Math.min(3, pLeft) };
        P.steps.push(`harmony pulled to ${phryg ? 'bII' : deg === 4 ? 'V' : 'VII'}`);
      }
      if (pLeft === Math.min(3, P.len) && A.riff.playing) { auto.push({ s: 0, key: 'riff.acut', to: -0.35, dur: 16 * Math.min(3, pLeft) }); P.steps.push('riff filtered'); }
      if (pLeft === 2 && b.canModify('hat')) { A.hat.level = 0; }
      if (pLeft === 1) { flags.gap = flags.gap || rng.pick([12, 12, 14]); flags.reverse = true; P.steps.push(`silence from step ${flags.gap}`); }
      if (pLeft <= 0) this.release(flags, auto);
    }
    // ---- micro tension: a one-beat drop-out at the end of a phrase now and then
    if (!P && bis % sec.phrase === sec.phrase - 1 && bis !== sec.len - 1 && ['GROOVE', 'DEVELOPMENT', 'DROP'].includes(sec.type) && rng.chance(0.12)) { flags.dropBeat = true; }
  }

  // first bar of the new section: everything returns, with a variation
  release(flags, auto) {
    const b = this.brain; const A = b.agents; const P = this.plan; if (!P) return;
    if (P.lockedBass) A.bass.hold = false;
    if (b.canModify('hat')) A.hat.level = Math.max(1, P.hat || 1);
    auto.push({ s: 0, key: 'riff.acut', to: 0, dur: 0 });
    flags.impact = true;
    b.say('tension', `Release: ${P.steps.join(' → ')} → full groove returns`);
    this.history.push({ bar: b.bar, target: P.target, steps: P.steps.slice() }); if (this.history.length > 40) this.history.shift();
    this.plan = null; this.boost = 0.15;
  }

  serialize() { return { plan: this.plan, boost: this.boost, history: this.history }; }
  restore(o) { if (o) { this.plan = o.plan; this.boost = o.boost || 0; this.history = o.history || []; } }
}
