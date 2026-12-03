// LEVEL 2 — COMPOSITION DIRECTOR. Decides what happens, when, and why.
import { clamp } from './rng.js';
import { T } from './patterns.js';
import { AGENT_IDS } from './agents.js';
import { SPACE } from '../tuning.js';

export const SECTIONS = {
  INTRO: { energy: [0.2, 0.45], len: { 8: 0.4, 16: 1, 32: 0.3 }, purpose: 'establish rhythmic identity' },
  GROOVE: { energy: [0.45, 0.7], len: { 16: 0.6, 32: 1 }, purpose: 'lock the groove' },
  DEVELOPMENT: { energy: [0.5, 0.75], len: { 16: 0.7, 32: 1 }, purpose: 'introduce new motifs and layers' },
  BUILD: { energy: [0.55, 0.85], len: { 4: 0.1, 8: 1, 16: 0.5 }, purpose: 'prepare the release' },
  TENSION: { energy: [0.55, 0.85], len: { 8: 1, 16: 0.6 }, purpose: 'reduce predictability' },
  DROP: { energy: [0.82, 1], len: { 16: 0.7, 32: 1 }, purpose: 'release the tension' },
  BREAKDOWN: { energy: [0.15, 0.4], len: { 8: 0.7, 16: 1 }, purpose: 'expose harmony and texture' },
  RELEASE: { energy: [0.7, 0.95], len: { 16: 0.8, 32: 1 }, purpose: 'restore force with variations' },
  VALLEY: { energy: [0.3, 0.5], len: { 16: 1, 32: 0.4 }, purpose: 'breathe' },
  BURST: { energy: [0.85, 1], len: { 4: 1, 8: 0.5 }, purpose: 'controlled destruction' },
};
export const SECTION_TYPES = Object.keys(SECTIONS);

const GRAPH = {
  INTRO: { GROOVE: 0.6, BUILD: 0.3, DEVELOPMENT: 0.15 },
  GROOVE: { DEVELOPMENT: 0.35, BUILD: 0.25, TENSION: 0.15, BREAKDOWN: 0.15, GROOVE: 0.06, BURST: 0.04 },
  DEVELOPMENT: { BUILD: 0.3, TENSION: 0.25, BREAKDOWN: 0.2, GROOVE: 0.12, DEVELOPMENT: 0.06, BURST: 0.05 },
  BUILD: { DROP: 0.85, BREAKDOWN: 0.1, BURST: 0.05 },
  TENSION: { DROP: 0.45, BUILD: 0.3, BREAKDOWN: 0.2, BURST: 0.08 },
  BREAKDOWN: { BUILD: 0.6, RELEASE: 0.2, VALLEY: 0.12, TENSION: 0.08 },
  DROP: { DEVELOPMENT: 0.3, GROOVE: 0.15, RELEASE: 0.15, BREAKDOWN: 0.2, TENSION: 0.1, VALLEY: 0.08, BURST: 0.04 },
  RELEASE: { GROOVE: 0.3, DEVELOPMENT: 0.3, VALLEY: 0.2, BREAKDOWN: 0.15, TENSION: 0.05 },
  VALLEY: { BUILD: 0.35, DEVELOPMENT: 0.3, GROOVE: 0.2, TENSION: 0.15 },
  BURST: { BREAKDOWN: 0.35, DROP: 0.25, VALLEY: 0.25, GROOVE: 0.15 },
};
const PREPARES_DROP = new Set(['BUILD', 'TENSION', 'BREAKDOWN', 'BURST']);

