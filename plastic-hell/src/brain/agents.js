// LEVEL 3 — AUTONOMOUS AGENTS.
// Every agent owns a pattern (from motif memory), a relation to the others,
// a small private history, and publishes what it is doing on the shared bus
// so that the agents rendered after it can react within the same bar.
import { degreeToMidi, nearestChordTone, pitchRelation, mod } from './theory.js';
import { clamp } from './rng.js';
import { pickPart } from '../library/index.js';
import { LIBRARY_BIAS, SNARE, RIG } from '../tuning.js';

// new material comes from the brain's creative sources (library / procedural / developed / human)
function compose(kind, rng, ctx, style) { return ctx.sources ? ctx.sources.compose(kind, rng, ctx, style) : fromLibrary(kind, rng, ctx, style); }

// take a hand-written part from the library (most of the time) — returns a fresh copy tagged with its name
function fromLibrary(kind, rng, ctx, style, filter) {
  if (!rng.chance(LIBRARY_BIAS)) return null;
  const e = pickPart(kind, rng, { mix: ctx.mix || {}, energy: ctx.energy, style, recent: ctx.recentLib || [], filter });
  if (!e) return null;
  if (ctx.recentLib) { ctx.recentLib.push(e.id); if (ctx.recentLib.length > 60) ctx.recentLib.shift(); }
  const p = JSON.parse(JSON.stringify(e.pattern)); p.style = style || e.name; p.lib = e.name;
  return p;
}
import {
  genKick, genSnare, genHat, genMelodic, genAcid, genLead, genStab, genPad, genHook, genBassLine, clonePattern, onsets, T, emptyLane, STEPS, fingerprint,
} from './patterns.js';

export const AGENT_DEFS = [
  { id: 'kick', name: 'KICK', band: 'sub', kind: 'drum', color: '#ff2bd6', relations: ['solid', 'broken', 'sparse'] },
  { id: 'snare', name: 'SNARE', band: 'mid', kind: 'drum', color: '#ffb300', relations: ['backbeat', 'fills', 'ghost'] },
  { id: 'hat', name: 'HATS', band: 'high', kind: 'drum', color: '#c6ff00', relations: ['steady', 'swing', 'ratchet'] },
  { id: 'bass', name: 'BASS', band: 'low', kind: 'mel', oct: 1, color: '#00e5ff', relations: ['avoid', 'follow', 'syncopate', 'contradict'] },
  { id: 'acid', name: 'ACID', band: 'lowmid', kind: 'mel', oct: 2, color: '#a6ff4d', relations: ['root', 'dissonant', 'sequence'] },
  { id: 'riff', name: 'RIFF', band: 'mid', kind: 'mel', oct: 3, color: '#ff4f8b', relations: ['respond', 'gaps', 'counter', 'displace'] },
  { id: 'stab', name: 'STABS', band: 'mid', kind: 'chord', oct: 4, color: '#b86bff', relations: ['complement', 'unison', 'push'] },
  { id: 'noise', name: 'NOISE', band: 'high', kind: 'fx', color: '#ff7a1a', relations: ['transition', 'burst', 'silence'] },
  { id: 'atmos', name: 'ATMOS', band: 'wide', kind: 'chord', oct: 3, color: '#5ad1ff', relations: ['drone', 'swell', 'shimmer'] },
  { id: 'fx', name: 'FX', band: 'wide', kind: 'fx', color: '#fff04a', relations: ['narrative', 'destroy', 'minimal'] },
  { id: 'lead', name: 'LEAD', band: 'highmid', kind: 'mel', oct: 4, color: '#ff9cf0', relations: ['answer', 'unison', 'free'] },
];
export const AGENT_IDS = AGENT_DEFS.map((a) => a.id);
export const AGENT_INDEX = Object.fromEntries(AGENT_IDS.map((id, i) => [id, i]));
export const DRUM = { kick: 36, perc: 37, snare: 38, clap: 39, closed: 42, open: 46, metal: 51, crash: 49 };
export const NOISE_N = { burst: 60, crackle: 61, metal: 62, glitch: 63, sweep: 64, chop: 65, grains: 66, feedback: 67, gated: 68, iron: 69, pitched: 70, ironSnare: 71 };
// what the NOISE agent is doing in this section (chosen by the brain, see Brain.chooseNoiseRole)
export const NOISE_ROLES = ['perc', 'counter', 'texture', 'replace', 'atmos', 'minimal', 'harmonic', 'feedback', 'contour'];
export const FX_N = { riser: 70, down: 71, impact: 72, reverse: 73, zap: 74 };

export class Agent {
  constructor(def) {
    Object.assign(this, { id: def.id, name: def.name, band: def.band, kind: def.kind, oct: def.oct ?? 3 });
    this.enabled = true; this.locked = false; this.frozen = false;
    this.level = 0; this.style = null; this.relation = def.relations[0];
    this.pattern = null; this.motifId = null; this.styleMotifs = {};
    this.response = null; this.displaceK = 0;
    this.intention = 'waiting'; this.history = []; this.repeatCount = 0;
    this.userTouch = null; // {bar, policy, until}
    this.lastNotes = []; this.timbre = {};
    this.phrase = null; this.now = null; this.ownUntil = 0; // WRITTEN phrases (governor.js)
    this.energy = 0;
  }

  get playing() { return this.enabled && this.level > 0; }

  // ---- pattern lifecycle ----
  generate(rng, ctx, style) { return null; } // overridden
  motifKind() { return this.id; }

