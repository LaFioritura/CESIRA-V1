// Musical self-evaluation. Multiple signals, never a single score.
import { clamp } from './rng.js';
import { pitchRelation } from './theory.js';

export const DIMENSIONS = ['rhythm', 'harmony', 'motif', 'variation', 'dynamics', 'spectrum', 'density', 'repetition', 'contrast', 'trajectory', 'identity'];
const MEL = ['bass', 'acid', 'riff', 'stab', 'lead'];

export class Evaluator {
  constructor() {
    this.dims = Object.fromEntries(DIMENSIONS.map((d) => [d, 0.5]));
    this.globalFps = []; this.globalRepeat = 0;
    this.highEnergyBars = 0; this.lowEnergyBars = 0;
    this.sectionAcc = null; this.lastSignals = [];
    this.actualEnergy = 0.5;
  }

  ema(k, v, a = 0.15) { this.dims[k] = this.dims[k] * (1 - a) + clamp(v) * a; }

  observeBar(brain, ctx, byAgent) {
    const A = brain.agents; const signals = [];
    // --- rhythm coherence relative to section expectation
    const kick = byAgent.kick || [], sn = byAgent.snare || [], hat = byAgent.hat || [];
    const beats = [0, 4, 8, 12].filter((b) => kick.some((n) => Math.abs(n.s - b) < 0.01)).length / 4;
    const back = [4, 12].some((b) => sn.some((n) => Math.abs(n.s - b) < 0.01)) ? 1 : 0;
    const expectsGroove = !['BREAKDOWN', 'INTRO'].includes(ctx.section.type);
    const rhythm = expectsGroove ? beats * 0.5 + back * 0.3 + Math.min(1, hat.length / 6) * 0.2 : 0.7 + 0.3 * (1 - beats);
    this.ema('rhythm', rhythm);
    // --- harmonic compatibility: strong-step melodic notes vs chord, intentional tension forgiven
    let strong = 0, clash = 0;
    for (const id of MEL) for (const n of byAgent[id] || []) {
      if (n.s % 4 !== 0) continue; strong++;
      const rel = pitchRelation(ctx.key, ctx.chord, n.n);
      if (rel === 'chromatic') clash += 1; else if (rel === 'scale' && n.l >= 2) clash += 0.35;
    }
    const clashRatio = strong ? clash / strong : 0;
    const forgiven = clamp(ctx.tension * 0.6);
    this.ema('harmony', 1 - Math.max(0, clashRatio - forgiven * 0.4));
    // --- motif continuity: active melodic motifs that have history or a lineage
    const melActive = MEL.filter((id) => A[id].playing && A[id].motifId);
    const cont = melActive.length ? melActive.filter((id) => { const m = brain.memory.getMotif(A[id].motifId); return m && (m.uses > 1 || m.parent || m.origin !== 'brain'); }).length / melActive.length : 0.5;
    this.ema('motif', cont, 0.05);
    // --- variation & repetition
    const fp = Object.entries(byAgent).map(([k, ns]) => k + ns.length + ':' + ns.reduce((h, n) => (h * 31 + Math.round(n.s * 4) * 97 + n.n) % 1000003, 7)).join('|');
    if (this.globalFps.length && this.globalFps[this.globalFps.length - 1] === fp) this.globalRepeat++; else this.globalRepeat = 0;
    this.globalFps.push(fp); if (this.globalFps.length > 32) this.globalFps.shift();
    const uniq = new Set(this.globalFps.slice(-8)).size / Math.min(8, this.globalFps.length);
    this.ema('variation', uniq, 0.2);
    const tol = brain.repetitionTolerance();
    this.ema('repetition', 1 - clamp(this.globalRepeat / tol), 0.3);
    // --- dynamics
    const all = Object.values(byAgent).flat();
    const vm = all.length ? all.reduce((s, n) => s + n.v, 0) / all.length : 0;
    const vs = all.length ? Math.sqrt(all.reduce((s, n) => s + (n.v - vm) ** 2, 0) / all.length) : 0;
    this.ema('dynamics', clamp(vs * 4));
    // --- spectrum: foreground crowding per band
    const fgByBand = {};
    for (const id of Object.keys(A)) if (A[id].playing && A[id].level === 2 && A[id].kind !== 'drum') (fgByBand[A[id].band] = fgByBand[A[id].band] || []).push(id);
    const midFg = (fgByBand.mid || []).length + (fgByBand.highmid || []).length;
    const allowMid = ctx.energy > 0.75 ? 2 : 1;
    const lowFg = (fgByBand.low || []).length + (fgByBand.lowmid || []).length;
    const crowd = Math.max(0, midFg - allowMid) + Math.max(0, lowFg - 1) * 0.5;
    this.ema('spectrum', 1 - clamp(crowd / 2));
    if (midFg > allowMid) signals.push({ kind: 'crowded', band: 'mid', agents: [...(fgByBand.mid || []), ...(fgByBand.highmid || [])] });
    else if (lowFg > 1 && ctx.energy < 0.8) signals.push({ kind: 'crowded', band: 'low', agents: [...(fgByBand.low || []), ...(fgByBand.lowmid || [])] });
    // --- density vs target
    const plan = brain.composer && brain.composer.plan && !brain.composer.plan.open ? brain.composer.plan : null;
    const target = plan ? 10 + 12 * (plan.density + plan.drums.length) : 30 + 70 * (ctx.macros.density * 0.5 + ctx.energy * 0.5);
    const dens = all.length;
    // NEGATIVE SPACE is rewarded: a planned absence scores as well as a well-filled bar (fewer instruments is not an error)
    this.ema('density', ctx.flags && ctx.flags.space ? 1 : 1 - clamp(Math.max(0, dens - target) / target + (plan ? 0 : Math.max(0, target - dens) / target)));
    if (dens > target * 1.7) signals.push({ kind: 'dense' });
    if (dens < target * 0.35 && expectsGroove) signals.push({ kind: 'sparse' });
    // --- energy actual vs target trajectory
    const e = clamp((kick.length ? 0.3 : 0) + Math.min(1, hat.length / 12) * 0.15 + ((byAgent.bass || []).length ? 0.2 : 0)
      + Math.min(3, Object.values(A).filter((a) => a.playing && a.level === 2).length) / 3 * 0.2 + Math.min(1, dens / 90) * 0.15);
    this.actualEnergy = this.actualEnergy * 0.8 + e * 0.2;
    this.ema('trajectory', 1 - clamp(Math.abs(this.actualEnergy - ctx.targetEnergy) * 2));
    if (this.actualEnergy > 0.72) { this.highEnergyBars++; this.lowEnergyBars = 0; } else if (this.actualEnergy < 0.45) { this.lowEnergyBars++; this.highEnergyBars = 0; } else { this.highEnergyBars = Math.max(0, this.highEnergyBars - 1); this.lowEnergyBars = Math.max(0, this.lowEnergyBars - 1); }
    if (this.highEnergyBars > 64) signals.push({ kind: 'plateau' });
    if (this.lowEnergyBars > 40) signals.push({ kind: 'lowLong' });
    // --- identity adherence (melodic syncopation vs identity tendency)
    const mel = MEL.flatMap((id) => byAgent[id] || []);
    if (mel.length) { const sync = mel.filter((n) => Math.floor(n.s) % 2 === 1).length / mel.length; this.ema('identity', 1 - Math.abs(sync - brain.memory.identity.tendencies.syncopation), 0.05); }
    // --- staleness
    const hypnotic = brain.isHypnotic();
    if (this.globalRepeat >= tol && !hypnotic) signals.push({ kind: 'stale', bars: this.globalRepeat });
    for (const id of Object.keys(A)) {
      const a = A[id];
      if (a.playing && !a.locked && !a.frozen && a.repeatCount > tol * 1.6 && id !== 'fx' && id !== 'atmos') signals.push({ kind: 'agentStale', agent: id, bars: a.repeatCount });
    }
    if (clashRatio > 0.5 && ctx.tension < 0.4 && ctx.macros.harmony < 0.7) signals.push({ kind: 'clash', ratio: clashRatio });
    // section accumulators
    if (this.sectionAcc) { this.sectionAcc.n++; for (const d of DIMENSIONS) this.sectionAcc.sum[d] += this.dims[d]; this.sectionAcc.energy += this.actualEnergy; }
    this.lastSignals = signals;
    return signals;
  }