// presence per section type: kick snare hat bass acid riff stab noise atmos fx lead
const PRESENCE = {
  INTRO: [0.95, 0.3, 0.75, 0.4, 0.25, 0.2, 0.2, 0.4, 0.85, 0.5, 0.05],
  GROOVE: [1, 0.9, 0.95, 0.95, 0.35, 0.6, 0.45, 0.35, 0.35, 0.4, 0.06],
  DEVELOPMENT: [1, 0.9, 0.95, 0.9, 0.5, 0.6, 0.5, 0.45, 0.4, 0.5, 0.4],
  BUILD: [0.75, 1, 1, 0.6, 0.45, 0.55, 0.4, 0.7, 0.5, 1, 0.05],
  TENSION: [0.85, 0.8, 0.9, 0.7, 0.7, 0.5, 0.35, 0.75, 0.5, 0.7, 0.05],
  DROP: [1, 1, 1, 1, 0.45, 0.9, 0.6, 0.6, 0.25, 1, 0.4],
  BREAKDOWN: [0.08, 0.25, 0.4, 0.35, 0.35, 0.3, 0.6, 0.5, 1, 0.8, 0.5],
  RELEASE: [1, 1, 1, 1, 0.5, 0.75, 0.6, 0.5, 0.35, 0.8, 0.55],
  VALLEY: [0.9, 0.6, 0.85, 0.8, 0.3, 0.3, 0.35, 0.3, 0.6, 0.3, 0.05],
  BURST: [0.9, 1, 1, 0.8, 0.4, 0.5, 0.3, 1, 0.2, 1, 0],
};
const CORE = new Set(['kick', 'snare', 'hat', 'bass']);
const FG_CANDIDATES = ['riff', 'acid', 'stab', 'lead', 'bass', 'noise', 'atmos'];

export class Director {
  constructor(brain) {
    this.brain = brain;
    this.section = null; this.queue = []; this.scheduled = []; this.forced = null; this.sectionCount = 0;
    this.focus = null; this.lastFocusChange = 0; this.strategy = 'waking up';
  }

  // ---------------- planning
  chooseLength(type, rng) {
    const P = this.brain.P; const opts = SECTIONS[type].len; const w = {};
    for (const [l, base] of Object.entries(opts)) w[l] = base * (P.sectionLen[l] ?? 0.5) + 0.02;
    let len = Number(rng.weighted(w));
    if (this.brain.mode === 'chaos' && rng.chance(0.3)) len = Math.max(4, len / 2);
    return len;
  }

  chooseNextType(prev, rng) {
    const b = this.brain; const P = b.P; const mem = b.memory; const T_ = mem.identity.tendencies;
    if (this.forced) { const f = this.forced; this.forced = null; return { type: f, why: 'human override' }; }
    const graph = GRAPH[prev] || GRAPH.GROOVE;
    const target = b.intel.targetEnergy(b.bar + (this.section ? this.section.len : 0));
    const signals = new Set(b.evaluator.lastSignals.map((s) => s.kind));
    const recent = [...mem.lastSections(3).map((s) => s.type), ...[this.section, ...this.queue].filter(Boolean).map((s) => s.type)].slice(-3);
    const w = {}; const reasons = {};
    for (const [t, base] of Object.entries(graph)) {
      let x = base * (P.sectionBias[t] ?? 1);
      const [lo, hi] = SECTIONS[t].energy; const mid = (lo + hi) / 2;
      x *= 0.35 + Math.exp(-((mid - target) ** 2) / 0.06);
      if (recent.includes(t) && t !== 'DROP') x *= 0.55;
      // ANTI-FORMULA: the drop is the strongest habit — every recent drop makes the next one less likely
      if (t === 'DROP' || t === 'RELEASE' || t === 'BUILD') { const last6 = [...mem.lastSections(5).map((s) => s.type), ...[this.section, ...this.queue].filter(Boolean).map((s) => s.type)].slice(-6); const nd = last6.filter((y) => y === 'DROP' || y === 'RELEASE').length; if (nd) x *= Math.pow(t === 'DROP' ? 0.5 : t === 'BUILD' ? 0.6 : 0.7, nd); }
      if (t === 'BREAKDOWN') { const planned = [this.section, ...this.queue].filter(Boolean).filter((x) => x.type === 'BREAKDOWN').map((x) => x.start); const at = this.queue.length ? this.queue[this.queue.length - 1].start + this.queue[this.queue.length - 1].len : b.bar; const since = planned.length ? at - Math.max(...planned) : mem.barsSince('BREAKDOWN', at); x *= since < 64 ? 0.08 : since < 128 ? 0.5 + T_.breakdownLove * 0.5 : 1 + T_.breakdownLove * 0.6 + P.breakdownLove * 0.4; if (signals.has('plateau')) { x *= 3; reasons[t] = 'energy plateau detected'; } }
      if ((t === 'BUILD' || t === 'TENSION') && signals.has('lowLong')) { x *= 2.5; reasons[t] = 'energy has been low for too long'; }
      if (signals.has('stale') && ['TENSION', 'BREAKDOWN', 'BURST', 'DEVELOPMENT'].includes(t)) { x *= 1.8; reasons[t] = 'groove became predictable'; }
      if (t === 'BURST') x *= 0.3 + b.chaos() * 1.5 + T_.interruptions * 0.5;
      w[t] = Math.max(0.001, x);
    }
    let type = rng.weighted(w);
    let why = reasons[type] || `energy target ${target.toFixed(2)}`;
    // surprise itself: occasionally take the road less travelled
    if (rng.chance(0.04 + b.chaos() * 0.12)) {
      const others = Object.entries(w).filter(([t]) => t !== type).map(([t, x]) => [t, Math.sqrt(x)]);
      const alt = others.length ? rng.weighted(others) : null;
      if (alt) { why = `surprising myself (${type} expected)`; type = alt; }
    }
    return { type, why };
  }