  setPattern(pattern, motifId, brain, why) {
    if (brain && this.motifId && motifId !== this.motifId) { // never overwrite human material silently
      const old = brain.memory.getMotif(this.motifId); const nu = brain.memory.getMotif(motifId);
      if (old && (old.origin === 'user' || old.origin === 'learned') && !(nu && nu.parent === old.id)) brain.say('human', `${this.name} moves on from your motif ${old.id} — it stays protected in memory and can return`);
    }
    // RIFF ENGINE: while the main riff is held, its notes do not change (only a human, or the riff itself, may replace it)
    if (brain && this.id === 'riff' && brain.riffHold && brain.riffHold.until > brain.bar && motifId !== brain.riffHold.motif && motifId !== this.motifId) {
      const nu = brain.memory.getMotif(motifId);
      if (!(nu && (nu.origin === 'user' || nu.origin === 'learned' || nu.origin === 'user-derived'))) { if (brain.noteRiffHold) brain.noteRiffHold(why); return false; }
      brain.riffHold = null;
    }
    // the COMPOSITION PLAN holds this idea: nothing but a human may replace it during the section
    const planAllowsIntent = brain && why && /intention/.test(why) && brain.composer && brain.composer.plan && ['develop', 'micro'].includes(brain.composer.plan.motif); // a negotiated idea may break a soft hold (develop / micro sections)
    if (brain && (this.planHoldUntil || 0) > brain.bar && motifId !== this.motifId && !planAllowsIntent) {
      const nu = brain.memory.getMotif(motifId); if (!(nu && (nu.origin === 'user' || nu.origin === 'learned' || nu.origin === 'user-derived'))) return false;
      this.planHoldUntil = 0;
    }
    // an agent that negotiated to PRESERVE its motif keeps it (only a human, or the agent itself through its own intentions, may change it)
    if (brain && (this.keepUntil || 0) > brain.bar && motifId !== this.motifId && !(why && /intention|reasserting/.test(why))) {
      const nu = brain.memory.getMotif(motifId); if (!(nu && (nu.origin === 'user' || nu.origin === 'learned' || nu.origin === 'user-derived'))) return false;
      this.keepUntil = 0;
    }
    this.pattern = clonePattern(pattern); this.motifId = motifId; this.response = null;
    if (brain && motifId) brain.memory.touch(motifId, brain.bar);
    if (why) this.intention = why;
    return true;
  }

  ensurePattern(rng, ctx, brain, style) {
    style = style || this.style || this.defaultStyle(ctx.P);
    if (this.pattern && this.style === style) return false;
    if (this.locked || this.frozen) { this.style = this.style || style; return false; }
    // return to a remembered pattern for this style if we have one (identity!)
    const remembered = this.styleMotifs[style] && brain.memory.getMotif(this.styleMotifs[style]);
    if (remembered && rng.chance(this.kind === 'drum' ? 0.9 : 0.75)) {
      this.style = style; this.setPattern(remembered.pattern, remembered.id, brain, `back to ${style} (${remembered.id})`);
      return true;
    }
    const p = this.generate(rng, ctx, style);
    if (!p) return false;
    const m = brain.memory.addMotif({ kind: this.motifKind(), agent: this.id, pattern: p, bar: brain.bar });
    const st = style || p.style || 'free';
    this.styleMotifs[st] = m.id; this.style = st;
    this.setPattern(p, m.id, brain, p.lib ? `“${p.lib}” (${m.id})` : `new ${st} pattern ${m.id}`);
    if (brain.say) brain.say('part', p.lib ? `${this.name} picks “${p.lib}” from the library → ${m.id}` : p.src === 'developed' ? `${this.name} develops an earlier idea (${p.dev}) → ${m.id}` : p.src === 'human' ? `${this.name} adopts the human idea ${p.from} → ${m.id}` : `${this.name} invents a new ${p.style === 'riff2' ? 'riff phrase' : 'part'} → ${m.id}`);
    return true;
  }

  defaultStyle() { return null; }

  // ---- rendering ----
  render(ctx) { return []; }
  publish(ctx, notes) {
    const on = [...new Set(notes.map((n) => Math.floor(n.s)))].sort((a, b) => a - b);
    const info = { onsets: on, notes, count: notes.length, accents: notes.filter((n) => n.v > 0.85).map((n) => Math.floor(n.s)), level: this.level, intention: this.intention, band: this.band };
    ctx.bus[this.id] = info;
    return info;
  }

  recordHistory(notes) {
    const fp = notes.map((n) => `${Math.round(n.s * 4)}:${n.n}`).join(',');
    if (this.history.length && this.history[this.history.length - 1] === fp) this.repeatCount++; else this.repeatCount = 0;
    this.history.push(fp); if (this.history.length > 16) this.history.shift();
    this.energy = clamp(notes.length / 16 * (this.level === 2 ? 1 : 0.6), 0, 1);
  }

  cellsToNotes(lane, laneN, ctx, opts = {}) {
    const out = []; const { rng } = ctx; if (!lane) return out;
    lane.forEach((c, s) => {
      if (!c) return;
      const p = c.p ?? 1;
      if (p < 1 && !rng.chance(p * (opts.probScale ?? 1))) return;
      const r = c.r || 1;
      for (let k = 0; k < r; k++) {
        const v = clamp((c.v ?? 0.8) * (opts.velScale ?? 1) * (1 - k * 0.12) + (rng.next() - 0.5) * 0.06, 0.05, 1);
        out.push({ s: s + k / r, n: laneN, v, l: (c.l || 1) / r });
      }
    });
    return out;
  }

  serialize() {
    const o = {};
    for (const k of ['enabled', 'locked', 'frozen', 'level', 'style', 'relation', 'pattern', 'motifId', 'styleMotifs', 'response', 'displaceK', 'intention', 'userTouch', 'timbre', 'repeatCount', '_sfp', 'history', 'energy', 'preset', 'voicing', 'role', 'rolePat', 'func', 'drift', 'artic', 'octShift', 'mode', 'env', 'secondary', 'mainHeld', 'contour', 'keepUntil', 'tensionUntil', 'hold', 'planHoldUntil', 'voice', 'carpet', 'phrase', 'now', 'ownUntil']) o[k] = this[k];
    return o;
  }
  restore(o) { if (o) Object.assign(this, JSON.parse(JSON.stringify(o))); }
}

// ------------------------------------------------------------------ DRUMS
class KickAgent extends Agent {
  defaultStyle(P) { return 'four'; }
  generate(rng, ctx, style) { return (style !== 'roll' && compose('kick', rng, ctx, style)) || genKick(rng, style, ctx.energy); }
  render(ctx) {
    if (!this.playing || !this.pattern) return [];
    let notes = this.cellsToNotes(this.pattern.lanes.kick, DRUM.kick, ctx, { velScale: this.level === 1 ? 0.8 : 0.92 + ctx.energy * 0.08 });
    const f = ctx.flags;
    if (f.kickRoll) { notes = []; const div = f.kickRoll; for (let s = 0; s < 16; s += div) notes.push({ s, n: DRUM.kick, v: 0.7 + 0.3 * (s / 16), l: 1 }); }
    if (f.fill && !this.frozen && this.relation !== 'solid' && ctx.rng.chance(0.5)) notes = notes.filter((n) => n.s < 12).concat([{ s: 14, n: DRUM.kick, v: 0.8, l: 1 }]);
    if (this.relation === 'sparse' && ctx.barInPhrase % 2 === 1) notes = notes.filter((n) => n.s % 8 === 0);
    if (f.dropBeat) notes = notes.filter((n) => n.s < 12);
    if (f.gap) notes = notes.filter((n) => n.s < f.gap);
    return notes;
  }
}

