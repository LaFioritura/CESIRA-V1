// LEVEL 1 — GLOBAL MUSICAL INTELLIGENCE.
// Owns long-form direction: acts, energy arcs, key, tempo, harmonic tension, themes.
import { clamp } from './rng.js';
import { modulate, buildProgression, keyName } from './theory.js';

const SHAPES = {
  rise: (p) => 0.25 + 0.7 * p,
  wave: (p) => 0.55 + 0.38 * Math.sin(p * Math.PI * 4 - Math.PI / 2),
  arch: (p) => 0.3 + 0.65 * Math.sin(p * Math.PI),
  plateau: (p) => (p < 0.25 ? 0.35 + p * 2 : p > 0.85 ? 0.85 - (p - 0.85) * 3 : 0.85),
  saw: (p) => 0.35 + 0.6 * ((p * 2) % 1),
  descent: (p) => 0.9 - 0.45 * p,
};

export class GlobalIntelligence {
  constructor(brain) { this.brain = brain; this.act = null; this.acts = 0; }

  startAct(rng, bar, first = false) {
    const b = this.brain; const P = b.P;
    this.acts++;
    const shape = rng.weighted(first ? { rise: 1, arch: 0.4 } : { rise: 0.5, wave: 1, arch: 0.8, plateau: 0.6 * P.hypnotic, saw: 0.4 + P.abruptness * 0.5, descent: 0.25 });
    const len = Math.round(rng.range(96, 200) * (0.8 + P.hypnotic * 0.4) / 8) * 8;
    const msgs = [];
    if (!first) {
      if (rng.chance(0.55 + b.macros.evolution * 0.3)) {
        const { key, move } = modulate(rng, b.key, P);
        msgs.push(`key moves (${move}) ${keyName(b.key)} → ${keyName(key)}`);
        b.key = key; b.memory.keys.push({ bar, key });
      }
      const prog = buildProgression(rng, b.key, P, b.macros.harmony, b.prog && b.prog.id);
      b.prog = prog; msgs.push(`new progression ${prog.id}`);
      const [lo, hi] = P.bpm; const drift = rng.range(-2, 2.5);
      b.targetBpm = clamp(Math.round((b.targetBpm + drift) * 2) / 2, lo - 2, hi + 3);
    }
    this.act = { n: this.acts, start: bar, len, shape, theme: { riff: null, bass: null, prog: b.prog ? b.prog.id : null } };
    b.homeProg = b.prog;
    return `ACT ${roman(this.acts)} · arc "${shape}" over ~${len} bars` + (msgs.length ? ' · ' + msgs.join(' · ') : '');
  }

  actOver(bar) { return this.act && bar >= this.act.start + this.act.len; }

  targetEnergy(bar) {
    const b = this.brain; if (!this.act) return b.macros.energy;
    const p = clamp((bar - this.act.start) / this.act.len);
    const s = SHAPES[this.act.shape](p);
    const amp = 0.55 + b.memory.identity.tendencies.contrast * 0.6;
    return clamp(0.5 + (s - 0.55) * amp + (b.macros.energy - 0.5) * 0.7, 0.08, 1);
  }

  tension(section, barInSection) {
    const b = this.brain; const p = barInSection / Math.max(1, section.len);
    const base = { BUILD: 0.35 + 0.6 * p, TENSION: 0.65 + 0.3 * p, DROP: 0.2, RELEASE: 0.25, BREAKDOWN: 0.4, BURST: 0.85, INTRO: 0.2, GROOVE: 0.25, DEVELOPMENT: 0.35, VALLEY: 0.2 }[section.type] ?? 0.3;
    return clamp(base + (b.macros.harmony - 0.5) * 0.3 + b.chaos() * 0.15);
  }

  serialize() { return { act: this.act, acts: this.acts }; }
  restore(o) { if (o) { this.act = o.act; this.acts = o.acts; } }
}

export function roman(n) {
  const r = [['X', 10], ['IX', 9], ['V', 5], ['IV', 4], ['I', 1]]; let s = '';
  for (const [k, v] of r) while (n >= v) { s += k; n -= v; }
  return s;
}