  planSection(prev, startBar, rng) {
    const { type, why } = this.chooseNextType(prev, rng); const AF = this.brain.anti;
    const mk = (r, start) => { const sec = this.makeSection(r.type, start, r.len || this.chooseLength(r.type, rng), r.why); if (r.anti) sec.anti = r.anti; if (r.noiseRole) sec.noiseRole = r.noiseRole; if (r.fgHint) sec.fgHint = r.fgHint; if (AF) AF.noteLength(sec.len); return sec; };
    // a good drop is a prepared drop
    // heading toward a BUILD from a section that does not prepare anything = heading toward a drop: choose HOW to enter it
    if (type === 'BUILD' && !PREPARES_DROP.has(prev) && why !== 'human override' && AF) {
      const entry = AF.pickDropEntry(prev, rng);
      if (entry === 'abrupt' || entry === 'afterSilence') { const d = mk({ type: 'DROP', why: entry === 'abrupt' ? 'an abrupt drop, no preparation' : 'a drop after a bar of silence' }, startBar); d.entry = entry; AF.note(prev, { type: 'DROP' }); return [d]; }
      if (entry === 'incompleteBuild') { const build = mk({ type: 'BUILD', why: 'a build that will be cut short', len: 2 }, startBar); build.entry = 'incomplete'; AF.note(prev, { type: 'BUILD' }); const d = mk({ type: 'DROP', why: 'the drop arrives early' }, startBar + 2); d.entry = 'early'; AF.note('BUILD', { type: 'DROP' }); return [build, d]; }
      if (entry === 'falseDrop') { const len = rng.chance(0.5) ? 8 : 4; const build = mk({ type: 'BUILD', why: 'a build toward a false drop' }, startBar); const fake = mk({ type: 'VALLEY', why: 'false drop — the expected impact never comes', len: 4 }, startBar + build.len); fake.anti = 'falseDrop'; fake.entry = 'false'; const d = mk({ type: 'DROP', why: 'the real drop, after the false one' }, startBar + build.len + 4); d.entry = 'afterFalse'; AF.note(prev, { type: 'BUILD' }); return [build, fake, d]; }
      // prepared: a normal BUILD; what follows it is still reviewed by the anti-formula layer
    }
    if (type === 'DROP' && !PREPARES_DROP.has(prev) && why !== 'human override') {
      // the drop is not forced to be prepared any more: the director chooses HOW to enter it (prepared is one option)
      const entry = AF ? AF.pickDropEntry(prev, rng) : 'prepared';
      if (entry === 'abrupt' || entry === 'afterSilence') { const d = mk({ type: 'DROP', why: entry === 'abrupt' ? 'an abrupt drop, no preparation' : 'a drop after a bar of silence' }, startBar); d.entry = entry; if (AF) AF.note(prev, { type: 'DROP' }); return [d]; }
      if (entry === 'incompleteBuild') { const build = mk({ type: 'BUILD', why: 'a build that will be cut short', len: 2 }, startBar); build.entry = 'incomplete'; if (AF) AF.note(prev, { type: 'BUILD' }); const d = mk({ type: 'DROP', why: 'the drop arrives early' }, startBar + 2); d.entry = 'early'; return [build, d]; }
      const len = rng.chance(0.5) ? 8 : 4; const build = mk({ type: 'BUILD', why: entry === 'falseDrop' ? 'a build toward a false drop' : 'drop needs preparation' }, startBar); if (AF) AF.note(prev, { type: 'BUILD' });
      if (entry === 'falseDrop') { const fake = mk({ type: 'VALLEY', why: 'false drop — the expected impact never comes', len: 4 }, startBar + len); fake.anti = 'falseDrop'; fake.entry = 'false'; const d = mk({ type: 'DROP', why: 'the real drop, after the false one' }, startBar + len + 4); d.entry = 'afterFalse'; return [build, fake, d]; }
      // ANTI-FORMULA: the director checks whether BUILD → DROP has become its habit
      const r = AF ? AF.review('BUILD', { type: 'DROP', why: 'prepared release' }, startBar + len, rng) : { type: 'DROP', why: 'prepared release' };
      return [build, mk(r, startBar + len)];
    }
    const r = AF ? AF.review(prev, { type, why }, startBar, rng) : { type, why };
    return [mk(r, startBar)];
  }