class SnareAgent extends Agent {
  defaultStyle() { return 'back'; }
  generate(rng, ctx, style) { return compose('snare', rng, ctx, style) || genSnare(rng, style, ctx.energy, ctx.macros.aggression); }
  render(ctx) {
    if (!this.playing || !this.pattern) return [];
    const { rng, flags: f } = ctx; const L = this.pattern.lanes;
    const vs = this.level === 1 ? 0.75 : 1;
    let notes = [
      ...this.cellsToNotes(L.snare, DRUM.snare, ctx, { velScale: vs }),
      ...this.cellsToNotes(L.clap, SNARE.dry ? DRUM.snare : DRUM.clap, ctx, { velScale: vs }),
      ...this.cellsToNotes(L.perc, DRUM.perc, ctx, { velScale: vs * 0.6, probScale: SNARE.perc * (0.6 + ctx.energy * 0.5) }),
    ];
    const t = ctx.section.type; const half = t === 'BREAKDOWN' || this.style === 'half';
    if (SNARE.strictBackbeat && !this.frozen && !half && !(this.userTouch && this.userTouch.until > ctx.bar)) {
      // the backbeat is sacred: exactly one solid hit on 2 and 4, anything else in between stays a whisper
      notes = notes.filter((n) => n.n === DRUM.perc || ((n.s === 4 || n.s === 12) ? false : n.v < 0.5));
      for (const s of [4, 12]) notes.push({ s, n: DRUM.snare, v: 0.96, l: 1 });
    }
    if (SNARE.dry) { const seen = new Set(); notes = notes.filter((n) => { const k = `${n.n}:${n.s}`; if (seen.has(k)) return false; seen.add(k); return true; }); }
    if (SNARE.ghosts && this.relation === 'ghost' && !this.frozen) for (const s of [3, 7, 11, 15]) if (rng.chance(0.4)) notes.push({ s, n: DRUM.snare, v: 0.22, l: 1 });
    if (f.snareRoll) {
      // build roll: density grows with section progress
      const p = f.snareRoll; const div = p < 0.25 ? 4 : p < 0.5 ? 2 : 1; const rat = p > 0.8 ? 2 : 1;
      notes = notes.filter((n) => n.n !== DRUM.snare);
      for (let s = 0; s < 16; s += div) for (let k = 0; k < rat; k++) notes.push({ s: s + k / rat, n: DRUM.snare, v: clamp(0.35 + p * 0.5 + (s / 16) * 0.15, 0, 1), l: 1 / rat });
    } else if (f.fill && !this.frozen && (f.bigFill || !SNARE.fillAtSectionEnd || rng.chance(SNARE.phraseFillChance))) {
      // a classic snare fill: straight 16ths on the last beat (two beats at a section end), crescendo
      const start = f.bigFill ? 8 : 12;
      notes = notes.filter((n) => n.s < start);
      for (let s = start; s < 16; s++) if (s % 2 === 0 || s >= 12) notes.push({ s, n: DRUM.snare, v: 0.45 + ((s - start) / (16 - start)) * 0.5, l: 1 });
    }
    if (f.gap) notes = notes.filter((n) => n.s < f.gap);
    return notes;
  }
}

class HatAgent extends Agent {
  defaultStyle(P) { return 'offbeat'; }
  generate(rng, ctx, style) { return compose('hat', rng, ctx, style) || genHat(rng, style, ctx.energy, ctx.macros.density); }
  render(ctx) {
    if (!this.playing || !this.pattern) return [];
    const { rng, flags: f } = ctx; const L = this.pattern.lanes;
    const probScale = clamp(0.55 + ctx.energy * 0.35 + ctx.macros.density * 0.25, 0.3, 1.3) * (this.level === 1 ? 0.75 : 1);
    let notes = [
      ...this.cellsToNotes(L.closed, DRUM.closed, ctx, { probScale }),
      ...this.cellsToNotes(L.open, DRUM.open, ctx, { probScale: 1 }),
      ...this.cellsToNotes(L.metal, DRUM.metal, ctx, { probScale: probScale * 0.8 }),
      ...(L.crash ? this.cellsToNotes(L.crash, DRUM.crash, ctx) : []),
    ];
    if (this.relation === 'ratchet' && !this.frozen) notes = notes.flatMap((n) => (n.n === DRUM.closed && rng.chance(0.18) ? [0, 1, 2].map((k) => ({ ...n, s: n.s + k / 3, l: 1 / 3, v: n.v * (1 - k * 0.15) })) : [n]));
    // cymbals mark the architecture: a crash on the downbeat of every real arrival
    const arrival = f.impact || (f.sectionStart && ['GROOVE', 'DEVELOPMENT', 'RELEASE', 'DROP', 'BURST'].includes(ctx.section.type) && ctx.energy > 0.45);
    if (arrival || (ctx.barInPhrase === 0 && ctx.section.type === 'DROP' && ctx.barInSection > 0 && rng.chance(0.5))) notes.push({ s: 0, n: DRUM.crash, v: arrival ? 0.95 : 0.7, l: 16 });
    if (ctx.section.type === 'DROP' && this.level === 2 && !L.metal.some(Boolean)) for (const s of [0, 4, 8, 12]) if (rng.chance(0.6)) notes.push({ s: s + 2, n: DRUM.metal, v: 0.45, l: 2 });
    if (f.fill && !this.frozen && rng.chance(0.6)) { notes = notes.filter((n) => n.s < 14); for (let k = 0; k < 4; k++) notes.push({ s: 14 + k / 2, n: DRUM.closed, v: 0.5 + k * 0.12, l: 0.5 }); }
    if (f.gap) notes = notes.filter((n) => n.s < f.gap);
    return notes;
  }
}

// ------------------------------------------------------------------ MELODIC
function pitchFor(ctx, cell, oct, follow) {
  const base = follow === 'key' ? 0 : ctx.chord.deg;
  return degreeToMidi(ctx.key, base + cell.d, oct + (cell.o || 0)) + (cell.c || 0);
}
function fold(m, lo, hi) { while (m < lo) m += 12; while (m > hi) m -= 12; return m; }

