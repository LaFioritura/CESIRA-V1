// LEVEL 4 — MUSICAL MEMORY. Five bounded layers:
//   motifs (M1), composition (M2), sonic (M3), identity (M4), history (M5).
import { similarity, clonePattern, features, fingerprint } from './patterns.js';
import { clamp } from './rng.js';

const CAPS = { motifs: 160, sections: 400, sonic: 48, history: 1500 };

// a stored identity may have drifted toward acid / noise / density (an old self-reinforcing loop): bring it back into a musical range
export const tameTendencies = (t) => ({ ...t, acidity: Math.min(t.acidity ?? 0.3, 0.4), noiseLove: Math.min(t.noiseLove ?? 0.3, 0.4), density: Math.min(t.density ?? 0.5, 0.65) });
export const DEFAULT_TENDENCIES = {
  syncopation: 0.5, octaveJumps: 0.5, density: 0.5, obsession: 0.5, breakdownLove: 0.5,
  dissonance: 0.3, contrast: 0.5, interruptions: 0.3, acidity: 0.3, noiseLove: 0.3,
};

export class MusicalMemory {
  constructor() {
    this.motifs = new Map(); this.nextMotif = 1;
    this.sections = []; this.keys = [];
    this.sonic = []; this.nextSonic = 1;
    this.identity = { name: 'UNNAMED ORGANISM', tendencies: { ...DEFAULT_TENDENCIES }, vocabulary: [], sessions: 1, bornAt: Date.now() };
    this.history = [];
    this.historyCount = 0;
  }

  // ---- M1 motifs ----
  addMotif({ kind, agent, pattern, bar, origin = 'brain', parent = null, transform = null, fitness = 0.5, protect = false, name }) {
    const id = 'M' + this.nextMotif++;
    const m = { id, kind, agent, pattern: clonePattern(pattern), born: bar, uses: 0, lastUsed: bar, fitness, origin, parent, transform, protected: protect || origin === 'user' || origin === 'learned', fp: fingerprint(pattern), name: name || id };
    this.motifs.set(id, m);
    this.prune();
    return m;
  }
  getMotif(id) { return this.motifs.get(id); }
  touch(id, bar) { const m = this.motifs.get(id); if (m) { m.uses++; m.lastUsed = bar; } }
  reward(id, delta) { const m = this.motifs.get(id); if (m) m.fitness = clamp(m.fitness + delta, 0, 1); }

  findSimilar(pattern, kind, exceptId) {
    let best = null, bestSim = 0;
    for (const m of this.motifs.values()) {
      if (m.id === exceptId || (kind && m.kind !== kind)) continue;
      const s = similarity(pattern, m.pattern);
      if (s > bestSim) { bestSim = s; best = m; }
    }
    return { motif: best, sim: bestSim };
  }

  // A motif worth bringing back: old, fit, not used recently.
  recallCandidate(bar, minAge, kinds, rng) {
    const cands = [];
    for (const m of this.motifs.values()) {
      if (kinds && !kinds.includes(m.kind)) continue;
      const age = bar - m.lastUsed;
      if (age < minAge) continue;
      cands.push([m.id, (m.fitness + 0.15) * (1 + Math.min(age, 600) / 200) * (m.origin === 'learned' ? 1.6 : m.origin === 'user' ? 1.3 : 1)]);
    }
    if (!cands.length) return null;
    return this.motifs.get(rng.weighted(cands));
  }

  prune() {
    if (this.motifs.size <= CAPS.motifs) return;
    const removable = [...this.motifs.values()].filter((m) => !m.protected).sort((a, b) => a.fitness + a.uses * 0.002 - (b.fitness + b.uses * 0.002));
    while (this.motifs.size > CAPS.motifs && removable.length) this.motifs.delete(removable.shift().id);
  }

  // ---- M2 composition ----
  addSection(summary) { this.sections.push(summary); if (this.sections.length > CAPS.sections) this.sections.splice(0, this.sections.length - CAPS.sections); }
  lastSections(n) { return this.sections.slice(-n); }
  barsSince(type, bar) { for (let i = this.sections.length - 1; i >= 0; i--) if (this.sections[i].type === type) return bar - this.sections[i].start; return Infinity; }

  // ---- M3 sonic ----
  addSonic(cfg) {
    const s = { id: 'S' + this.nextSonic++, ...cfg };
    this.sonic.push(s);
    if (this.sonic.length > CAPS.sonic) { this.sonic.sort((a, b) => (b.score || 0) - (a.score || 0)); this.sonic.length = CAPS.sonic; }
    return s;
  }

  // ---- M4 identity ----
  nudgeIdentity(feat, amount) {
    const t = this.identity.tendencies;
    for (const [k, v] of Object.entries(feat)) if (k in t && Number.isFinite(v)) t[k] = clamp(t[k] + (v - t[k]) * amount, 0, 1);
  }
  learnPattern(pattern, amount = 0.15) {
    const f = features(pattern);
    this.nudgeIdentity({ syncopation: f.syncopation * 1.4, density: f.density * 1.6, octaveJumps: f.octaveJumps }, amount);
  }

  // ---- M5 history ----
  log(bar, kind, msg, data) {
    const e = { n: this.historyCount++, bar, kind, msg, data };
    this.history.push(e);
    if (this.history.length > CAPS.history) this.history.splice(0, this.history.length - CAPS.history);
    return e;
  }

  serialize() {
    return {
      motifs: [...this.motifs.values()], nextMotif: this.nextMotif, sections: this.sections, keys: this.keys,
      sonic: this.sonic, nextSonic: this.nextSonic, identity: this.identity, history: this.history.slice(-400), historyCount: this.historyCount,
    };
  }
  static restore(o) {
    const m = new MusicalMemory();
    if (!o) return m;
    for (const x of o.motifs || []) m.motifs.set(x.id, x);
    m.nextMotif = o.nextMotif || m.motifs.size + 1;
    m.sections = o.sections || []; m.keys = o.keys || [];
    m.sonic = o.sonic || []; m.nextSonic = o.nextSonic || 1;
    if (o.identity) m.identity = { ...m.identity, ...o.identity, tendencies: tameTendencies({ ...DEFAULT_TENDENCIES, ...(o.identity.tendencies || {}) }) };
    m.history = o.history || []; m.historyCount = o.historyCount || m.history.length;
    return m;
  }
  exportIdentity() {
    const vocab = this.identity.vocabulary.map((id) => this.motifs.get(id)).filter(Boolean);
    return { type: 'plastic-hell-identity', version: 1, identity: this.identity, vocabulary: vocab };
  }
  importIdentity(o) {
    if (!o || !o.identity) return;
    this.identity = { ...o.identity, tendencies: tameTendencies({ ...DEFAULT_TENDENCIES, ...o.identity.tendencies }), vocabulary: [] };
    for (const v of o.vocabulary || []) {
      const m = this.addMotif({ ...v, origin: 'learned', bar: 0, protect: true, fitness: Math.max(0.7, v.fitness || 0.7) });
      this.identity.vocabulary.push(m.id);
    }
  }
}