  makeSection(type, start, len, why) {
    const b = this.brain; const [lo, hi] = SECTIONS[type].energy;
    const target = b.intel.targetEnergy(start);
    const energy = clamp(lo + (hi - lo) * clamp(target * 0.7 + b.macros.energy * 0.3));
    return { id: ++this.sectionCount, type, start, len, energy, why, phrase: len >= 16 ? 8 : len >= 8 ? 4 : len, orch: null, prog: null };
  }

  ensureQueue(rng) {
    const song = this.brain.form === 'song' && this.brain.song; // SONG FORM: the next sections are the parts of a song
    if (!song && !this.section && !this.queue.length) this.queue.push(this.makeSection('INTRO', this.brain.bar, this.chooseLength('INTRO', rng), 'the organism wakes up'));
    while (this.queue.length < 2) {
      const last = this.queue.length ? this.queue[this.queue.length - 1] : this.section;
      const start = last ? last.start + last.len : this.brain.bar;
      if (song && !this.forced) { this.queue.push(song.nextSection(rng, start, (t, s, l, w) => this.makeSection(t, s, l, w))); continue; }
      this.queue.push(...this.planSection(last ? last.type : 'INTRO', start, rng));
    }
  }

  clearQueue() { if (this.brain.song) this.brain.song.rewind(this.queue); this.queue = []; }
  replan(rng) { this.clearQueue(); this.ensureQueue(rng); }