class BassAgent extends Agent {
  defaultStyle(P) { return null; }
  motifKind() { return 'bass'; }
  generate(rng, ctx, style) {
    const avoid = ctx.bus.kick ? Object.fromEntries(ctx.bus.kick.onsets.map((s) => [s, true])) : null;
    if (ctx.section && ['DROP', 'RELEASE'].includes(ctx.section.type) && rng.chance(RIG.moogPlaysHooks)) { const h = fromLibrary('riff', rng, ctx); if (h) { h.len = 16; h.lanes.n = h.lanes.n.slice(0, 16); return h; } }
    return compose('bass', rng, ctx, style) || genBassLine(rng, ctx.P, style, this.relation === 'avoid' ? avoid : null);
  }
  render(ctx) {
    if (!this.playing || !this.pattern) return [];
    const { rng, flags: f } = ctx; const kick = ctx.bus.kick ? ctx.bus.kick.onsets : [];
    const kickSet = new Set(kick);
    const lane = this.pattern.lanes.n;
    let cells = [];
    lane.forEach((c, s) => { if (c && (c.p ?? 1) >= rng.next()) cells.push({ s, c }); });
    // relation to the kick — this is where TEST B lives (FREE phrases: the bass ignores the kick and moves on its own)
    const env = this.env || 'tight';
    const voice = this.voice || 'normal';
    if (!this.frozen && env !== 'free' && voice === 'normal') {
      if (this.relation === 'avoid') cells = cells.map((x) => (kickSet.has(x.s) ? (kickSet.has(x.s + 1) || lane[x.s + 1] ? null : { ...x, s: x.s + 1 }) : x)).filter(Boolean);
      else if (this.relation === 'follow') { for (const k of kick) if (!cells.some((x) => x.s === k)) cells.push({ s: k, c: { d: 0, o: 0, l: 1, v: 0.9 } }); cells = cells.filter((x) => kickSet.has(x.s) || x.s % 2 === 1); }
      else if (this.relation === 'syncopate') cells = cells.map((x) => (kickSet.has(x.s) && x.s % 2 === 0 ? { ...x, s: x.s + (rng.chance(0.5) ? 1 : 2) } : x)).filter((x) => x.s < 16);
      else if (this.relation === 'contradict') { cells = cells.filter((x) => !kickSet.has(x.s)); for (const k of kick) if (k > 0 && rng.chance(0.5)) cells.push({ s: k - 1, c: { d: 0, o: 1, l: 1, v: 0.85 } }); }
    }
    cells.sort((a, b) => a.s - b.s);
    const seen = new Set(); cells = cells.filter((x) => (seen.has(x.s) ? false : seen.add(x.s)));
    if (this.level === 1) cells = cells.filter((x) => x.s % 2 === 0 || rng.chance(0.3));
    const notes = cells.map((x, i) => {
      let n = fold(pitchFor(ctx, x.c, this.oct, this.pattern.follow), 28, 52);
      const next = cells[i + 1];
      const l = Math.min(x.c.l || 1, (next ? next.s : 16) - x.s);
      return { s: x.s, n, v: clamp((x.c.v ?? 0.85) * (0.85 + ctx.energy * 0.15), 0, 1), l: Math.max(0.5, l), sl: !!x.c.s, ...(voice !== 'normal' ? { x: voice === 'slap' ? 1 : 2 } : {}) };
    });
    // KICK ↔ BASS ARTICULATION (context-sensitive, see Brain.bassContext)
    if (!this.frozen && voice === 'reverse') { // REVERSE: each note swells until just before the next kick (or the next note) and is cut there
      const kicks = kick.slice().sort((a, b) => a - b);
      notes.forEach((x, i) => { const nk = kicks.find((k) => k > x.s); const nn = i + 1 < notes.length ? notes[i + 1].s : 16; x.l = Math.max(0.5, Math.min(nk ?? 16, nn) - x.s - 0.08); x.sl = false; });
    } else if (!this.frozen && voice === 'slap') { // SLAP: short and percussive, the octave notes pop
      const kicks = kick.slice().sort((a, b) => a - b);
      notes.forEach((x) => { x.l = Math.min(x.l, x.v < 0.6 ? 0.3 : 1.2); x.sl = false;
        if (env === 'tight') { if (kickSet.has(x.s)) { x.s += 0.12; x.l = Math.max(0.3, x.l - 0.12); } const nk = kicks.find((k) => k > x.s); if (nk !== undefined) x.l = Math.max(0.25, Math.min(x.l, nk - x.s - 0.08)); } });
    } else if (!this.frozen) {
      const kicks = kick.slice().sort((a, b) => a - b);
      for (let i = 0; i < notes.length; i++) {
        const x = notes[i]; const nextS = i + 1 < notes.length ? notes[i + 1].s : 16;
        if (env === 'tight') { // speak after the kick's transient, stop before the next kick: the kick owns its attack
          if (kickSet.has(x.s)) { x.s += 0.12; x.l = Math.max(0.4, x.l - 0.12); }
          const nk = kicks.find((k) => k > x.s); if (nk !== undefined) x.l = Math.max(0.35, Math.min(x.l, nk - x.s - 0.08));
        } else if (env === 'long') x.l = Math.max(x.l, nextS - x.s - 0.02); // breakdown: sustained, legato
        else if (env === 'pump') x.l = x.s % 4 === 0 ? Math.min(x.l, 1) : Math.min(x.l, 0.5); // offbeats short and pumping
      }
    }
    // approach tone into the next chord
    if (!this.frozen && ctx.nextChord && ctx.nextChord.deg !== ctx.chord.deg && notes.length && ctx.macros.harmony > 0.3) {
      const last = notes[notes.length - 1];
      if (last.s >= 12) { const target = fold(degreeToMidi(ctx.key, ctx.nextChord.deg, this.oct), 28, 52); last.n = target + (rng.chance(0.5) ? -1 : 2) * (rng.chance(0.6) ? 1 : 0) || target - 1; }
    }
    if (f.gap) return notes.filter((n) => n.s < f.gap);
    return notes;
  }
  publish(ctx, notes) { const i = super.publish(ctx, notes); i.roots = notes.map((n) => n.n); return i; }
}

