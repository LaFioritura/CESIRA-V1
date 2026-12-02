// MUSICAL TENSION ENGINE — tension is not energy. Before a release the director PREPARES it, step by step:
//   1 strip percussion · 2 hold the bass motif · 3 raise harmonic instability · 4 filter the riff
//   5 a short rhythmic interruption · 6 restore the full groove with a variation (the release).
// Micro scale: occasional one-beat drop-outs at phrase ends. Meso: phrase fills. Macro: act arcs (intelligence.js).
import { clamp } from './rng.js';
import { RECIPES as RECIPE_TEXT } from './antiformula.js';

export class TensionEngine {
  constructor(brain) { this.brain = brain; this.plan = null; this.boost = 0; this.history = []; }

  bar(sec, bis, next, flags, auto) {
    const b = this.brain; const A = b.agents; const rng = b.rng;
    const left = sec.len - bis; // bars left in this section (1 = last bar)
    this.boost = Math.max(0, this.boost - 0.05);
    if (b.mode === 'manual' || b.freezeAll) return;
    // ---- start a preparation plan when a release is coming. HOW it is prepared is chosen by the anti-formula director
    if (!this.plan && next && ['DROP', 'RELEASE', 'BURST'].includes(next.type) && !['abrupt', 'afterSilence', 'early'].includes(next.entry) && sec.entry !== 'false' && left <= (sec.len >= 8 ? 8 : 4) && left >= 2) {
      const recipe = b.anti ? b.anti.pickRecipe(next.type, rng) : 'classic';
      this.plan = { start: b.bar, len: left, target: next.type, steps: [], hat: A.hat.level, recipe, saved: {} };
      b.say('tension', `Preparing the ${next.type.toLowerCase()} over ${left} bars · ${recipe.toUpperCase()}: ${RECIPE_TEXT[recipe]}`);
    }
    const P = this.plan;
    if (P) {
      const k = b.bar - P.start; const pLeft = P.len - k; const progress = k / P.len; const R = P.recipe || 'classic';
      const save = (id) => { if (!(id in P.saved)) P.saved[id] = A[id].level; };
      const userFilter = b.bar - (b.userTouched['m.filter'] ?? -999) < 16;
      this.boost = clamp(0.25 + progress * 0.6);
      const pullHarmony = () => {
        if (!b.forcedChord || b.forcedChord.until <= b.bar) {
          const phryg = b.key.mode === 'phrygian' || b.key.mode === 'phrygdom'; const deg = phryg ? 1 : rng.pick([4, 4, 6]);
          b.forcedChord = { deg, seventh: !phryg, from: b.bar, until: b.bar + Math.min(3, pLeft) }; P.steps.push(`harmony pulled to ${phryg ? 'bII' : deg === 4 ? 'V' : 'VII'}`);
        }
      };
      if (R === 'classic') {
        if (k === 0 && b.canModify('hat')) { save('hat'); A.hat.level = Math.min(A.hat.level, 1); P.steps.push('hats thinned'); }
        if (k === 0 && A.bass.playing && !A.bass.hold) { A.bass.hold = true; P.lockedBass = true; P.steps.push('bass motif held'); }
        if (pLeft === Math.min(4, P.len)) pullHarmony();
        if (pLeft === Math.min(3, P.len) && A.riff.playing) { auto.push({ s: 0, key: 'riff.acut', to: -0.35, dur: 16 * Math.min(3, pLeft) }); P.steps.push('riff filtered'); }
        if (pLeft === 2 && b.canModify('hat')) A.hat.level = 0;
        if (pLeft === 1) { flags.gap = flags.gap || rng.pick([12, 12, 14]); flags.reverse = true; P.steps.push(`silence from step ${flags.gap}`); }
      } else if (R === 'riser') {
        if (k === 0) { flags.riser = P.len; if (!userFilter) auto.push({ s: 0, key: 'auto.filter', to: 0.35, dur: 16 * P.len }); P.steps.push('riser + filter climb'); }
        if (pLeft === Math.min(2, P.len)) pullHarmony();
        if (pLeft === 1) { flags.gap = 14; P.steps.push('one beat of air'); }
      } else if (R === 'roll') {
        flags.snareRoll = Math.max(0.3, progress + 1 / P.len); if (k === 0) { P.saved.hatRel = A.hat.relation; if (b.canModify('hat')) A.hat.relation = 'ratchet'; P.steps.push('snare roll + hat ratchets'); }
        if (pLeft === Math.min(3, P.len)) pullHarmony();
      } else if (R === 'strip') {
        if (k === 0 && b.canModify('hat')) { save('hat'); A.hat.level = 0; P.steps.push('hats gone'); }
        if (pLeft === Math.min(3, P.len)) { for (const id of ['riff', 'stab', 'acid', 'lead', 'atmos']) if (A[id].level > 0 && b.canModify(id)) { save(id); A[id].level = 0; } P.steps.push('melody gone'); }
        if (pLeft === Math.min(2, P.len) && b.canModify('bass')) { save('bass'); A.bass.level = 0; P.steps.push('bass gone'); }
        if (pLeft === 1) { flags.gap = rng.pick([2, 4]); P.steps.push('a bar of silence'); }
      } else if (R === 'noiseWall') {
        if (k === 0) { save('noise'); A.noise.level = 2; if (b.canModify('hat')) { save('hat'); A.hat.level = 1; } P.steps.push('noise wall rising'); }
        flags.noiseWall = progress; auto.push({ s: 0, key: 'auto.noise', to: 0.2 + progress * 0.5, dur: 16 });
        if (pLeft === 1) { flags.gap = 12; P.steps.push('the wall is cut'); }
      } else if (R === 'cold') {
        if (k === 0) P.steps.push('no warning');
      } else if (R === 'sweep') {
        if (k === 0 && !userFilter) { auto.push({ s: 0, key: 'auto.filter', to: 0.7, dur: 16 * P.len }); P.steps.push('high-pass sweep over the whole mix'); }
        if (pLeft === 1) { flags.gap = 14; P.steps.push('cut'); }
      }
      if (pLeft <= 0) this.release(flags, auto);
    }
    // ---- micro tension: a one-beat drop-out at the end of a phrase now and then
    if (!P && bis % sec.phrase === sec.phrase - 1 && bis !== sec.len - 1 && ['GROOVE', 'DEVELOPMENT', 'DROP'].includes(sec.type) && rng.chance(0.12)) { flags.dropBeat = true; }
  }