  // ---------------- orchestration
  orchestrate(section, rng) {
    const b = this.brain; const P = b.P; const dens = b.macros.density; const T_ = b.memory.identity.tendencies;
    const pres = PRESENCE[section.type];
    const orch = {};
    AGENT_IDS.forEach((id, i) => {
      let p = pres[i];
      if (!CORE.has(id)) p *= 0.55 + dens * 0.8;
      if (P.focus[id] !== undefined) p *= 0.45 + P.focus[id] * 0.6;
      if (id === 'acid') p = section.acidFunc && section.acidFunc !== 'none' ? clamp(0.55 + (P.focus.acid ?? 0.4) * 0.35 + T_.acidity * 0.1, 0, 0.95) : p * 0.25; // purpose, not dice
      if (id === 'noise') p = ['perc', 'counter', 'replace', 'texture'].includes(section.noiseRolePick) ? clamp((0.3 + 0.38 * (b.space().noise ?? 1) * (0.6 + b.macros.noise)) * (P.focus.noise !== undefined ? 0.45 + P.focus.noise * 0.6 : 1), 0, 0.92) : p * (0.4 + b.macros.noise * 1.2 + T_.noiseLove * 0.3);
      orch[id] = rng.chance(clamp(p, 0, 0.98)) ? 1 : 0;
    });
    orch.fx = 1;
    for (const id of AGENT_IDS) if (!b.agents[id].enabled) orch[id] = 0; // switched-off agents take no space
    // always some harmonic body in grooves
    if (['GROOVE', 'DEVELOPMENT', 'DROP', 'RELEASE', 'VALLEY'].includes(section.type) && !orch.bass && !orch.riff && !orch.acid) orch.bass = 1;
    if (section.type === 'BREAKDOWN' && !orch.atmos && !orch.stab) orch.atmos = 1;
    // foreground choice: personality focus × novelty × presence
    const fgN = section.energy > 0.78 ? 2 : 1;
    const cands = FG_CANDIDATES.filter((id) => orch[id]);
    const fg = [];
    for (let k = 0; k < fgN && cands.length; k++) {
      const w = cands.filter((id) => !fg.includes(id)).map((id) => [id, (P.focus[id] ?? 0.4) * (this.focus === id && k === 0 ? 0.6 : 1) * (id === 'bass' ? 0.6 : 1) * (id === 'acid' ? (P.dominant === 'acid' ? 0.5 + T_.acidity : 0.3 + T_.acidity * 0.5) : 1) + 0.05]);
      if (!w.length) break;
      const pick = rng.weighted(w);
      // spectral arbitration: never two mid-band leads below high energy
      if (fg.length && ['riff', 'stab', 'lead'].includes(pick) && fg.some((x) => ['riff', 'stab', 'lead'].includes(x)) && section.energy < 0.85) continue;
      fg.push(pick);
    }
    for (const id of AGENT_IDS) orch[id] = orch[id] ? (fg.includes(id) || CORE.has(id) && section.energy > 0.5 ? 2 : 1) : 0;
    if (orch.kick && section.type === 'INTRO') orch.kick = 1;
    // SPACE BUDGET — the antidote to clutter. Count only non-drum layers.
    const SP = b.space();
    // core identity: the signature voices are present whenever the groove plays
    if (b.core && !['BREAKDOWN'].includes(section.type)) for (const id of b.core) if (b.agents[id].enabled && !orch[id] && !(section.type === 'INTRO' && ['riff', 'stab'].includes(id))) orch[id] = 1;
    if (!SP.atmosSections.includes(section.type) && !fg.includes('atmos')) orch.atmos = 0;
    const budget = SP.budgetFor(section.energy);
    const LAYER = ['bass', 'acid', 'riff', 'stab', 'lead', 'atmos', 'noise'];
    const prio = (id) => (fg.includes(id) ? 10 : 0) + (id === 'bass' ? 5 : 0) + (b.core && b.core.has(id) ? 4 : 0) + (id === 'acid' && section.acidFunc && section.acidFunc !== 'none' ? 3 : 0) + (P.focus[id] ?? 0.3) * 3 + rng.next() * 0.5;
    const percNoise = ['perc', 'counter', 'replace'].includes(section.noiseRolePick) && !(section.acidFunc && section.acidFunc !== 'none');
    let layers = LAYER.filter((id) => orch[id] && !(id === 'noise' && percNoise)).sort((a, b) => prio(b) - prio(a));
    for (const id of layers.slice(budget)) orch[id] = 0;
    layers = layers.slice(0, budget);
    // at most SPACE.maxMid mid-band voices, only one in the foreground
    const mids = layers.filter((id) => ['riff', 'stab', 'lead'].includes(id));
    for (const id of mids.slice(SP.maxMid)) orch[id] = 0;
    if (SP.midArbitration === 'strict') for (const id of mids.slice(0, SP.maxMid)) if (orch[id] === 2 && fg.indexOf(id) !== fg.findIndex((x) => ['riff', 'stab', 'lead'].includes(x))) orch[id] = 1;
    // the LEAD does not compete with a leading riff: it enters only where the context makes room for it
    if (orch.riff === 2 && orch.lead) { if (['BREAKDOWN', 'RELEASE', 'DEVELOPMENT', 'VALLEY'].includes(section.type)) orch.lead = 1; else orch.lead = 0; }
    // a micro event that grew into this section puts its agent in front
    if (section.fgHint && b.agents[section.fgHint] && b.agents[section.fgHint].enabled) { orch[section.fgHint] = 2; fg.unshift(section.fgHint); fg.splice(2); }
    // acid and bass never both lead the low end
    if (orch.acid === 2 && orch.bass === 2) orch[fg[0] === 'acid' ? 'bass' : 'acid'] = 1;
    return { levels: orch, fg };
  }