class AcidAgent extends Agent {
  motifKind() { return 'acid'; }
  defaultStyle() { return 'acid'; }
  generate(rng, ctx) { return compose('acid', rng, ctx) || genAcid(rng, ctx.P); }
  // ACID ENGINE — three musical functions, chosen per section by the brain (Brain.chooseAcidFunction):
  //   GROOVE    hypnotic 16-step loop locked to the kick: accents on the off-steps, slides, resonance; barely mutates
  //   RESPONSE  speaks in the riff's silences with the riff's own pitch classes, answers the bass, chromatic tension
  //   BREAKDOWN long evolving phrases, faster mutation, drifting harmony, resonance journeys
  // It lives an octave above the bass (MIDI 45–69) so it is not masked by it.
  render(ctx) {
    if (!this.playing || !this.pattern) return [];
    const { rng, bus } = ctx; const fn = this.func || 'groove'; const lane = this.pattern.lanes.n;
    const kick = new Set((bus.kick && bus.kick.onsets) || []);
    const mutRate = fn === 'breakdown' ? 0.35 : fn === 'response' ? 0.08 : 0.015 + ctx.macros.evolution * 0.03;
    if (!this.locked && !this.frozen && rng.chance(mutRate)) {
      const s = rng.int(0, 15);
      if (lane[s]) { if (rng.chance(0.4)) lane[s].a = !lane[s].a; else if (rng.chance(0.5)) lane[s].s = !lane[s].s; else lane[s].d += rng.pick([-1, 1, 2, -2, 7]); }
      else if (rng.chance(fn === 'breakdown' ? 0.6 : 0.3)) lane[s] = { d: rng.pick([0, 0, 2, 4, 6]), o: rng.chance(0.3) ? 1 : 0, c: 0, l: 1, v: 0.8, p: 1, a: rng.chance(0.3), s: false };
    }
    const notes = []; const lo = fn === 'breakdown' ? 38 : 40, hi = fn === 'breakdown' ? 66 : 62; // between the bass (28–52) and the riff (50–84)
    if (fn === 'response') {
      // answer the riff: its pitch classes, in its holes; avoid the stabs; lean on the bass roots when the riff rests
      const riffN = (bus.riff && bus.riff.notes) || []; const riffOn = new Set(riffN.map((n) => Math.floor(n.s))); const stabOn = new Set((bus.stab && bus.stab.onsets) || []);
      const pcs = riffN.length ? riffN.map((n) => n.n) : (bus.bass && bus.bass.roots) || [];
      let k = 0;
      lane.forEach((c, s) => {
        if (!c || riffOn.has(s) || stabOn.has(s)) return;
        let n = pcs.length ? pcs[k++ % pcs.length] : pitchFor(ctx, c, this.oct, 'chord');
        if (s % 4 === 3 && rng.chance(0.2 + ctx.tension * 0.4)) n += rng.pick([1, -1, 6]); // chromatic tension on the last 16th of a beat
        notes.push({ s, n: fold(n, lo, hi), v: c.a ? 1 : 0.75, l: c.l || 1, a: c.a ? 1 : 0, sl: c.s ? 1 : 0 });
      });
    } else {
      if (fn === 'breakdown' && ctx.barInSection % 4 === 0 && ctx.barInPhrase === 0) this.drift = clamp((this.drift || 0) + rng.pick([-1, 1, 2, -2]), -3, 3);
      const follow = fn === 'breakdown' ? 'key' : this.relation === 'sequence' ? 'key' : 'chord';
      lane.forEach((c, s) => {
        if (!c) return;
        let n = pitchFor(ctx, { ...c, d: c.d + (fn === 'breakdown' ? this.drift || 0 : 0) }, this.oct, follow);
        if (this.relation === 'dissonant' && ctx.tension > 0.4 && rng.chance(0.15 + ctx.macros.harmony * 0.2)) n += rng.pick([1, 6, -1]);
        // GROOVE: the accent lives on the off-steps between kicks, notes on the kick step stay soft
        const acc = fn === 'groove' ? (c.a || s % 4 === 2) : c.a; let v = acc ? 1 : 0.7; if (fn === 'groove' && kick.has(s) && !c.a) v *= 0.72;
        const next = lane[(s + 1) % 16]; const sl = c.s || (fn !== 'response' && next && next.d !== c.d && rng.chance(fn === 'breakdown' ? 0.35 : 0.18));
        notes.push({ s, n: fold(n, lo, hi), v, l: c.l || 1, a: acc ? 1 : 0, sl: sl ? 1 : 0 });
      });
    }
    // negotiated HARMONIC TENSION: chromatic passing tones on the last 16th of each beat, tritones on the accents
    if ((this.tensionUntil || 0) > ctx.bar && !this.frozen) for (const n of notes) { if (n.s % 4 === 3) n.n = fold(n.n + rng.pick([1, -1]), lo, hi); else if (n.a && rng.chance(0.5)) n.n = fold(n.n + 6, lo, hi); }
    if (this.level === 1) return notes.filter((n) => n.a || n.s % 4 !== 0);
    return ctx.flags.gap ? notes.filter((n) => n.s < ctx.flags.gap) : notes;
  }
  automation(ctx) {
    // the acid agent tweaks its own knobs: filter journeys per phrase, resonance swells in breakdowns
    if (ctx.barInPhrase !== 0 || this.frozen) return [];
    const fn = this.func || 'groove'; const r = ctx.rng; const out = [];
    const base = 0.25 + ctx.energy * 0.4 + ctx.tension * 0.2;
    const to = clamp(base + (r.next() - 0.4) * (fn === 'breakdown' ? 0.7 : 0.35), 0.1, 0.95);
    out.push({ s: 0, key: 'acid.acut', to: to - 0.4, dur: ctx.phraseLen * 16 });
    if (fn === 'breakdown') out.push({ s: 0, key: 'acid.res', to: clamp(0.6 + r.next() * 0.35), dur: ctx.phraseLen * 8 }, { s: ctx.phraseLen * 8, key: 'acid.res', to: 0.55, dur: ctx.phraseLen * 8 });
    if (fn === 'groove') out.push({ s: 0, key: 'acid.res', to: clamp(0.72 + ctx.tension * 0.2), dur: 16 });
    return out;
  }
}

