// CREATIVE SOURCES — where new material comes from. Four equal citizens, chosen by musical context:
//   library (authored vocabulary) · procedural (invention) · developed (from earlier motifs) · human (adopted ideas)
import { pickPart } from '../library/index.js';
import { T, clonePattern, genRiff2, genHook, genBassLine, genAcid, genLead, genStab, genKick, genSnare, genHat } from './patterns.js';
import { SOURCES } from '../tuning.js';
import { adaptPattern } from './brain.js';

const PROCEDURAL = {
  riff: (rng, ctx, style) => (rng.chance(0.75) ? genRiff2(rng, ctx.P) : genHook(rng, ctx.P, style)),
  bass: (rng, ctx, style) => genBassLine(rng, ctx.P, style, null),
  acid: (rng, ctx) => genAcid(rng, ctx.P),
  lead: (rng, ctx) => genLead(rng, ctx.P),
  stab: (rng, ctx, style) => genStab(rng, style),
  kick: (rng, ctx, style) => genKick(rng, style || 'four', ctx.energy),
  snare: (rng, ctx, style) => genSnare(rng, style || 'back', ctx.energy, ctx.macros.aggression),
  hat: (rng, ctx, style) => genHat(rng, style || 'offbeat', ctx.energy, ctx.macros.density),
};
const DRUMS = new Set(['kick', 'snare', 'hat']);

export class Sources {
  constructor(brain) { this.brain = brain; this.stats = { library: 0, procedural: 0, developed: 0, human: 0 }; }

  weights(kind, ctx) {
    const b = this.brain; const W = { ...SOURCES.base }; const t = ctx.section ? ctx.section.type : 'GROOVE';
    if (b.bar < SOURCES.establishBars) W.library *= 1.8; // establish identity with the vocabulary first
    if (t === 'DEVELOPMENT' || t === 'TENSION') { W.developed *= 1.6; W.procedural *= 1.4; }
    if (t === 'DROP' || t === 'RELEASE') { W.developed *= 1.5; W.library *= 0.7; }
    W.procedural *= 0.6 + b.macros.chaos * 0.8 + b.macros.evolution * 0.4;
    W.developed *= 0.6 + b.macros.evolution * 0.8;
    if (DRUMS.has(kind)) { W.developed *= 0.4; W.human *= 0.8; }
    if (!this.developable(kind)) W.developed = 0;
    if (!this.humanMaterial(kind).length) W.human = 0; else W.human *= 0.5 + b.macros.contamination;
    return W;
  }
  developable(kind) { return this.brain.obsession.themes.some((t) => !t.retired && compatible(t.kind, kind) && !DRUMS.has(kind)) || [...this.brain.memory.motifs.values()].some((m) => m.kind === kind && m.fitness > 0.55); }
  humanMaterial(kind) { return [...this.brain.memory.motifs.values()].filter((m) => (m.origin === 'user' || m.origin === 'learned') && compatible(m.kind, kind)); }

  compose(kind, rng, ctx, style) {
    const W = this.weights(kind, ctx);
    const src = rng.weighted(W);
    let p = null;
    if (src === 'library') { const e = pickPart(kind, rng, { mix: ctx.mix || {}, energy: ctx.energy, style, recent: ctx.recentLib || [] }); if (e) { if (ctx.recentLib) { ctx.recentLib.push(e.id); if (ctx.recentLib.length > 60) ctx.recentLib.shift(); } p = JSON.parse(JSON.stringify(e.pattern)); p.lib = e.name; } }
    else if (src === 'developed') p = this.develop(kind, rng);
    else if (src === 'human') { const h = rng.pick(this.humanMaterial(kind)); if (h) { p = DRUMS.has(kind) ? clonePattern(h.pattern) : adaptPattern(h.pattern, kind, rng); p.from = h.id; } }
    if (!p) { p = PROCEDURAL[kind] ? PROCEDURAL[kind](rng, ctx, style) : null; if (!p) return null; p.src = 'procedural'; this.stats.procedural++; return p; }
    p.src = src; this.stats[src]++;
    if (style && !p.style) p.style = style;
    return p;
  }

  develop(kind, rng) {
    const b = this.brain;
    const theme = b.obsession.pick(kind, rng) || [...b.memory.motifs.values()].filter((m) => m.kind === kind && m.fitness > 0.55).sort((x, y) => y.fitness - x.fitness)[0];
    if (!theme) return null;
    const base = theme.pattern || (b.memory.getMotif(theme.motifId) || {}).pattern; if (!base) return null;
    const op = rng.weighted({ displace: 1, octave: 0.8, varyPitch: 1.2, fragment: 0.5, invert: 0.3, counter: kind === 'lead' || kind === 'stab' ? 1.2 : 0.2 });
    if (DRUMS.has(kind)) { if (!base.lanes || base.lanes.n) return null; const q = rng.chance(0.5) ? T.varyRhythm(base, rng, 1) : T.displace(base, rng.pick([1, -1])); q.dev = `variation of ${theme.motifId || theme.id}`; return q; }
    let p = adaptPattern(base, kind, rng);
    p = op === 'displace' ? T.displace(p, rng.pick([1, 2, -2])) : op === 'octave' ? T.octave(p, rng.chance(0.6) ? 1 : -1) : op === 'varyPitch' ? T.varyPitch(p, rng, 1) : op === 'counter' ? b.counterOf(p, rng) : T[op](p);
    p.dev = `${op} of ${theme.motifId || theme.id}`;
    return p;
  }
}
function compatible(a, b) { if (a === b) return true; const mel = ['riff', 'bass', 'acid', 'lead']; return mel.includes(a) && mel.includes(b); }