  styleChoices(section, rng) {
    const P = this.brain.P; const t = section.type; const out = {};
    const A = this.brain.agents; const keep = (id, s) => (['BREAKDOWN', 'TENSION', 'BURST'].includes(t) || !A[id].style || rng.chance(0.3) ? s : A[id].style);
    let ks = rng.weighted(P.kickStyles);
    if (t === 'BREAKDOWN') ks = rng.chance(0.6) ? 'half' : ks;
    if (t === 'TENSION' && rng.chance(0.5)) ks = 'broken';
    if (['DROP', 'RELEASE', 'BUILD', 'GROOVE'].includes(t) && ks === 'half') ks = 'four';
    out.kick = keep('kick', ks);
    out.snare = t === 'BREAKDOWN' ? 'half' : 'back';
    let hs = rng.weighted(P.hatStyles);
    if (t === 'DROP' && hs === 'swing') hs = 'sixteen';
    out.hat = keep('hat', hs); out.snare = keep('snare', out.snare);
    return out;
  }

  // ---------------- per-bar flags & automation
  flagsFor(section, barInSection, next, rng) {
    const b = this.brain; const len = section.len; const phrase = section.phrase;
    const barInPhrase = barInSection % phrase; const last = barInSection === len - 1;
    const progress = barInSection / len;
    const f = { sectionStart: barInSection === 0, sectionEnd: last, fill: barInPhrase === phrase - 1 && !last, bigFill: last };
    if (last) f.fill = true;
    const t = section.type;
    if (t === 'BUILD') { f.snareRoll = Math.max(0.01, progress + 1 / len); if (barInSection === 0) f.riser = len; if (progress >= 0.75) f.tensionFragment = true; if (last && rng.chance(0.5)) f.kickRoll = 2; }
    if (t === 'TENSION' && barInSection === len - 4) f.riser = 4;
    if (t === 'TENSION' && progress > 0.6) f.tensionFragment = rng.chance(0.5);
    if (f.sectionStart && ['DROP', 'RELEASE', 'BURST'].includes(t) && section.entry !== 'abrupt') f.impact = true;
    if (f.sectionStart && (t === 'BREAKDOWN' || t === 'VALLEY') && b.evaluator.actualEnergy > 0.55) f.downlifter = true;
    if (last && next && next.type !== 'BUILD') f.reverse = rng.chance(0.6);
    // contrasting silence before a release
    const T_ = b.memory.identity.tendencies;
    if (last && next && next.entry === 'afterSilence') { this.silencePrepFor = next.id; f.gap = 1; f.fill = false; f.bigFill = false; f.reverse = false; return f; }
    if (last && next && (next.entry === 'abrupt' || next.entry === 'early')) { f.fill = false; f.bigFill = false; f.reverse = false; return f; }
    if (last && next && ['DROP', 'RELEASE', 'BURST'].includes(next.type) && rng.chance(0.45 + T_.interruptions * 0.4 + b.P.abruptness * 0.2)) f.gap = rng.pick([12, 12, 14, 8]);
    if (b.mode === 'chaos' && rng.chance(0.06)) f.gap = rng.pick([10, 12, 14]);
    return f;
  }