class RiffAgent extends Agent {
  motifKind() { return 'riff'; }
  defaultStyle(P) { return null; }
  generate(rng, ctx, style) {
    return compose('riff', rng, ctx, style) || genHook(rng, ctx.P, style);
  }
  render(ctx) {
    if (!this.playing || !this.pattern) return [];
    const { rng, flags: f, bus } = ctx;
    let pat = this.pattern;
    // RIFF ENGINE: the main riff calls, the act's secondary riff answers on the fourth bar
    if (this.secondary && this.mainHeld && !this.frozen && ctx.barInPhrase % 4 === 3 && this.secondary.lanes && this.secondary.lanes.n) pat = this.secondary;
    if (pat.len > 16) { const half = ctx.barInPhrase % (pat.len / 16); pat = { ...pat, lanes: { n: pat.lanes.n.slice(half * 16, half * 16 + 16) } }; }
    else if (!this.frozen && !this.mainHeld && ctx.barInPhrase % 4 === 3 && ctx.P.popness + ctx.macros.evolution > 0.7) {
      // response bar: same rhythm, different ending
      if (!this.response) this.response = T.varyPitch(this.pattern, rng, 2);
      pat = this.response;
    }
    if (this.relation === 'displace' && !this.frozen) pat = T.displace(pat, this.displaceK);
    if (f.tensionFragment && !this.frozen) pat = T.ratchet(T.fragment(pat), rng, 0.5);
    const snare = bus.snare ? new Set(bus.snare.onsets) : new Set();
    const bassOn = bus.bass ? new Set(bus.bass.onsets) : new Set();
    const notes = [];
    pat.lanes.n.forEach((c, s) => {
      if (!c) return;
      if (!this.frozen) {
        if (this.relation === 'gaps' && snare.has(s)) return;
        if (this.relation === 'counter' && bassOn.has(s) && s % 4 !== 0) return;
      }
      if (this.level === 1 && s % 2 === 1 && !rng.chance(0.5)) return;
      const r = c.r || 1;
      let n = pitchFor(ctx, c, this.oct, pat.follow);
      // harmonic guard: key-locked riffs that clash with the chord on strong beats get bent to a chord tone,
      // unless the brain currently wants tension (good dissonance).
      if (pat.follow === 'key' && s % 4 === 0 && pitchRelation(ctx.key, ctx.chord, n) !== 'chord' && ctx.tension < 0.55 + ctx.macros.harmony * 0.3) n = nearestChordTone(ctx.key, ctx.chord, n);
      n = fold(n + (this.octShift || 0), 50, 84);
      let v = c.v ?? 0.85; let l = c.l || 1; const art = this.artic || 'normal';
      if (this.relation === 'respond' && snare.has(s)) v = Math.min(1, v + 0.15);
      // articulation: the same notes, a different touch
      if (art === 'staccato') l = Math.min(l, 0.45); else if (art === 'legato') { let nx = s + 1; while (nx < 16 && !pat.lanes.n[nx]) nx++; l = Math.max(l, (nx - s) * 0.95); } else if (art === 'accent') v = s % 4 === 0 || c.a ? 1 : v * 0.7;
      for (let k = 0; k < r; k++) notes.push({ s: s + k / r, n, v: v * (1 - k * 0.1), l: l / r, a: c.a || art === 'accent' && s % 4 === 0 ? 1 : 0 });
    });
    return f.gap ? notes.filter((n) => n.s < f.gap) : notes;
  }
}

class StabAgent extends Agent {
  motifKind() { return 'stab'; }
  defaultStyle() { return null; }
  generate(rng, ctx, style) { return compose('stab', rng, ctx, style) || genStab(rng, style || rng.pick(['offbeat', 'syncop', 'push', 'house', 'charleston', 'sparse'])); }
  render(ctx) {
    if (!this.playing || !this.pattern) return [];
    const { rng, bus } = ctx;
    const riff = bus.riff && bus.riff.level === 2 ? new Set(bus.riff.onsets) : null;
    const notes = [];
    const seventh = ctx.chord.seventh || ctx.macros.harmony > 0.6;
    if (!this.voicing || (ctx.barInSection === 0 && rng.chance(0.3))) this.voicing = rng.weighted({ triad: 1, seventh: 0.6 + ctx.macros.harmony, inv1: 0.7, inv2: 0.6, power: 0.5 + ctx.macros.aggression * 0.5, spread: 0.5, cluster: 0.2 + ctx.tension * 0.4 });
    const VO = { triad: [0, 2, 4], seventh: [0, 2, 4, 6], inv1: [2, 4, 7], inv2: [4, 7, 9], power: [0, 4, 7], spread: [0, 4, 9, 13], cluster: [0, 1, 2, 4] };
    let voicing = seventh && this.voicing === 'triad' ? VO.seventh : VO[this.voicing];
    if (ctx.barInPhrase === ctx.phraseLen - 1 && rng.chance(0.5)) voicing = voicing.slice(-2); // fragment the chord at phrase ends
    // STAB MODES (chosen per section by the brain): DISCO chops · PUNCT punctuation · RESPOND in the riff's gaps · REPEAT distorted repetitions
    const mode = this.mode || 'disco'; const riffAll = bus.riff ? new Set(bus.riff.onsets) : new Set();
    let cells = []; this.pattern.lanes.n.forEach((c, s) => { if (c) cells.push({ s, c }); });
    if (mode === 'disco' && cells.length < 3) for (const s of [2, 6, 10, 14]) if (!cells.some((x) => x.s === s)) cells.push({ s, c: { d: 0, v: 0.8, l: 1 } });
    if (mode === 'punct') cells = ctx.barInPhrase % 2 === 0 ? [{ s: 0, c: { ...(cells[0] ? cells[0].c : {}), d: cells[0] ? cells[0].c.d : 0, v: 0.95, l: 1 } }] : [{ s: 14, c: { d: 0, v: 0.9, l: 1 } }];
    if (mode === 'respond') cells = cells.filter((x) => !riffAll.has(x.s)).concat(riffAll.size && cells.every((x) => riffAll.has(x.s)) ? [{ s: 15, c: { d: 0, v: 0.8, l: 1 } }] : []);
    cells.sort((a, b) => a.s - b.s);
    const used = new Set(cells.map((x) => x.s));
    for (const cell of cells) {
      let { s } = cell; const { c } = cell;
      if (riff && this.relation === 'complement' && !['respond', 'disco', 'punct'].includes(mode) && riff.has(s) && (s % 4 === 0 || riff.size < 8)) { // answer the riff instead of disappearing
        const alt = [s + 2, s + 1, s - 1].find((x) => x >= 0 && x < 16 && !riff.has(x) && !used.has(x)); if (alt === undefined) continue; used.add(alt); s = alt;
      }
      const len = mode === 'disco' ? Math.min(c.l || 1, 0.55) : mode === 'punct' ? 0.5 : c.l || 1;
      const reps = mode === 'repeat' && ctx.barInPhrase >= ctx.phraseLen - 2 ? 3 : 1;
      for (let k = 0; k < reps; k++) for (const t of voicing) notes.push({ s: s + k / 3, n: degreeToMidi(ctx.key, ctx.chord.deg + c.d + t, this.oct + (c.o || 0)), v: (c.v ?? 0.85) * (mode === 'disco' ? 0.88 : 0.8) * (1 - k * 0.12), l: len / reps });
    }
    if (this.relation === 'push' && rng.chance(0.4)) for (const t of voicing) notes.push({ s: 15, n: degreeToMidi(ctx.key, (ctx.nextChord || ctx.chord).deg + t, this.oct), v: 0.7, l: 1 });
    return ctx.flags.gap ? notes.filter((n) => n.s < ctx.flags.gap) : notes;
  }
}