  // first bar of the new section: everything returns, with a variation
  release(flags, auto) {
    const b = this.brain; const A = b.agents; const P = this.plan; if (!P) return;
    if (P.lockedBass) A.bass.hold = false;
    for (const [id, lvl] of Object.entries(P.saved || {})) { if (id === 'hatRel') { if (b.canModify('hat')) A.hat.relation = lvl; continue; } if (b.canModify(id) && A[id]) A[id].level = Math.max(A[id].level, id === 'hat' ? Math.max(1, lvl) : lvl); }
    if (b.canModify('hat') && !('hat' in (P.saved || {}))) A.hat.level = Math.max(1, A.hat.level || P.hat || 1);
    auto.push({ s: 0, key: 'riff.acut', to: 0, dur: 0 });
    if (['riser', 'sweep'].includes(P.recipe) && b.bar - (b.userTouched['m.filter'] ?? -999) >= 16) auto.push({ s: 0, key: 'auto.filter', to: 0, dur: 0 });
    flags.impact = true;
    b.say('tension', `Release (${P.recipe || 'classic'}): ${P.steps.join(' → ')} → full groove returns`);
    this.history.push({ bar: b.bar, target: P.target, recipe: P.recipe, steps: P.steps.slice() }); if (this.history.length > 40) this.history.shift();
    this.plan = null; this.boost = 0.15;
  }

  serialize() { return { plan: this.plan, boost: this.boost, history: this.history }; }
  restore(o) { if (o) { this.plan = o.plan; this.boost = o.boost || 0; this.history = o.history || []; } }
}