  beginSection(contrast) {
    this.ema('contrast', contrast, 0.5);
    this.sectionAcc = { n: 0, sum: Object.fromEntries(DIMENSIONS.map((d) => [d, 0])), energy: 0 };
  }
  endSection() {
    const acc = this.sectionAcc; if (!acc || !acc.n) return null;
    const avg = Object.fromEntries(DIMENSIONS.map((d) => [d, acc.sum[d] / acc.n]));
    // "success" is contextual: aggression is not penalised, unintended clash and boredom are.
    const success = clamp(avg.harmony * 0.15 + avg.variation * 0.15 + avg.repetition * 0.15 + avg.spectrum * 0.15 + avg.trajectory * 0.15 + avg.motif * 0.1 + avg.rhythm * 0.1 + avg.contrast * 0.05);
    return { dims: avg, success, energy: acc.energy / acc.n };
  }
  serialize() { return { dims: this.dims, globalRepeat: this.globalRepeat, highEnergyBars: this.highEnergyBars, lowEnergyBars: this.lowEnergyBars, actualEnergy: this.actualEnergy, globalFps: this.globalFps, sectionAcc: this.sectionAcc, lastSignals: this.lastSignals }; }
  restore(o) { if (o) Object.assign(this, JSON.parse(JSON.stringify(o))); }
}