class LeadAgent extends Agent {
  motifKind() { return 'lead'; }
  defaultStyle() { return 'hook'; }
  generate(rng, ctx) { return compose('lead', rng, ctx) || genLead(rng, ctx.P); }
  render(ctx) {
    if (!this.playing || !this.pattern) return [];
    const { bus } = ctx;
    const half = Math.floor(ctx.barInPhrase % (this.pattern.len / 16));
    const lane = this.pattern.lanes.n.slice(half * 16, half * 16 + 16);
    // call & response with the riff: when the riff leads, the lead answers in alternate bar pairs
    if (this.relation === 'answer' && bus.riff && bus.riff.level === 2 && Math.floor(ctx.barInPhrase / 2) % 2 === 0 && !this.frozen) return [];
    const notes = [];
    lane.forEach((c, s) => { if (c) notes.push({ s, n: fold(pitchFor(ctx, c, this.oct + (this.relation === 'unison' ? 0 : 1), 'chord'), 60, 88), v: c.v ?? 0.8, l: c.l || 1, sl: c.s ? 1 : 0 }); });
    if (this.level === 1) return notes.filter((n) => n.s % 4 === 0);
    return ctx.flags.gap ? notes.filter((n) => n.s < ctx.flags.gap) : notes;
  }
}

class AtmosAgent extends Agent {
  defaultStyle() { return 'drone'; }
  generate() { return genPad(); }
  render(ctx) {
    if (!this.playing) return [];
    // only articulate when the chord changes (or at phrase start) — pads breathe
    const changed = !ctx.prevChord || ctx.prevChord.deg !== ctx.chord.deg || ctx.barInPhrase === 0;
    if (!changed) return [];
    let len = 16; for (let b = 1; b < 8; b++) { const c = ctx.chordAt(b); if (c.deg !== ctx.chord.deg) break; len += 16; }
    const tones = this.relation === 'shimmer' ? [0, 4, 7, 9] : ctx.chord.seventh ? [0, 2, 4, 6] : [0, 2, 4, 7];
    const notes = tones.map((t) => ({ s: 0, n: degreeToMidi(ctx.key, ctx.chord.deg + t, this.oct + (t >= 7 ? 0 : 0)), v: this.level === 2 ? 0.75 : this.carpet ? 0.42 : 0.5, l: Math.min(len, 64) }));
    if (this.relation === 'swell') notes.forEach((n) => { n.a = 1; });
    return notes;
  }
}