  automationFor(section, barInSection, rng) {
    const b = this.brain; const t = section.type; const len = section.len; const out = [];
    const userFilter = b.bar - (b.userTouched['m.filter'] ?? -999) < 16;
    if (barInSection === 0) {
      if (!userFilter) {
        if (t === 'BUILD') { out.push({ s: 0, key: 'auto.filter', to: 0, dur: 0 }, { s: 0, key: 'auto.filter', to: 0.3 + rng.next() * 0.3, dur: len * 16 }); }
        else if (t === 'INTRO') { out.push({ s: 0, key: 'auto.filter', to: -0.55, dur: 0 }, { s: 0, key: 'auto.filter', to: 0, dur: len * 16 }); }
        else if (t === 'BREAKDOWN') { out.push({ s: 0, key: 'auto.filter', to: -0.3 - rng.next() * 0.2, dur: 32 }); }
        else out.push({ s: 0, key: 'auto.filter', to: 0, dur: 0 });
      }
      out.push({ s: 0, key: 'auto.reverb', to: t === 'BREAKDOWN' ? 0.48 : t === 'INTRO' ? 0.32 : t === 'BUILD' ? 0.26 : 0.1, dur: t === 'DROP' ? 0 : 16 });
      out.push({ s: 0, key: 'auto.drive', to: { DROP: 0.35, BURST: 0.6, TENSION: 0.25, RELEASE: 0.3, BUILD: 0.15 }[t] ?? 0, dur: t === 'BUILD' ? len * 16 : 0 });
      // the master noise bed used to fog every atmosphere: now only the noise personality (or the DRUM NOISE option) gets it, and only as a build/burst lift
      const fog = (b.P.dominant === 'noise' || b.drumNoise) ? ({ BUILD: 0.35, TENSION: 0.3, BURST: 0.5, BREAKDOWN: 0.15 }[t] ?? 0.04) : ({ BUILD: 0.06, BURST: 0.08 }[t] ?? 0);
      out.push({ s: 0, key: 'auto.noise', to: fog, dur: t === 'BUILD' ? len * 16 : 8 });
      // dynamic narrative: quiet sections are really quieter, releases hit harder
      const lvl = { BREAKDOWN: -5.5, INTRO: -3.5, VALLEY: -2.5, GROOVE: -1.2, DEVELOPMENT: -1, TENSION: -0.8, BUILD: -3, DROP: 0.6, RELEASE: 0.2, BURST: 0.8 }[t] ?? -1;
      out.push({ s: 0, key: 'auto.level', to: lvl, dur: t === 'BUILD' ? 0 : t === 'INTRO' || t === 'BREAKDOWN' ? 16 : 0 });
      if (t === 'BUILD') out.push({ s: 0, key: 'auto.level', to: -0.5, dur: len * 16 });
      // timbral narrative: drops open the riff & stabs, breakdowns close them
      const bright = { DROP: 0.22, RELEASE: 0.15, BURST: 0.3, BREAKDOWN: -0.15, INTRO: -0.1, VALLEY: -0.05 }[t] ?? 0;
      for (const ag of ['riff', 'stab', 'lead']) out.push({ s: 0, key: `${ag}.acut`, to: bright, dur: t === 'BUILD' ? 0 : 8 });
      if (t === 'BUILD') for (const ag of ['riff', 'stab']) out.push({ s: 0, key: `${ag}.acut`, to: -0.2, dur: 0 }, { s: 0, key: `${ag}.acut`, to: 0.25, dur: len * 16 });
      out.push({ s: 0, key: 'auto.delay', to: { BREAKDOWN: 0.45, VALLEY: 0.3, INTRO: 0.3, TENSION: 0.25 }[t] ?? 0.12, dur: 16 });
    }
    if (t === 'BREAKDOWN' && barInSection === len - 4 && !userFilter) out.push({ s: 0, key: 'auto.filter', to: 0, dur: 64 });
    return out;
  }

  // ---------------- scheduled actions (announced in advance, then executed)
  schedule(bar, action, msg) { this.scheduled.push({ bar, ...action, msg }); this.scheduled.sort((a, b) => a.bar - b.bar); if (this.scheduled.length > 24) this.scheduled.length = 24; }

  serialize() { return { section: this.section, queue: this.queue, scheduled: this.scheduled, forced: this.forced, sectionCount: this.sectionCount, focus: this.focus, strategy: this.strategy, silencePrepFor: this.silencePrepFor ?? null }; }
  restore(o) { if (o) Object.assign(this, JSON.parse(JSON.stringify(o))); }
}
export { T };