class NoiseAgent extends Agent {
  defaultStyle() { return 'tex'; }
  generate(rng, ctx) {
    const lanes = { burst: emptyLane(STEPS), crackle: emptyLane(STEPS), glitch: emptyLane(STEPS) };
    for (const s of rng.shuffle([2, 6, 10, 14, 3, 7, 11, 15]).slice(0, rng.int(1, 4))) lanes.burst[s] = { v: 0.6 + rng.next() * 0.3, p: 0.8, r: 1 };
    for (let s = 0; s < 16; s++) if (rng.chance(0.18)) lanes.crackle[s] = { v: 0.5, p: 0.6, r: rng.chance(0.3) ? 3 : 1 };
    for (const s of rng.shuffle([5, 9, 13, 15]).slice(0, rng.int(0, 2))) lanes.glitch[s] = { v: 0.7, p: 0.7, r: rng.int(1, 4) };
    return { len: STEPS, lanes };
  }
  // INDUSTRIAL PERCUSSION: a fixed (per section) metal pattern placed in the holes of the kick and snare — a real part, it repeats
  percPattern(ctx) {
    if (this.rolePat && this.rolePat.sec === ctx.section.id) return this.rolePat.steps;
    const r = ctx.rng; const kick = new Set((ctx.bus.kick && ctx.bus.kick.onsets) || [0, 4, 8, 12]); const sn = new Set((ctx.bus.snare && ctx.bus.snare.onsets) || [4, 12]);
    const free = [...Array(16).keys()].filter((s) => !kick.has(s) && !sn.has(s));
    const n = r.int(3, ctx.energy > 0.7 ? 7 : 5); const pick = r.shuffle(free).slice(0, n).sort((a, b) => a - b);
    const steps = pick.map((s, i) => ({ s, v: i === 0 || s % 4 === 3 ? 0.9 : 0.55 + r.next() * 0.2, rat: r.chance(0.15) ? 2 : 1 }));
    this.rolePat = { sec: ctx.section.id, steps }; return steps;
  }
  render(ctx) {
    if (!this.playing) return [];
    const { rng, flags: f } = ctx; const L = this.pattern ? this.pattern.lanes : null; const role = this.role || 'atmos';
    const notes = [];
    const amount = clamp(ctx.macros.noise * 0.7 + ctx.P.noiseLove * 0.3, 0, 1);
    const root = 48 + ((ctx.key.root + [0, 2, 3, 5, 7, 8, 10][((ctx.chord.deg % 7) + 7) % 7]) % 12);
    if (role === 'perc') { // industrial percussion: a part, not decoration
      for (const h of this.percPattern(ctx)) for (let k = 0; k < h.rat; k++) notes.push({ s: h.s + k / h.rat, n: NOISE_N.iron, v: h.v * (1 - k * 0.2), l: 1 });
      if (ctx.barInPhrase === ctx.phraseLen - 1) notes.push({ s: 14, n: NOISE_N.glitch, v: 0.7, l: 2 });
    } else if (role === 'counter') { // noise counter-rhythm: it speaks exactly where the riff is silent
      const riff = new Set((ctx.bus.riff && ctx.bus.riff.onsets) || []); const kick = new Set((ctx.bus.kick && ctx.bus.kick.onsets) || []);
      const holes = [...Array(16).keys()].filter((s) => !riff.has(s) && !kick.has(s) && s % 2 === 1);
      for (const s of holes.slice(0, ctx.energy > 0.7 ? 6 : 4)) notes.push({ s, n: s % 4 === 3 ? NOISE_N.glitch : NOISE_N.burst, v: 0.62 + (s % 4 === 3 ? 0.2 : 0), l: 1 });
    } else if (role === 'texture') { // the riff turned into resonant noise: same rhythm, same pitches, other matter
      const src = (ctx.bus.riff && ctx.bus.riff.notes && ctx.bus.riff.notes.length ? ctx.bus.riff.notes : (ctx.bus.stab && ctx.bus.stab.notes) || []);
      const seen = new Set();
      for (const n of src) { const s = Math.floor(n.s); if (seen.has(s)) continue; seen.add(s); notes.push({ s: n.s, n: NOISE_N.pitched, v: clamp(n.v * 0.85, 0.3, 0.95), l: Math.max(0.5, n.l || 1), root: n.n + (rng.chance(0.3) ? 12 : 0) }); }
      if (!notes.length) for (const s of [2, 6, 10, 14]) notes.push({ s, n: NOISE_N.pitched, v: 0.6, l: 1, root: root + 12 });
    } else if (role === 'harmonic') { // harmonic distortion: tuned feedback on the chord root, a crushed fifth above it
      if (ctx.barInSection % 2 === 0 || (ctx.prevChord && ctx.prevChord.deg !== ctx.chord.deg)) notes.push({ s: 0, n: NOISE_N.feedback, v: 0.5, l: 8, root });
      notes.push({ s: 8, n: NOISE_N.pitched, v: 0.55, l: 2, root: root + 19 }, { s: 12, n: NOISE_N.pitched, v: 0.45, l: 1, root: root + 12 });
    } else if (role === 'feedback') { // controlled feedback: bursts thrown into a delay whose feedback the brain swells
      for (const s of [6, 14]) notes.push({ s, n: NOISE_N.burst, v: 0.6, l: 1 });
      if (ctx.barInPhrase === ctx.phraseLen - 1) notes.push({ s: 12, n: NOISE_N.grains, v: 0.5, l: 4 });
    } else if (role === 'contour') { // the main theme's rhythm, played by industrial metal: the motif reinterpreted as noise
      const steps = this.contour || [0, 3, 6, 10]; for (const c of steps) notes.push({ s: c.s ?? c, n: NOISE_N.iron, v: c.v ?? 0.7, l: 1 });
    } else if (role === 'replace') { // hats and snare handed over to noise: done by the brain's arbitration (see Brain.arbitrate)
      if (ctx.barInPhrase === ctx.phraseLen - 1) notes.push({ s: 12, n: NOISE_N.chop, v: 0.75, l: 4, a: 1 });
    } else if (role === 'minimal') { // a noisy passage suddenly reduced to almost nothing
      if (ctx.barInSection % 4 === 0) notes.push({ s: 0, n: NOISE_N.feedback, v: 0.3, l: 16, root });
    } else if (L && this.relation !== 'silence') { // atmos: the old decorative layer + harmonic feedback textures
      const ps = (0.15 + amount * 0.6) * (this.level === 2 ? 1 : 0.45) * (this.relation === 'burst' ? 1.3 : 0.7);
      notes.push(...this.cellsToNotes(L.burst, NOISE_N.burst, ctx, { probScale: ps }));
      notes.push(...this.cellsToNotes(L.crackle, NOISE_N.crackle, ctx, { probScale: ps * 0.35, velScale: 0.5 }));
      notes.push(...this.cellsToNotes(L.glitch, NOISE_N.glitch, ctx, { probScale: ps * ctx.macros.chaos * 0.8, velScale: 0.7 }));
      if ((f.sectionStart && ['BREAKDOWN', 'TENSION', 'INTRO', 'DEVELOPMENT'].includes(ctx.section.type)) || (ctx.prevChord && ctx.prevChord.deg !== ctx.chord.deg && rng.chance(amount * 0.35))) notes.push({ s: 0, n: NOISE_N.feedback, v: 0.4, l: 16, root });
      if (ctx.section.type === 'TENSION' && rng.chance(0.25 + amount * 0.3)) notes.push({ s: rng.pick([4, 8, 12]), n: NOISE_N.grains, v: 0.55, l: 4 });
    }
    // structural duties ONLY when the plan gives noise a structural job (takeover, or a cut transition) — no automatic decoration
    if (!f.noiseDuties) return f.gap ? notes.filter((n) => n.s < f.gap) : notes;
    if (f.sectionEnd && rng.chance(0.55 + amount * 0.3)) notes.push({ s: 12, n: NOISE_N.chop, v: 0.75, l: 4, a: rng.chance(0.5) ? 1 : 0 });
    else if (f.sectionEnd || (f.fill && rng.chance(0.3))) notes.push({ s: 8, n: NOISE_N.sweep, v: 0.35 + amount * 0.3, l: 8 });
    if (['BUILD', 'TENSION'].includes(ctx.section.type) && role !== 'minimal' && this.level > 0 && ctx.barInSection % 2 === 0) notes.push({ s: 0, n: NOISE_N.gated, v: 0.35 + amount * 0.3, l: 16 });
    if (f.noiseWall !== undefined) notes.push({ s: 0, n: NOISE_N.gated, v: 0.4 + f.noiseWall * 0.5, l: 16 }, { s: 8, n: NOISE_N.burst, v: 0.5 + f.noiseWall * 0.4, l: 8 });
    if (f.sectionStart && ctx.section.type !== 'BREAKDOWN' && role !== 'minimal') notes.push({ s: 0, n: NOISE_N.metal, v: 0.8, l: 4 });
    return f.gap ? notes.filter((n) => n.s < f.gap) : notes;
  }
}

class FxAgent extends Agent {
  defaultStyle() { return 'fx'; }
  render(ctx) {
    if (!this.enabled) return [];
    const { flags: f, rng } = ctx; const notes = [];
    const v = this.relation === 'minimal' ? 0.55 : 0.85;
    if (f.riser) notes.push({ s: 0, n: FX_N.riser, v, l: f.riser * 16 });
    if (f.impact) notes.push({ s: 0, n: FX_N.impact, v: 1, l: 32 });
    if (f.downlifter) notes.push({ s: 0, n: FX_N.down, v, l: 32 });
    if (f.reverse) notes.push({ s: 8, n: FX_N.reverse, v: v * 0.9, l: 8 });
    if (!f.noDeco && (this.relation === 'destroy' || ctx.macros.chaos > 0.6) && rng.chance(0.08 + ctx.macros.chaos * 0.15)) notes.push({ s: rng.pick([3, 7, 11, 15]), n: FX_N.zap, v: 0.7, l: 1 });
    return notes;
  }
}

export function createAgents() {
  const classes = { kick: KickAgent, snare: SnareAgent, hat: HatAgent, bass: BassAgent, acid: AcidAgent, riff: RiffAgent, stab: StabAgent, noise: NoiseAgent, atmos: AtmosAgent, fx: FxAgent, lead: LeadAgent };
  const out = {};
  for (const def of AGENT_DEFS) out[def.id] = new classes[def.id](def);
  return out;
}

// Render order = dependency order of the conversation between agents.
export const RENDER_ORDER = ['kick', 'snare', 'hat', 'bass', 'acid', 'riff', 'stab', 'lead', 'atmos', 'noise', 'fx'];
export { fingerprint };
