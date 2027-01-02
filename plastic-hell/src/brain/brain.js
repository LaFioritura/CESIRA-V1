// THE MUSICAL BRAIN — glues the hierarchy together:
//   L1 GlobalIntelligence → L2 Director → L3 Agents ↔ bus → L4 Memory → (L5 Performance, see performance.js)
// It produces musical decisions (bar plans), never audio samples.
import { hash01 } from './colour.js';
import { readMask, maskParams } from './masks.js';
import { Rng, clamp } from './rng.js';
import { MODES, buildProgression, chordAtBar, chordName, keyName, NOTE_NAMES, chordRootName } from './theory.js';
import { blendPersonality, PERSONALITIES } from './personalities.js';
import { MusicalMemory } from './memory.js';
import { createAgents, AGENT_IDS, AGENT_INDEX, AGENT_DEFS, RENDER_ORDER, NOISE_N } from './agents.js';
import { Director, SECTIONS } from './director.js';
import { GlobalIntelligence, roman } from './intelligence.js';
import { Evaluator } from './evaluator.js';
import { mutate, MELODIC } from './mutation.js';
import { T, clonePattern, fingerprint, similarity, emptyLane, STEPS } from './patterns.js';
import { MIX, SPACE, MIXENG, RIG, IDENTITY, MIX_MODES, PERSONA_MIX } from '../tuning.js';
import { Performer } from './performer.js';
import { Sources } from './sources.js';
import { Obsession } from './obsession.js';
import { TensionEngine } from './tension.js';
import { applyRelation, applyInterrupt, REL_MODES } from './relations.js';
import { counterRiff } from './patterns.js';
import { AntiFormula, STRATEGIES } from './antiformula.js';
import { ConflictEngine } from './conflicts.js';
import { Negotiation } from './negotiation.js';
import { Composer } from './composer.js';
import { SongForm } from './song.js';
import { PieceForm } from './pieceform.js';
import { Governor, HOLD_BARS } from './governor.js';
import { DESIGN, MAX_PER_AGENT, MINE_MODES, cleanLibrary, cleanName, isMine, makeSound, nearMine, pickMine } from './mysounds.js';
import { colourAuto, COLOURS } from './colour.js';
import { darkLead } from './leadvoice.js';
import { bend, turn, REST } from './knobs.js';
import { SOUNDS, SOUND_COUNT, pickSound, stepSound } from '../library/sounds.js';
import { BODIES, BODY_NAMES, pickBody } from '../library/bodies.js';
import { LIBRARY_COUNT } from '../library/index.js';

export const PERC_NOISE = new Set(['perc', 'counter', 'replace']); // noise roles that are percussion, not a melodic layer
export const BRAIN_MACROS = ['energy', 'chaos', 'density', 'aggression', 'harmony', 'evolution', 'repetition', 'contamination', 'noise'];
export const SOUND_MACROS = ['distortion', 'saturation', 'crush', 'filter', 'resonance', 'feedback', 'width', 'chaos', 'pressure', 'noise'];
export const TIMBRE = Object.fromEntries(Object.entries(SOUNDS).map(([a, list]) => [a, { ...list[0].params }]));


export const formOf = (f) => (f === 'song' || f === 'piece' ? f : 'flow');
export const MOODS = ['mixed', 'dark', 'classic']; // undefined = a brain that has never heard of MOOD: the same as classic
export class Brain {
  constructor(opts = {}) {
    this.seed = opts.seed ?? Math.floor(Math.random() * 1e9);
    this.rng = new Rng(this.seed); this.renderRng = new Rng(this.seed ^ 0x5bd1e995);
    this.mix = opts.mix || { destroyer: 1 };
    this.P = blendPersonality(this.mix);
    this.mode = opts.mode || 'autonomous';
    this.form = formOf(opts.form); this.piece = new PieceForm(this); // FORM: 'piece' = a written piece with a beginning, a development and an end (piece.js) · 'song' = songs in phases (verse / chorus / bridge, feels, genres) · 'flow' = continuous club form
    this.song = new SongForm(this);
    this.hd = opts.hd; this.bank = opts.bank; this.snr = opts.snr; this.kit = opts.kit; this.bodyPick = { ...(opts.bodyPick || {}) }; this.bodies = {}; // QUALITY and SOUNDS: undefined = this brain has never heard of them
    this.gov = new Governor(this); this.gov.on = opts.gov === 'governed'; this.gov.write = opts.melody !== 'loops'; this.gov.style = opts.style === 'electro' ? 'electro' : 'auto'; this.gov.crew = opts.crew === 'on'; this.gov.pen = opts.pen === 'on'; this.gov.mood = MOODS.includes(opts.mood) ? opts.mood : undefined; this.touchMode = opts.touch === 'live' ? 'live' : 'flat'; this.mask = readMask(opts.mask); // BOTS: 'governed' = one authority writes the score (governor.js) · 'free' = every bot decides for itself (the behaviour before it)
    this.drumNoise = !!opts.drumNoise; // DRUM NOISE option: noise percussion, noisy drum kits and the master noise bed (off by default)
    this.policy = opts.policy || 'temporary'; // an edit lives in the current part (and, in SONG form, comes back with that part) — it does not lock the brain out
    this.memory = new MusicalMemory();
    this.agents = createAgents();
    this.intel = new GlobalIntelligence(this);
    this.director = new Director(this);
    this.evaluator = new Evaluator();
    this.performer = new Performer(this); this.pendingAuto = [];
    this.sources = new Sources(this); this.obsession = new Obsession(this); this.tension = new TensionEngine(this); this.anti = new AntiFormula(this); this.conflicts = new ConflictEngine(this); this.negotiation = new Negotiation(this); this.composer = new Composer(this); this.rel = {}; this.relStats = {};
    this.macros = { energy: 0.6, chaos: this.P.chaos, density: this.P.density, aggression: this.P.aggression, harmony: 0.45, evolution: 0.55, repetition: 0.5, contamination: 0.6, noise: this.P.noiseLove * 0.6 };
    this.sound = { ...this.P.sound, chaos: 0.15 };
    this.mixer = Object.fromEntries(AGENT_IDS.map((id) => [id, { vol: MIX.vol[id], pan: MIX.pan[id] || 0, mute: false, solo: false, dly: MIX.dly[id], rev: MIX.rev[id] }]));
    for (const id of AGENT_IDS) this.agents[id].timbre = { ...TIMBRE[id] };
    this.applyRig();
    this.bar = 0; this.bpm = Math.round((this.P.bpm[0] + this.P.bpm[1]) / 2); this.targetBpm = this.bpm; this.swing = this.P.swing;
    this.key = { root: this.rng.pick([9, 4, 2, 7, 0, 5, 11]), mode: this.rng.weighted(this.P.modes) };
    this.prog = buildProgression(this.rng, this.key, this.P, this.macros.harmony); this.homeProg = this.prog;
    this.forcedChord = null; this.forceFill = false; this.freezeAll = false;
    this.userTouched = {}; this.undoStack = []; this.snapshots = []; this.recent = []; this.cooldown = {};
    this.staleBars = 0; this.structFp = ''; this.mixGain = {}; this.recentLib = []; this.gestures = []; this.pendingSnapshot = null; this.pendingParams = [];
    this.lastCtx = null; this.lastBarNotes = {}; this.planLog = [];
    this.mySounds = cleanLibrary(opts.mySounds, AGENT_IDS); this.mineMode = MINE_MODES.includes(opts.mineMode) ? opts.mineMode : 'mix'; this.designing = null;
    this.intel.startAct(this.rng, 0, true);
    this.choosePalette(AGENT_IDS, 'first palette');
    this.say('brain', `Organism awake · ${this.P.name} · ${keyName(this.key)} · ${this.bpm} BPM · progression ${this.prog.id}`);
    if (opts.identity) this.memory.importIdentity(opts.identity);
  }

  // ------------------------------------------------------------ helpers
  /* NOISE OFF (the default, 'CLEAN KIT'): the noise instrument does not play unless the NOISE personality leads or the human plays it */
  noiseOff() { return !this.drumNoise && this.P.dominant !== 'noise'; }
  say(kind, msg) {
    const e = this.memory.log(this.bar, kind, msg);
    if (this.humanLog && this.humanLog.length && !['dj', 'mix', 'human'].includes(kind)) for (const h of this.humanLog.slice(-3)) if (this.bar - h.bar <= 16 && h.responses.length < 10) h.responses.push({ bar: this.bar, kind, msg });
    this.recent.push(e); if (this.recent.length > 80) this.recent.shift();
    this.planLog.push(e);
    return e;
  }
  chaos() { return this.mode === 'chaos' ? Math.max(0.75, this.macros.chaos) : this.macros.chaos; }
  repetitionTolerance() { const T_ = this.memory.identity.tendencies; return 16 + Math.round(40 * (0.5 * this.macros.repetition + 0.3 * this.P.hypnotic + 0.2 * T_.obsession)) * (this.mode === 'chaos' ? 0.5 : 1); }
  isHypnotic() {
    const sec = this.director.section; if (!sec || !sec.orch) return false;
    if (this.macros.repetition < 0.45) return false;
    if (this.staleBars > this.repetitionTolerance() * 2) return false;
    return sec.orch.fg.some((id) => { const m = this.memory.getMotif(this.agents[id].motifId); return m && m.fitness > 0.55; });
  }
  // THE RIG — drum machine + Moog (+ rare chords) + one signature voice of the dominant personality
  applyRig() {
    const id0 = IDENTITY[this.P.dominant] || IDENTITY.destroyer;
    this.core = new Set(id0.core);
    if (!this.userTouched || this.userTouched.mixMode === undefined) this.mixMode = id0.mixMode;
    if (this.sound && (!this.userTouched || this.userTouched.mixMode === undefined)) this.applyModeSound();
    const on = new Set([...id0.core, ...id0.support]);
    const ut = this.userTouched || {}; for (const id of AGENT_IDS) if (ut[`en.${id}`] === undefined) this.agents[id].enabled = on.has(id);
  }
  // context-sensitive space rules from the current mix behaviour + DENSITY macro
  space() {
    const M = MIX_MODES[this.mixMode] || MIX_MODES.pushed; const k = 0.55 + this.macros.density * 0.9;
    return { ...SPACE, ...M, budgetFor: (energy) => Math.max(1, Math.round(((M.budget.find(([e]) => energy < e) || [1, 4])[1]) * k)) };
  }
  // a mix behaviour sets the destruction amounts (the human keeps the DISTORTION / SATURATION knobs)
  applyModeSound() {
    const M = MIX_MODES[this.mixMode] || MIX_MODES.pushed;
    for (const k of ['distortion', 'saturation', 'pressure', 'crush']) { this.sound[k] = M[k]; if (this.pendingParams) this.pendingParams.push({ key: `m.${k}`, value: M[k] }); }
  }
  mixModeParams() {
    const M = MIX_MODES[this.mixMode] || MIX_MODES.pushed;
    return this.gov.tone([{ key: 'm.masterDrive', value: M.masterDrive }, { key: 'm.masterSat', value: M.masterSat }, { key: 'm.drivemul', value: M.driveMul }, { key: 'm.modegain', value: M.gainDb }, ...Object.entries(M.tone || {}).map(([k, v]) => ({ key: `m.${k}`, value: +(v + (((PERSONA_MIX[this.P.dominant] || {}).tone || {})[k] || 0)).toFixed(3) }))]);
  }
  timbreKeys(id) { return Object.keys(TIMBRE[id] || {}); }
  // SOUND PALETTE — the brain picks named presets from the bank (and respects sounds the human chose)
  applySound(id, snd, why) {
    const a = this.agents[id]; let params = snd.params;
    if (!isMine(snd.id) && (isMine(a.preset) || a.timbre.release !== undefined && id === 'lead')) params = { ...(DESIGN[id] || {}), ...params }; /* a bank sound after yours: nothing of yours leaks into it */
    a.timbre = { ...a.timbre, ...params }; a.preset = snd.id; if (isMine(snd.id)) this.performer.drop(id);
    for (const [k, v] of Object.entries(params)) this.pendingParams.push({ key: `${id}.${k}`, value: v });
    if (why) this.say('sound', `${a.name} → “${snd.name}” (${why})`);
  }
  choosePalette(ids, why) {
    const picked = [];
    for (const id of ids) {
      if (this.designing === id || this.bar - (this.userTouched[`snd.${id}`] ?? -999) < 96) continue;
      let snd = pickSound(id, this.rng, this.mix, this.agents[id].preset, !this.drumNoise); if (!snd) continue; if (this.gov.on && this.mixMode !== 'destroyed') for (let k = 0; k < 2; k++) { const o = pickSound(id, this.rng, this.mix, this.agents[id].preset, !this.drumNoise); if (o && (o.params.drive ?? 0) < (snd.params.drive ?? 0)) snd = o; } /* GOVERNED: the cleaner of three sounds */ const mine = pickMine(this, id);
      if (mine) { this.applySound(id, mine, null); picked.push(`${this.agents[id].name} YOUR “${mine.name}”`); continue; }
      this.applySound(id, snd, null); picked.push(`${this.agents[id].name} “${snd.name}”`);
    }
    this.gov.dress(ids);
    if (picked.length) this.say('sound', `Sound palette (${why}): ${picked.join(' · ')}`);
  }
  setTimbre(id, k, v) { if (this.designing === id) return; v = nearMine(this, id, k, v); this.agents[id].timbre[k] = clamp(v); this.pendingParams.push({ key: `${id}.${k}`, value: this.agents[id].timbre[k] }); }

  protectedFor(id) {
    const t = this.agents[id].userTouch; if (!t) return false;
    if (this.mode === 'manual') return true;
    return this.bar < t.until;
  }
  canModify(id) {
    const a = this.agents[id];
    return this.mode !== 'manual' && !this.freezeAll && !a.locked && !a.hold && !a.frozen && a.enabled && !this.protectedFor(id);
  }
  pushUndo(label, ids) {
    const agents = {}; for (const id of ids || AGENT_IDS) agents[id] = this.agents[id].serialize();
    this.undoStack.push({ label, bar: this.bar, agents, key: { ...this.key }, prog: JSON.parse(JSON.stringify(this.prog)), macros: { ...this.macros } });
    if (this.undoStack.length > 60) this.undoStack.shift();
  }

  chordAt(offset = 0) {
    if (this.piece.on && this.piece.n) return this.piece.chordAt(offset);
    const b = this.bar + offset;
    if (this.forcedChord && b < this.forcedChord.until && b >= this.forcedChord.from) return { deg: this.forcedChord.deg, seventh: this.forcedChord.seventh };
    const sec = this.director.section; const bis = b - (sec ? sec.start : 0);
    return chordAtBar(this.prog, Math.max(0, bis));
  }

  contextForBar(rerender = false) {
    const sec = this.director.section; const bis = this.bar - sec.start; const bip = bis % sec.phrase;
    const m = { ...this.macros, chaos: this.chaos() };
    return {
      bar: this.bar, barInSection: bis, barInPhrase: bip, phraseLen: sec.phrase, section: sec,
      energy: clamp(sec.energy * 0.75 + m.energy * 0.25 + (m.aggression - 0.5) * 0.1), targetEnergy: this.intel.targetEnergy(this.bar),
      tension: clamp(this.intel.tension(sec, bis) + (this.tension ? this.tension.boost : 0)), key: this.key, chord: this.chordAt(0), prevChord: bis > 0 ? this.chordAt(-1) : null, nextChord: this.chordAt(1),
      chordAt: (o) => this.chordAt(o), prog: this.prog, P: this.P, macros: m, rng: this.renderRng, bus: {}, flags: {}, mode: this.mode, rerender, mix: this.mix, recentLib: this.recentLib, sources: this.sources,
    };
  }

  // ------------------------------------------------------------ section lifecycle
  advanceSection() {
    const d = this.director; const rng = this.rng; const prev = d.section;
    if (prev) {
      const ev = this.evaluator.endSection();
      const used = AGENT_IDS.map((id) => this.agents[id].motifId).filter(Boolean);
      if (ev) { for (const id of used) this.memory.reward(id, (ev.success - 0.55) * 0.25); if (this.negotiation) this.negotiation.sectionEnded(ev.success); }
      this.memory.addSection({ id: prev.id, type: prev.type, start: prev.start, len: this.bar - prev.start, energy: ev ? ev.energy : prev.energy, key: { ...this.key }, prog: this.prog.id, motifs: used, success: ev ? ev.success : null, dims: ev ? ev.dims : null, act: this.intel.act.n });
      if (ev && ev.success > 0.62) {
        // identity drift toward what worked
        const T_ = this.memory.identity.tendencies;
        this.memory.nudgeIdentity({ breakdownLove: prev.type === 'BREAKDOWN' ? 1 : T_.breakdownLove, acidity: T_.acidity, noiseLove: T_.noiseLove } /* acid and noise no longer feed their own preference: playing acid used to make the next acid more likely, forever */, 0.03);
      }
    }
    if (this.mode === 'manual' && prev && !d.forced) { prev.len += prev.phrase; return false; }
    if (this.pendingSnapshot) { this.applySnapshot(this.pendingSnapshot); this.pendingSnapshot = null; }
    // new act?
    if (this.form !== 'song' && this.intel.actOver(this.bar) && prev && prev.type !== 'BUILD') {
      this.say('act', this.intel.startAct(rng, this.bar)); d.replan(rng);
      this.choosePalette(rng.shuffle(['bass', 'riff', 'stab', 'lead', 'acid', 'atmos', 'kick', 'snare', 'hat']).slice(0, rng.int(2, 4)), `act ${roman(this.intel.act.n)}`);
      // a new act is the moment to dig into the past: an old idea will come back, transformed, through another agent
      if (this.bar > 150 && rng.chance(0.8)) { const at = this.bar + rng.pick([8, 16, 24]); d.schedule(at, { action: 'recall' }, 'an old idea returns'); this.say('plan', `Digging into memory: an old motif will return around bar ${at}`); }
    }
    if (d.forced && d.queue.length) { d.clearQueue(); }
    d.ensureQueue(rng);
    const sec = d.queue.shift(); sec.start = this.bar;
    // a drop 'after a bar of silence' decided at the boundary had no bar to be silent in: it is an ordinary drop (honest label)
    if (sec.entry === 'afterSilence' && d.silencePrepFor !== sec.id) { delete sec.entry; sec.why = 'a drop (re-planned at the boundary)'; }
    d.section = sec; d.ensureQueue(rng);
    // fix queue start bars after a forced/cut section
    let s = sec.start + sec.len; for (const q of d.queue) { q.start = s; s += q.len; }
    this.setupSection(sec, prev, rng);
    return true;
  }

  setupSection(sec, prev, rng) {
    const d = this.director; const t = sec.type;
    // harmony narrative
    if (t === 'BREAKDOWN' && rng.chance(0.5)) { this.prog = buildProgression(rng, this.key, this.P, Math.min(1, this.macros.harmony + 0.25), this.prog.id); this.say('harmony', `Breakdown exposes a new progression ${this.prog.id} (${this.progText()})`); }
    else if ((t === 'DROP' || t === 'RELEASE') && this.homeProg && this.prog.id !== this.homeProg.id) { this.prog = this.homeProg; this.say('harmony', `Returning home: ${this.prog.id}`); }
    else if (t === 'DEVELOPMENT' && rng.chance(0.25 + this.macros.evolution * 0.3)) { this.prog = buildProgression(rng, this.key, this.P, this.macros.harmony, this.prog.id); this.say('harmony', `Harmonic development → ${this.prog.id}`); }
    if (prev === null || prev === undefined) this.homeProg = this.prog;
    if (t === 'DEVELOPMENT' && rng.chance(0.3)) this.choosePalette([rng.pick(['riff', 'stab', 'lead', 'acid', 'bass'])], 'timbral development');
    if (this.form === 'song') this.song.setup(sec, prev, rng); // SONG FORM: harmony, tempo, genre and ideas of this part
    sec.prog = this.prog.id;
    // orchestration
    sec.noiseRolePick = sec.noiseRole || this.pickNoiseRole(sec, rng);
    sec.acidFunc = sec.acidFunc || this.pickAcidFunction(sec, rng);
    // after a fragment opening the full riff arrives (the fragment must not become the act's main riff)
    if (prev && prev.restoreRiff && this.canModify('riff')) { const m = this.memory.getMotif(prev.restoreRiff); if (m) { this.agents.riff.setPattern(m.pattern, m.id, this, 'the full riff after the opening fragment'); this.say('intro', `The full riff ${m.id} arrives after the opening fragment`); } prev.restoreRiff = null; }
    const orch = d.orchestrate(sec, rng); sec.orch = orch;
    const styles = d.styleChoices(sec, rng);
    const ctx = this.contextForBar();
    ctx.bus.kick = { onsets: [0, 4, 8, 12] };
    const respected = [];
    const intro = t === 'INTRO';
    sec.pending = [];
    for (const id of RENDER_ORDER) {
      const a = this.agents[id]; const lvl = orch.levels[id];
      if (!this.canModify(id)) { if (a.userTouch || a.locked) respected.push(a.name); continue; }
      if (intro && lvl > 0 && !['kick', 'atmos', 'noise', 'fx', 'hat'].includes(id) && prev === null) { sec.pending.push([id, lvl]); a.level = 0; }
      else if (intro && lvl > 0 && !['kick', 'atmos', 'fx'].includes(id) && rng.chance(0.6)) { sec.pending.push([id, lvl]); a.level = 0; }
      else a.level = lvl;
      a.ensurePattern(rng, ctx, this, styles[id]);
      if (id === 'riff' && !a.pattern) a.ensurePattern(rng, ctx, this);
    }
    if (sec.pending.length) sec.pending = rng.shuffle(sec.pending);
    if (intro && !prev) this.openingStrategy(sec, orch, rng);
    // THEMES: an act lives on one riff and one bassline. They crystallise as soon as they are heard and keep
    // returning; drops bring them back intact, releases transform them, breakdowns leave them alone.
    const act = this.intel.act;
    for (const k of ['riff', 'bass']) {
      const a = this.agents[k]; if (!this.canModify(k) || !a.pattern) continue;
      const theme = act.theme[k] && this.memory.getMotif(act.theme[k]);
      if (!theme) { if (a.level > 0 && t !== 'INTRO' && t !== 'BREAKDOWN') { act.theme[k] = a.motifId; this.memory.reward(a.motifId, 0.15); const m = this.memory.getMotif(a.motifId); if (m) m.protected = true; this.say('motif', `Theme of act ${roman(act.n)}: ${a.name} ${a.motifId}`); } continue; }
      if (t === 'BREAKDOWN' || t === 'BURST') continue;
      if (t === 'RELEASE' || (t === 'DEVELOPMENT' && rng.chance(0.5))) {
        const op = rng.pick(['displace', 'octave', 'varyPitch']);
        const p = op === 'displace' ? T.displace(theme.pattern, rng.pick([2, -2])) : op === 'octave' ? T.octave(theme.pattern, k === 'bass' ? 0 : 1) : T.varyPitch(theme.pattern, rng, 1);
        const m = this.memory.addMotif({ kind: a.motifKind(), agent: k, pattern: p, bar: this.bar, parent: theme.id, transform: op, fitness: theme.fitness });
        if (a.setPattern(p, m.id, this, `theme ${theme.id} ${op} → ${m.id}`)) this.say('motif', `${t}: theme ${theme.id} varied (${op}) → ${m.id}`);
      } else if (a.motifId !== theme.id && (t === 'DROP' || rng.chance(0.75))) { if (a.setPattern(theme.pattern, theme.id, this, `theme ${theme.id}`) && t === 'DROP') this.say('motif', `${a.name} theme ${theme.id} returns for the drop`); }
    }
    this.riffEngineSection(sec, rng);
    // relations can shift at development points
    if ((t === 'DEVELOPMENT' || t === 'TENSION') && rng.chance(0.35 + this.chaos() * 0.4)) {
      const id = rng.pick(['bass', 'riff', 'acid', 'hat', 'snare']);
      if (this.canModify(id)) { const def = AGENT_DEFS.find((x) => x.id === id); const r = this.relationPick(id, def.relations, rng); if (r !== this.agents[id].relation) { this.agents[id].relation = r; this.say('relation', `${this.agents[id].name} now ${r.toUpperCase()}s ${id === 'bass' ? 'the kick' : id === 'riff' ? 'the drums' : 'the groove'}`); } }
    }
    this.applyStrategy(sec, rng);
    this.assignRelations(sec, rng);
    this.conflicts.section(sec, rng);
    this.chooseNoiseRole(sec, rng);
    this.applyAcidFunction(sec);
    this.bassContext(sec, rng);
    if (this.canModify('stab')) { const W = { DROP: { disco: 1.4, repeat: 0.3 }, GROOVE: { disco: 1, respond: 0.5 }, DEVELOPMENT: { respond: 0.7, punct: 0.3, disco: 0.7 }, RELEASE: { disco: 1, respond: 0.5 }, BREAKDOWN: { punct: 1, respond: 0.5 }, BUILD: { repeat: 0.6, disco: 1 }, TENSION: { punct: 0.6, repeat: 0.6 }, BURST: { repeat: 1 }, VALLEY: { punct: 1 }, INTRO: { punct: 1 } }[sec.type] || { disco: 1 };
      const m = rng.weighted(W); this.agents.stab.mode = m; if (m === 'disco' && this.agents.stab.level > 0 && this.bar - (this.userTouched['snd.stab'] ?? -999) > 32) { const ph = sec.phrase * 16; this.pendingAuto.push({ s: 0, key: 'stab.acut', to: -0.25, dur: 0 }, { s: 0, key: 'stab.acut', to: 0.2, dur: ph }); } }
    const ret = this.obsession.scheduleReturn(sec, rng); if (ret) this.themeReturn(ret);
    const obs = this.obsession.obsessed(); if (obs) this.obsessionOrchestrate(obs, sec, rng);
    // a theme that went to sleep is really let go: the agents still playing its family move on (it must be absent to be missed)
    for (const t of this.obsession.themes.filter((x) => x.state === 'dormant' && x.releasePending)) {
      t.releasePending = false; const fam = new Set([t.motifId, ...t.variations, ...(t.fam || [])]); const left = [];
      for (const id of ['riff', 'bass', 'acid', 'stab', 'lead']) {
        const a = this.agents[id]; if (!a.motifId || !fam.has(a.motifId) || !this.canModify(id)) continue;
        if (this.riffHold && this.riffHold.motif === a.motifId) this.riffHold = null;
        const ctx = this.contextForBar(); const p = a.generate(rng, ctx, a.style); if (!p) continue;
        const m = this.memory.addMotif({ kind: a.motifKind(), agent: id, pattern: p, bar: this.bar });
        if (a.setPattern(p, m.id, this, `leaves the sleeping theme ${t.name}`)) left.push(`${a.name} → ${m.id}`);
      }
      if (left.length) this.say('obsession', `The sleeping theme ${t.name} is let go: ${left.join(', ')}`);
    }
    // THE COMPOSITION DIRECTOR has the last word: it plans the section and its orchestration from everything decided above
    this.composer.planSection(sec, prev, rng);
    if (this.form === 'song') this.song.afterPlan(sec);
    if (this.gov.active()) this.gov.section(sec); // GOVERNED: the score of this section, the last word on who plays, who rests and where the knobs are
    const contrast = prev && prev.orch ? AGENT_IDS.filter((id) => (prev.orch.levels[id] > 0) !== (orch.levels[id] > 0)).length / 6 : 0.5;
    this.evaluator.beginSection(clamp(contrast));
    d.strategy = { INTRO: 'establishing rhythmic identity', GROOVE: 'locking the groove', DEVELOPMENT: 'developing material', BUILD: 'building pressure', TENSION: 'reducing predictability', DROP: 'releasing tension', BREAKDOWN: 'exposing harmony', RELEASE: 'restoring force with variations', VALLEY: 'breathing', BURST: 'controlled destruction' }[t];
    d.focus = orch.fg[0] || d.focus;
    const fgNames = orch.fg.map((id) => this.agents[id].name).join(' + ') || '—';
    this.say('section', `${t} · ${sec.len} bars · ${SECTIONS[t].purpose} · lead: ${fgNames}${sec.why ? ` · why: ${sec.why}` : ''}`);
    if (respected.length) this.say('human', `Respecting your ${[...new Set(respected)].join(', ')}`);
    if (sec.pending.length) this.say('arrange', `Layering in ${sec.pending.map(([id]) => this.agents[id].name).join(' → ')} over the next ${sec.pending.length * 4} bars`);
  }

  // OBSESSION AS COMPOSITION — while a theme is OBSESSED the director reorganises the music around it:
  // its carrier plays it in front, other agents adopt its rhythm / intervals / fragments / contour, and the voices that
  // are not involved abandon their own material for the section. Every adoption is a real new motif in the theme's family.
  obsessionOrchestrate(t, sec, rng) {
    if (this.gov.active()) { this.obsession.pendingOrchestration = null; return; }
    const A = this.agents; const src = this.memory.getMotif(t.motifId); if (!src || this.mode === 'manual' || this.freezeAll) return;
    this.obsession.pendingOrchestration = null;
    const did = []; const mk = (agent, p, how) => {
      if (!this.canModify(agent) || !A[agent].enabled) return false;
      const m = this.memory.addMotif({ kind: A[agent].motifKind(), agent, pattern: p, bar: this.bar, parent: src.id, origin: src.origin === 'user' ? 'user-derived' : 'recall', transform: `obsession: ${how}`, fitness: src.fitness });
      if (!A[agent].setPattern(p, m.id, this, `obsessed with ${t.name}`)) return false;
      A[agent].level = Math.max(A[agent].level, 1); this.obsession.influenced(t, agent, how, m.id); did.push(`${A[agent].name} ${how}`); return true;
    };
    // 1 the carrier states the theme in front (the riff holds it)
    const carrier = A[t.agent] && A[t.agent].enabled && this.canModify(t.agent) ? t.agent : ['riff', 'lead', 'acid'].find((x) => A[x].enabled && this.canModify(x));
    if (carrier) {
      const p = carrier === t.agent ? src.pattern : adaptPattern(src.pattern, carrier, rng);
      if (carrier === t.agent) { if (A[carrier].setPattern(p, src.id, this, `obsessed with ${t.name}`) || A[carrier].motifId === src.id) { A[carrier].level = 2; did.push(`${A[carrier].name} states it in front`); if (this.composer.plan && !this.composer.plan.open) this.composer.setProtagonist(carrier, `it carries the obsession ${t.name}`); } }
      else if (mk(carrier, p, 'carries it')) A[carrier].level = 2;
      if (carrier === 'riff' && A.riff.motifId === src.id && this.canModify('riff')) { this.riffHold = { motif: src.id, until: this.bar + Math.min(sec.len, 16) }; A.riff.mainHeld = true; }
      if (sec.orch) sec.orch.fg = [carrier, ...(sec.orch.fg || []).filter((x) => x !== carrier)].slice(0, 2);
    }
    // 2 two or three other agents adopt an aspect of it (never the same set twice in a row)
    const opts = [
      ['bass', 'adopts its rhythm', () => T.rhythmOf(A.bass.pattern || adaptPattern(src.pattern, 'bass', rng), src.pattern)],
      ['acid', 'turns its intervals into an acid line', () => T.invert(adaptPattern(src.pattern, 'acid', rng))],
      ['stab', 'punctuates fragments of its rhythm', () => T.rhythmOf(A.stab.pattern || src.pattern, T.fragment(src.pattern))],
      ['lead', 'answers it a register higher', () => T.octave(adaptPattern(src.pattern, 'lead', rng), 1)],
    ].filter(([ag]) => ag !== carrier && ag !== t.agent && A[ag].enabled);
    const last = this.lastObsessionMoves || [];
    const pick = rng.shuffle(opts).sort((x, y) => (last.includes(x[0]) ? 1 : 0) - (last.includes(y[0]) ? 1 : 0)).slice(0, rng.int(2, 3));
    for (const [ag, how, fn] of pick) { try { const p = fn(); if (p && p.lanes) mk(ag, p, how); } catch { /* an adoption that cannot be built is skipped */ } }
    this.lastObsessionMoves = pick.map((x) => x[0]);
    // 3 the noise extracts its rhythmic contour
    if (A.noise.enabled && this.canModify('noise') && rng.chance(0.6)) { const lane = src.pattern.lanes.n || Object.values(src.pattern.lanes)[0]; A.noise.role = 'contour'; A.noise.contour = lane.slice(0, 16).map((c, s) => (c ? { s, v: c.a || (c.v || 0) > 0.85 ? 0.9 : 0.6 } : null)).filter(Boolean); A.noise.level = Math.max(A.noise.level, 1); this.obsession.influenced(t, 'noise', 'extracts its rhythmic contour'); did.push('NOISE extracts its contour'); }
    // 4 the uninvolved voices abandon their own material for the section
    const involved = new Set([carrier, t.agent, ...pick.map((x) => x[0]), 'noise']); const dropped = [];
    for (const id of ['riff', 'acid', 'stab', 'lead', 'atmos']) if (!involved.has(id) && A[id].level > 0 && this.canModify(id)) { A[id].level = 0; dropped.push(A[id].name); }
    this.say('obsession', `OBSESSION reorganises the ${sec.type.toLowerCase()} around ${t.name}: ${did.join(' · ')}${dropped.length ? ` · ${dropped.join(', ')} abandon their material` : ''}`);
  }

  // RIFF ENGINE — the riff is the protagonist: a main riff and a secondary riff per act. The main riff is HELD
  // (notes unchanged) for whole stretches while its SOUND evolves: filter, resonance, drive, articulation, register.
  riffEngineSection(sec, rng) {
    const A = this.agents; const r = A.riff; const act = this.intel.act; if (!r.enabled) return;
    const main = act.theme.riff && this.memory.getMotif(act.theme.riff);
    if (main && r.motifId && r.motifId !== main.id && !act.theme.riff2 && r.pattern && similarity(main.pattern, r.pattern) < 0.7) { act.theme.riff2 = r.motifId; this.say('riff', `Secondary riff of act ${roman(act.n)}: ${r.motifId} — it will answer the main riff ${main.id}`); }
    if (main && !act.theme.riff2 && this.bar - Math.max(main.born, act.start) >= 32 && rng.chance(0.6)) { // the answer phrase: complementary rhythm, same pitch world
      const p = counterRiff(main.pattern, rng); const m = this.memory.addMotif({ kind: 'riff', agent: 'riff', pattern: p, bar: this.bar, parent: main.id, origin: 'brain', transform: 'secondary riff (answer)', fitness: main.fitness });
      act.theme.riff2 = m.id; this.say('riff', `Secondary riff of act ${roman(act.n)}: ${m.id}, an answer to ${main.id} (complementary rhythm, same notes)`);
    }
    const sec2 = act.theme.riff2 && this.memory.getMotif(act.theme.riff2); r.secondary = sec2 ? sec2.pattern : null;
    const holdable = ['GROOVE', 'DROP', 'RELEASE', 'DEVELOPMENT', 'BUILD', 'BURST'].includes(sec.type);
    r.mainHeld = false; this.riffHold = null;
    if (main && r.motifId === main.id && r.level > 0 && holdable && this.canModify('riff')) {
      const bars = Math.min(sec.len, sec.type === 'DEVELOPMENT' ? 8 : 16); this.riffHold = { motif: main.id, until: this.bar + bars }; r.mainHeld = true;
      this.say('riff', `RIFF holds the main riff ${main.id} for ${bars} bars — the notes stay, the sound will move${sec2 ? ` · ${act.theme.riff2} answers every fourth bar` : ''}`);
    }
    r.artic = sec.type === 'BREAKDOWN' ? 'legato' : sec.type === 'DROP' ? rng.pick(['normal', 'accent']) : 'normal'; r.octShift = 0;
  }
  // a phrase inside a held riff: one timbral move, self-restoring within the phrase (never fights a human knob)
  riffEnginePhrase(sec, auto) {
    const r = this.agents.riff; if (!r.mainHeld || !r.playing || r.frozen || !this.riffHold || this.riffHold.until <= this.bar) { r.mainHeld = r.mainHeld && this.riffHold && this.riffHold.until > this.bar; return; }
    const human = this.designing === 'riff' || this.bar - (this.userTouched['snd.riff'] ?? -999) < 32; const rng = this.rng; const ph = sec.phrase * 16;
    const ops = ['filter', 'resonance', 'drive', 'artic', 'octave', 'detune'].filter((o) => !(this.riffMoves || []).slice(-2).includes(o));
    const op = rng.pick(ops); (this.riffMoves = this.riffMoves || []).push(op); if (this.riffMoves.length > 12) this.riffMoves.shift();
    const T0 = r.timbre; const swing = (key, to, back) => { if (human) return; auto.push({ s: 0, key, to, dur: ph / 2 }, { s: ph / 2, key, to: back, dur: ph / 2 }); };
    if (op === 'filter') auto.push({ s: 0, key: 'riff.acut', to: rng.pick([-0.3, 0.25, 0.35]), dur: ph / 2 }, { s: ph / 2, key: 'riff.acut', to: 0, dur: ph / 2 });
    else if (op === 'resonance') swing('riff.res', clamp((T0.res ?? 0.3) + 0.35), T0.res ?? 0.3);
    else if (op === 'drive') swing('riff.drive', clamp((T0.drive ?? 0.6) + 0.3), T0.drive ?? 0.6);
    else if (op === 'detune') swing('riff.detune', clamp((T0.detune ?? 0.45) + 0.35), T0.detune ?? 0.45);
    else if (op === 'artic') r.artic = rng.pick(['staccato', 'legato', 'accent', 'normal'].filter((x) => x !== r.artic));
    else if (op === 'octave') r.octShift = r.octShift ? 0 : rng.pick([12, -12]);
    this.say('riff', `RIFF keeps ${this.riffHold.motif} — ${{ filter: 'the filter opens and closes over the phrase', resonance: 'the resonance rises and falls', drive: 'more drive for a phrase', detune: 'the oscillators spread', artic: `articulation → ${r.artic}`, octave: r.octShift ? `played ${r.octShift > 0 ? 'an octave up' : 'an octave down'}` : 'back to its register' }[op]}`);
  }
  noteRiffHold(why) { if (this.bar - (this.lastHoldNote ?? -99) >= 8) { this.lastHoldNote = this.bar; this.say('riff', `RIFF refuses to change (${why || 'new idea'}) — it is holding the main riff`); } }

  // KICK ↔ BASS — the bass articulation and the sidechain depth follow the musical context
  bassContext(sec, rng) {
    const a = this.agents.bass; if (!this.canModify('bass')) return;
    const kickless = this.agents.kick.level === 0;
    const env = kickless || ['BREAKDOWN', 'VALLEY'].includes(sec.type) ? 'long' : ['DROP', 'GROOVE', 'BURST', 'BUILD'].includes(sec.type) ? 'tight' : sec.type === 'TENSION' && rng.chance(0.35 + this.chaos() * 0.3) ? 'free' : 'pump';
    a.env = env; const duck = { tight: 1, pump: 1.25, long: 0.25, free: 0.4 }[env];
    this.pendingAuto.push({ s: 0, key: 'm.bassDuck', to: duck, dur: 4 });
    if (env === 'free' || (this.bassEnvLast && this.bassEnvLast !== env)) this.say('bass', `BASS ${{ tight: 'speaks after each kick and stops before the next', pump: 'pumps: offbeats short, deep sidechain', long: 'sustains under the breakdown, sidechain released', free: 'moves independently of the kick for this section' }[env]}`);
    this.bassEnvLast = env;
  }

  // ACID ENGINE — the acid gets a musical function per section (or none): presence follows purpose, not dice
  pickAcidFunction(sec, rng) {
    const W = { INTRO: { groove: 0.5 }, GROOVE: { groove: 1, response: 0.5 }, DEVELOPMENT: { response: 1, groove: 0.6 }, BUILD: { groove: 0.8, response: 0.4 }, TENSION: { breakdown: 0.8, response: 0.7 },
      DROP: { groove: 1.2, response: 0.5 }, BREAKDOWN: { breakdown: 1.2, response: 0.3 }, RELEASE: { response: 1, groove: 0.7 }, VALLEY: { breakdown: 1 }, BURST: { groove: 1 } }[sec.type] || { groove: 1 };
    const focus = this.P.focus.acid ?? 0.4; const w = { ...W, none: Math.max(0.05, (2.1 - focus * 1.7) * (this.P.dominant === 'acid' ? 1 : 2.2)) }; /* less acid unless the ACID personality leads */
    if (!this.agents.acid.enabled) return 'none';
    const last = (this.acidFuncs || []).slice(-2); if (last.length === 2 && last[0] === last[1] && w[last[0]]) w[last[0]] *= 0.4;
    return rng.weighted(w);
  }
  applyAcidFunction(sec) {
    const a = this.agents.acid; const f = sec.acidFunc; if (!this.canModify('acid')) return;
    (this.acidFuncs = this.acidFuncs || []).push(f || 'none'); if (this.acidFuncs.length > 40) this.acidFuncs.shift();
    if (!f || f === 'none' || !a.enabled) return;
    a.func = f; if (a.level === 0) a.level = f === 'groove' && ['DROP', 'GROOVE', 'BURST'].includes(sec.type) ? 2 : 1;
    if (!a.pattern) a.ensurePattern(this.rng, this.contextForBar(), this);
    this.say('acid', `ACID takes the ${f.toUpperCase()} function · ${{ groove: 'hypnotic loop locked to the kick, accents on the off-steps', response: "answers the riff in its silences, with the riff's own notes", breakdown: 'long evolving phrase, drifting harmony, resonance journey' }[f]}`);
  }

  // NOISE AS AN INSTRUMENT — each section the noise agent takes a compositional role (not decoration)
  pickNoiseRole(sec, rng) {
    const W = {
      INTRO: { atmos: 1, perc: 0.5, texture: 0.3 }, GROOVE: { perc: 1.2, counter: 0.8, atmos: 0.4, texture: 0.4, contour: 0.6 }, DEVELOPMENT: { texture: 1, counter: 0.9, perc: 0.8, atmos: 0.5, harmonic: 0.6, contour: 0.6 },
      BUILD: { perc: 1, counter: 0.6, texture: 0.5, feedback: 0.6 }, TENSION: { texture: 1, replace: 0.6, counter: 0.8, atmos: 0.5, harmonic: 0.7, feedback: 0.6 }, DROP: { perc: 1, counter: 0.7, replace: 0.35, texture: 0.45, contour: 0.6 },
      BREAKDOWN: { atmos: 1, texture: 0.8, minimal: 0.6, harmonic: 0.8 }, RELEASE: { perc: 1, texture: 0.6, counter: 0.6, contour: 0.5 }, VALLEY: { minimal: 1, atmos: 0.8, feedback: 0.6 }, BURST: { replace: 1, perc: 0.8 },
    }[sec.type] || { atmos: 1 };
    const M = MIX_MODES[this.mixMode] || MIX_MODES.pushed; const w = {};
    const recent = (this.noiseRoles || []).slice(-3);
    for (const [r, x] of Object.entries(W)) w[r] = x * (['atmos', 'minimal'].includes(r) ? 1 : (M.noise ?? 1) * (0.6 + this.macros.noise)) * (recent.filter((y) => y === r).length >= 2 ? 0.25 : 1);
    if (this.anti && this.anti.forceNoise) { this.anti.forceNoise = false; for (const r of ['atmos', 'minimal']) delete w[r]; if (!Object.keys(w).length) return 'perc'; }
    return rng.weighted(w);
  }
  chooseNoiseRole(sec, rng) {
    const a = this.agents.noise; if (!this.canModify('noise')) return;
    const role = sec.noiseRolePick || this.pickNoiseRole(sec, rng);
    a.role = role;
    if (role === 'contour') { const th = this.memory.getMotif(this.intel.act.theme.riff) || this.memory.getMotif(this.agents.riff.motifId); const lane = th && th.pattern.lanes.n; a.contour = lane ? lane.slice(0, 16).map((c, s) => (c ? { s, v: c.a || (c.v || 0) > 0.85 ? 0.9 : 0.6 } : null)).filter(Boolean) : null; }
    if (role === 'feedback' && this.bar - (this.userTouched['m.feedback'] ?? -999) > 32) this.pendingAuto.push({ s: 0, key: 'auto.fb', to: 0.22, dur: Math.min(sec.len, 8) * 16 }, { s: Math.min(sec.len, 8) * 16, key: 'auto.fb', to: 0, dur: 32 }); (this.noiseRoles = this.noiseRoles || []).push(role); if (this.noiseRoles.length > 40) this.noiseRoles.shift();
    if (a.level > 0 || sec.noiseRole) { if (a.level === 0) a.level = 1; this.say('noise', `NOISE takes the role ${role.toUpperCase()} · ${{ perc: 'industrial percussion in the holes of the kick', counter: 'counter-rhythm where the riff is silent', texture: 'the riff turned into resonant noise', replace: 'noise replaces the hats and the snare', atmos: 'harmonic feedback textures', minimal: 'almost nothing — negative space', harmonic: 'tuned feedback on the chord root, a crushed fifth above', feedback: 'bursts thrown into a swelling delay feedback', contour: "the main riff's rhythm played as industrial metal" }[role]}`); }
  }

  // OPENINGS — the first section is chosen by personality and by the material at hand (v3: always the same slow layering)
  openingStrategy(sec, orch, rng) {
    const A = this.agents; const d = this.director; const can = (id) => this.canModify(id) && A[id].enabled;
    const W = {
      destroyer: { riffFirst: 1.2, kickBass: 1, fragment: 0.8, minimal: 0.6, fullAbrupt: 0.45, percOnly: 0.5, noiseLed: 0.3, acidSolo: 0.3 },
      industrial: { noiseLed: 1.3, percOnly: 1.1, kickBass: 0.7, minimal: 0.5, fullAbrupt: 0.4, fragment: 0.3, riffFirst: 0.3, acidSolo: 0.2 },
      acid: { acidSolo: 1.5, kickBass: 0.8, minimal: 0.6, percOnly: 0.4, fragment: 0.3, riffFirst: 0.2, noiseLed: 0.3, fullAbrupt: 0.3 },
      pop: { fragment: 1.2, riffFirst: 1, minimal: 0.7, kickBass: 0.5, fullAbrupt: 0.4, percOnly: 0.3, acidSolo: 0.1, noiseLed: 0.1 },
      noise: { noiseLed: 1.4, fullAbrupt: 1, percOnly: 0.7, minimal: 0.3, kickBass: 0.4, fragment: 0.2, riffFirst: 0.2, acidSolo: 0.2 },
    }[this.P.dominant] || { minimal: 1 };
    const w = { ...W }; const vocab = (this.memory.identity.vocabulary || []).map((id) => this.memory.getMotif(id)).filter((m) => m && m.pattern && m.pattern.lanes && m.pattern.lanes.n);
    if (vocab.length) w.memoryFragment = 0.9; if (!A.acid.enabled) delete w.acidSolo; if (!A.noise.enabled) delete w.noiseLed;
    const cleanKit = !this.drumNoise && this.P.dominant !== 'noise'; if (cleanKit) delete w.noiseLed; if (this.P.dominant !== 'acid' && w.acidSolo) w.acidSolo *= 0.3; /* no noise intro with the clean kit; an acid solo intro is rare unless ACID leads */
    const kind = rng.weighted(w);
    const DESC = { riffFirst: 'the riff alone, immediately', kickBass: 'kick and bass, straight away', noiseLed: 'noise opens the piece', percOnly: 'percussion only', acidSolo: 'an isolated acid sequence', fragment: 'a fragment of the riff', fullAbrupt: 'the full arrangement, abruptly', minimal: 'minimal, developing slowly', memoryFragment: 'a fragment of a remembered idea' };
    sec.opening = kind; if (kind === 'minimal') { this.say('intro', `Opening: ${DESC[kind]}`); return; }
    const want = Object.fromEntries(Object.entries(orch.levels).map(([id, l]) => [id, l || (['kick', 'hat', 'bass', 'riff', 'snare'].includes(id) ? 1 : 0)]));
    for (const id of AGENT_IDS) if (can(id) && id !== 'fx') A[id].level = 0;
    const on = (id, lvl) => { if (!can(id)) return; A[id].level = lvl; if (!A[id].pattern) A[id].ensurePattern(rng, this.contextForBar(), this); };
    let first = []; let len = 8;
    if (kind === 'riffFirst') { on('riff', 2); first = ['riff']; }
    else if (kind === 'kickBass') { on('kick', 2); on('bass', 2); first = ['kick', 'bass']; }
    else if (kind === 'noiseLed') { on('noise', 2); A.noise.role = 'atmos'; on('atmos', 1); first = ['noise', 'atmos']; len = 16; }
    else if (kind === 'percOnly') { on('kick', 2); on('hat', 1); on('snare', 1); if (!cleanKit) { on('noise', 1); A.noise.role = 'perc'; } first = ['kick', 'hat', 'snare', ...(cleanKit ? [] : ['noise'])]; len = 16; }
    else if (kind === 'acidSolo') { on('acid', 2); A.acid.func = 'groove'; first = ['acid']; }
    else if (kind === 'fragment' && can('riff') && A.riff.pattern) { sec.restoreRiff = A.riff.motifId; const p = T.fragment(A.riff.pattern); const m = this.memory.addMotif({ kind: 'riff', agent: 'riff', pattern: p, bar: this.bar, parent: A.riff.motifId, transform: 'opening fragment' }); A.riff.setPattern(p, m.id, this, 'opening fragment'); on('riff', 1); first = ['riff']; }
    else if (kind === 'memoryFragment' && can('riff')) { sec.restoreRiff = A.riff.motifId; const src = rng.pick(vocab); const p = T.fragment(adaptPattern(src.pattern, 'riff', rng)); const m = this.memory.addMotif({ kind: 'riff', agent: 'riff', pattern: p, bar: this.bar, parent: src.id, origin: 'recall', transform: 'opening: remembered fragment' }); A.riff.setPattern(p, m.id, this, 'remembered fragment'); on('riff', 1); first = ['riff']; }
    else if (kind === 'fullAbrupt') { for (const [id, l] of Object.entries(orch.levels)) if (l) on(id, l); first = AGENT_IDS.filter((id) => A[id].level > 0); len = 4; }
    sec.pending = kind === 'fullAbrupt' ? [] : ['kick', 'bass', 'hat', 'riff', 'snare', 'stab', 'acid'].filter((id) => !first.includes(id) && want[id] > 0 && can(id)).map((id) => [id, want[id]]);
    sec.len = len; sec.phrase = len >= 16 ? 8 : 4; let s0 = sec.start + sec.len; for (const q of d.queue) { q.start = s0; s0 += q.len; }
    this.say('intro', `Opening: ${DESC[kind]} · ${len} bars${sec.pending.length ? ` · then ${sec.pending.map(([id]) => A[id].name).join(' → ')}` : ''}`);
  }

  // ANTI-FORMULA strategies decided while planning are carried out when the section begins
  applyStrategy(sec, rng) {
    const s = sec.anti; if (!s || this.mode === 'manual') return; const A = this.agents; const can = (id) => this.canModify(id); const d = this.director;
    if (s === 'kickless') { if (can('kick')) A.kick.level = 0; if (can('bass')) A.bass.level = 2; d.schedule(sec.start + Math.max(4, Math.floor(sec.len / 2)), { action: 'restore', agent: 'kick', level: 2 }, 'the kick finally lands'); }
    if (s === 'fierce') {
      if (can('riff')) {
        A.riff.level = 2; const th = this.intel.act.theme.riff && this.memory.getMotif(this.intel.act.theme.riff);
        if (th) { const p = T.octave(th.pattern, 1); const m = this.memory.addMotif({ kind: 'riff', agent: 'riff', pattern: p, bar: this.bar, parent: th.id, transform: 'fierce breakdown', fitness: th.fitness }); A.riff.setPattern(p, m.id, this, 'fierce breakdown'); } else if (!A.riff.pattern) A.riff.ensurePattern(rng, this.contextForBar(), this);
        this.setTimbre('riff', 'drive', clamp((A.riff.timbre.drive ?? 0.5) + 0.3));
      }
      if (can('atmos')) A.atmos.level = 0; if (sec.orch) sec.orch.fg = ['riff'];
    }
    if (s === 'minimal') { for (const id of ['acid', 'stab', 'lead', 'atmos', 'hat']) if (can(id) && !(sec.orch && sec.orch.fg[0] === id)) A[id].level = 0; sec.noiseRolePick = 'minimal'; }
    if (s === 'subtract') {
      const cand = ['hat', 'bass', 'snare', 'riff'].filter((id) => A[id].level > 0 && can(id));
      if (cand.length) { const id = rng.pick(cand); const lvl = A[id].level; A[id].level = 0; sec.subtracted = id; d.schedule(sec.start + Math.max(4, Math.floor(sec.len / 2)), { action: 'restore', agent: id, level: lvl }, `${A[id].name} comes back`); this.say('anti', `Subtracting ${A[id].name} for half of the ${sec.type.toLowerCase()} instead of adding anything`); }
    }
    if (s === 'meterDrift') sec.drift = true;
    if (s === 'falseDrop') { for (const id of ['kick', 'snare', 'hat', 'bass', 'acid', 'stab', 'lead']) if (can(id)) A[id].level = 0; if (can('riff') && A.riff.pattern) A.riff.level = 1; if (can('atmos')) A.atmos.level = 1; sec.noImpact = true; }
    if (s === 'isolate') { const obs = this.obsession.obsessed(); const keep = obs && A[obs.agent] && A[obs.agent].enabled ? obs.agent : A.riff.enabled && A.riff.pattern ? 'riff' : (sec.orch && sec.orch.fg[0]) || 'riff';
      for (const id of AGENT_IDS) if (id !== keep && id !== 'fx' && can(id)) A[id].level = 0; if (can(keep)) { A[keep].level = 2; if (!A[keep].pattern) A[keep].ensurePattern(rng, this.contextForBar(), this); } if (sec.orch) sec.orch.fg = [keep]; sec.isolated = keep;
      this.say('anti', `${A[keep].name} alone — negative space around one voice`); }
    if (s === 'pause') { const at = sec.start + Math.max(sec.phrase, Math.floor(sec.len / 2)); d.schedule(at, { action: 'pause' }, 'an unresolved pause'); }
    if (s === 'bassOut' && can('bass') && A.bass.level > 0) { const lvl = A.bass.level; A.bass.level = 0; const back = sec.start + Math.max(4, Math.floor(sec.len / 2)); d.schedule(back, { action: 'restore', agent: 'bass', level: lvl }, 'the bass comes back'); d.schedule(back, { action: 'impactReturn' }, 'impact'); }
    if (s === 'oldReturn') this.execute({ action: 'recall', why: 'an old idea returns unexpectedly' });
    if (s === 'displace') { const k = rng.pick([1, 2, 3]); for (const id of ['riff', 'stab', ...(A.bass.env === 'free' ? ['bass'] : [])]) if (can(id) && A[id].playing) this.rel[id] = { mode: 'DISPLACE', target: 'kick', k, negotiated: true, until: sec.start + sec.len }; /* a tight bass keeps its place after the kick */ this.say('anti', `The groove shifts ${k} step${k > 1 ? 's' : ''} against the kick for the whole ${sec.type.toLowerCase()}`); }
    if (s === 'unstable') this.unstableUntil = sec.start + Math.min(sec.len, 8);
    if (s === 'unresolved' || s === 'collapse') sec.noImpact = true;
    this.say('anti', `Anti-formula: ${STRATEGIES[s] || s}${sec.why ? ` — ${sec.why}` : ''}`);
  }

  relationPick(id, rels, rng) {
    const P = this.P; const T_ = this.memory.identity.tendencies;
    if (id === 'bass') return rng.weighted({ avoid: 0.6 + P.syncopation * 0.4, follow: 0.3 + (P.focus.noise || 0) * 0.3, syncopate: T_.syncopation, contradict: 0.1 + this.chaos() * 0.4 });
    if (id === 'acid') return rng.weighted({ root: 0.6, dissonant: T_.dissonance + this.macros.harmony * 0.3, sequence: 0.35 });
    return rng.pick(rels);
  }

  cutSection(nextType) {
    const d = this.director; const sec = d.section;
    const bis = this.bar - sec.start; sec.len = Math.max(bis + 1, bis + (sec.phrase - (bis % sec.phrase)) % sec.phrase || bis + 1);
    d.forced = nextType; d.clearQueue(); d.ensureQueue(this.rng);
  }

  // ------------------------------------------------------------ the bar
  nextBar() {
    if (this.piece.on) return this.piece.bar();
    this.planLog = [];
    const d = this.director;
    if (!d.section || this.bar >= d.section.start + d.section.len) this.advanceSection();
    const sec = d.section; const bis = this.bar - sec.start; const bip = bis % sec.phrase;
    // temporary loss of harmonic stability: a different chord every bar for a few bars
    if ((this.unstableUntil || 0) > this.bar && this.mode !== 'manual' && !(this.forcedChord && this.forcedChord.until > this.bar)) { this.forcedChord = { deg: (this.chordAt(0).deg + this.rng.pick([1, 2, 4, 5, 6])) % 7, seventh: this.rng.chance(0.5), from: this.bar, until: this.bar + 1, unstable: true }; }
    // tempo glides toward its target
    if (Math.abs(this.targetBpm - this.bpm) > 0.01) this.bpm = +(this.bpm + clamp(this.targetBpm - this.bpm, -1, 1)).toFixed(2);
    // intro layering
    if (sec.pending && sec.pending.length && bis > 0 && bis % 4 === 0) { const [id, lvl] = sec.pending.shift(); if (this.canModify(id)) { this.agents[id].level = lvl; this.say('arrange', `${this.agents[id].name} enters`); } }
    // scheduled actions
    const due = d.scheduled.filter((x) => x.bar <= this.bar); d.scheduled = d.scheduled.filter((x) => x.bar > this.bar);
    for (const act of due) this.execute(act);
    // phrase-level development
    if (bis > 0 && bip === 0 && this.mode !== 'manual' && !this.freezeAll) { this.phraseDecision(sec); this.riffEnginePhrase(sec, this.pendingAuto); const po = this.obsession.pendingOrchestration; if (po && po.state === 'obsessed') this.obsessionOrchestrate(po, sec, this.rng); this.negotiation.phrase(sec, this.contextForBar()); }
    if (this.gov.active()) this.gov.bar();
    else if (!this.freezeAll) { this.enforceBudget(); this.composer.bar(); }

    const ctx = this.contextForBar();
    const next = d.queue[0];
    ctx.flags = d.flagsFor(sec, bis, bis === sec.len - 1 ? next : null, this.rng);
    if (this.forceFill) { ctx.flags.fill = true; ctx.flags.bigFill = true; this.forceFill = false; }
    if (this.mode === 'manual' || this.freezeAll) { ctx.flags = { gap: ctx.flags.gap && this.forceGap ? ctx.flags.gap : undefined }; }
    if (this.forceGap) { ctx.flags.gap = this.forceGap; this.forceGap = null; }
    if (this.forceImpact) { ctx.flags.impact = true; ctx.flags.impactForced = true; this.forceImpact = false; }
    if (this.mode !== 'manual' && !this.freezeAll) this.tension.bar(sec, bis, bis >= sec.len - 8 ? next : null, ctx.flags, this.pendingAuto);
    if (!this.freezeAll) this.composer.flags(ctx);
    this.lastCtx = ctx;
    const byAgent = this.renderAll(ctx);
    if (this.interruptNext && (this.gov.active() || !this.composer.allows(this.interruptNext))) this.interruptNext = null; // an agent outside the plan cannot interrupt
    if (this.interruptNext && (ctx.flags.gap || ctx.flags.space)) { /* never inside a planned silence: the interruption waits */ }
    else if (this.interruptNext) { const c = applyInterrupt(byAgent, this.interruptNext, ctx, !(this.interruptNext === 'noise' && this.noiseOff() && !this.composer.humanHeld('noise'))); this.say('negotiation', `${this.agents[this.interruptNext].name} interrupts the bar: drums cut from step 12 (${c} hits removed), chop`); this.interruptNext = null; }
    // structural fingerprint → staleness (patterns, not notes: random hats don't count as change)
    const sfp = AGENT_IDS.map((id) => { const a = this.agents[id]; return a.enabled + a.level + a.relation + (a.pattern ? fingerprint(a.pattern) : ''); }).join('#') + this.prog.id + this.key.root + this.key.mode;
    if (sfp === this.structFp) this.staleBars++; else this.staleBars = 0; this.structFp = sfp;
    for (const id of AGENT_IDS) { const a = this.agents[id]; const fp = a.level + a.relation + (a.pattern ? fingerprint(a.pattern) : ''); if (fp === a._sfp) a.repeatCount++; else a.repeatCount = 0; a._sfp = fp; }
    this.evaluator.globalRepeat = this.staleBars;
    this.obsession.observe(byAgent);
    this.anti.observeBar(byAgent, ctx);
    this.conflicts.bar(byAgent, ctx);
    this.negotiation.bar(byAgent);
    // VOID GUARD — the music must not disappear by accident: two bars without any melodic/harmonic voice → bring the pad and the stabs
    const melodic = ['bass', 'acid', 'riff', 'stab', 'lead', 'atmos'].reduce((s, id) => s + (byAgent[id] || []).length, 0);
    this.voidBars = melodic === 0 && !ctx.flags.gap && sec.type !== 'INTRO' ? (this.voidBars || 0) + 1 : 0;
    if (this.voidBars >= 2 && this.mode !== 'manual' && !(this.composer.plan && !this.composer.plan.open)) { // with a plan, space is decided by the plan, not filled by reflex
      for (const id of ['atmos', 'stab']) { const a = this.agents[id]; if (!a.enabled || a.frozen) continue; a.level = Math.max(a.level, id === 'atmos' ? 2 : 1); if (!a.pattern) a.ensurePattern(this.rng, this.contextForBar(), this); }
      this.say('evaluate', 'Void detected (no harmonic voice for 2 bars) — bringing in the pad and the stabs'); this.voidBars = 0;
    }
    const signals = this.evaluator.observeBar(this, ctx, byAgent);
    if (this.mode !== 'manual' && !this.freezeAll) this.react(signals, ctx);
    // automation
    const auto = [...d.automationFor(sec, bis, this.rng)];
    if (bis === 0) auto.push(...colourAuto(this, sec)); /* section colour: dry, clear, natural, wide or raw */
    if (ctx.autoAdd) auto.push(...ctx.autoAdd);
    if (this.agents.acid.playing && this.mode !== 'manual') { const human = this.bar - (this.userTouched['snd.acid'] ?? -999) < 32; auto.push(...this.agents.acid.automation(ctx).filter((x) => !(human && x.key === 'acid.res'))); }
    for (const g of this.gestures) {
      const loopSteps = g.bars * 16; const offset = ((this.bar - g.startBar) % g.bars) * 16;
      for (const p of g.points) if (p.s >= offset && p.s < offset + 16) auto.push({ s: p.s - offset, key: g.key, to: p.v, dur: 0, gesture: true });
    }
    const gains = this.mode === 'manual' ? null : this.mixEngineer(sec, auto);
    if (gains && bis === 0) this.say('mix', 'Mix: ' + AGENT_IDS.filter((id) => this.agents[id].level > 0 && gains[id] !== 0).map((id) => `${this.agents[id].name} ${gains[id] > 0 ? '+' : ''}${gains[id]}dB`).join(' · ') || 'Mix: all at unity');
    this.performer.bar(sec, bis, bis === sec.len - 1 ? next : null, auto);
    for (const a of this.pendingAuto.splice(0)) auto.push(a);
    this.pendingParams.push(...this.bodyParams()); for (const p of this.pendingParams.splice(0)) auto[this.gov.on ? 'unshift' : 'push']({ s: 0, key: p.key, to: p.value, dur: 0 });
    if (this.gov.active()) this.gov.finish(auto);
    return this.finishBar(byAgent, ctx, auto, sec, bis);
  }
  finishBar(byAgent, ctx, auto, sec, bis) { // the bar leaves the brain
    const notes = [];
    for (const id of AGENT_IDS) for (const n of bend(this, id, id === 'lead' ? this.voiceLead(byAgent[id], ctx) : byAgent[id], ctx) || []) notes.push({ ...n, ag: AGENT_INDEX[id] }); /* DARK LEAD: voiced after the brain has decided */
    { const carve = this.leadStyle !== 'classic' && (byAgent.lead || []).length > 0 ? 1 : (byAgent.riff || []).length > 0 ? (sec.orch && sec.orch.fg[0] === 'riff' ? 0.8 : 0.5) : 0; /* the riff gets room too: more when it leads */ if (carve !== (this.leadCarve || 0)) { auto.push({ s: 0, key: 'm.leadCarve', to: carve, dur: carve ? 2 : 16 }); if (carve) auto.push({ s: 0, key: 'm.carveF', to: carve === 1 ? 420 : 850, dur: 0 }); this.leadCarve = carve; } } /* the pad makes room for the dark lead (they share a register) */
    const plan = {
      bar: this.bar, bpm: this.bpm, swing: this.swing, notes, auto,
      section: { type: sec.type, id: sec.id, barInSection: bis, len: sec.len }, chord: chordName(this.key, ctx.chord), log: this.planLog,
    };
    this.bar++;
    return plan;
  }
  sendBar(byAgent, ctx, auto, sec, bis) { // FORM: PIECE — your gestures and what the knobs were told, then out
    for (const g of this.gestures) { const offset = ((this.bar - g.startBar) % g.bars) * 16; for (const p of g.points) if (p.s >= offset && p.s < offset + 16) auto.push({ s: p.s - offset, key: g.key, to: p.v, dur: 0, gesture: true }); }
    for (const a of this.pendingAuto.splice(0)) auto.push(a); this.pendingParams.push(...this.bodyParams()); for (const p of this.pendingParams.splice(0)) auto.unshift({ s: 0, key: p.key, to: p.value, dur: 0 }); if (this.gov.active()) this.gov.finish(auto);
    return this.finishBar(byAgent, ctx, auto, sec, bis);
  }
  voiceLead(notes, ctx) { if (this.leadStyle === 'classic') return notes; if (!this.piece.on || !notes) return darkLead(notes, ctx); const l = new Map(notes.map((n) => [n.s, n.l])); return darkLead(notes, ctx).map((n) => ({ ...n, l: l.get(n.s) ?? n.l })); } /* a written silence stays a silence */

  renderAll(ctx, from = null) {
    if (this.piece.on && this.piece.n) return this.piece.render(ctx, from);
    const byAgent = from ? { ...this.lastBarNotes } : {};
    let started = !from;
    for (const id of RENDER_ORDER) {
      if (id === from) started = true;
      if (!started) { if (this.lastCtx && this.lastCtx.bus[id]) ctx.bus[id] = this.lastCtx.bus[id]; continue; }
      const a = this.agents[id];
      const solo = AGENT_IDS.some((x) => this.mixer[x].solo);
      let notes = a.enabled ? a.render(ctx) : [];
      notes = notes.filter((n) => n.s >= 0 && n.s < 16 && Number.isFinite(n.n));
      a.publish(ctx, notes); a.lastNotes = notes; a.recordHistory(notes);
      byAgent[id] = notes;
      void solo;
    }
    this.applyRelations(byAgent, ctx);
    this.arbitrate(byAgent, ctx);
    this.composer.gate(byAgent, ctx);
    if (this.form === 'song') this.song.feel(byAgent, ctx); // SONG FORM: half time, stop time, the end of the song
    if (this.gov.active()) this.gov.gate(byAgent, ctx); else if (this.gov.on) this.gov.compose(byAgent, ctx);
    this.lastBarNotes = byAgent;
    return byAgent;
  }

  // RELATIONAL BEHAVIOURS — decided by the conductor per section, applied to real notes every bar
  assignRelations(sec, rng) {
    const t = sec.type; const tense = ['TENSION', 'BUILD', 'BURST'].includes(t); const release = ['DROP', 'RELEASE'].includes(t);
    const R = {};
    R.riff = { mode: rng.weighted({ ANSWER: 1, REINFORCE: 0.5, CONTRADICT: tense ? 0.8 : 0.15 }), target: 'snare' };
    R.stab = { mode: rng.weighted({ REINFORCE: 1, ANSWER: 0.9, MIRROR: 0.4 }), target: 'riff' };
    R.acid = { mode: tense ? rng.weighted({ CONTRADICT: 1.2, FOLLOW: 0.4 }) : rng.weighted({ FOLLOW: 0.7, ANSWER: 0.6, CONTRADICT: 0.25 }), target: 'bass' };
    R.lead = { mode: rng.weighted({ ANSWER: 1, TRANSFORM: 0.8, MIRROR: 0.3 }), target: 'riff' };
    R.noise = { mode: rng.chance(0.6) ? 'INTERRUPT' : 'ANSWER', target: 'snare' };
    const bassMode = tense ? rng.weighted({ CONTRADICT: 0.7, AVOID: 1 }) : rng.weighted({ AVOID: 1, FOLLOW: 0.5 });
    this.agents.bass.relation = bassMode === 'FOLLOW' ? 'follow' : bassMode === 'CONTRADICT' ? 'contradict' : 'avoid'; // bass↔kick is rendered inside the bass agent
    R.bass = { mode: bassMode, target: 'kick', internal: true };
    // the conductor resolves conflicts for a release, or leaves them open while tension is wanted
    if (release) for (const [id, r] of Object.entries(R)) if (r.mode === 'CONTRADICT') { r.mode = id === 'stab' ? 'REINFORCE' : 'FOLLOW'; this.say('relation', `Conflict resolved for the ${t.toLowerCase()}: ${this.agents[id].name} now ${r.mode}s ${this.agents[r.target].name}`); }
    const open = Object.entries(R).filter(([, r]) => r.mode === 'CONTRADICT').map(([id, r]) => `${this.agents[id].name}↯${this.agents[r.target].name}`);
    if (open.length) this.say('relation', `Conflict left open (tension): ${open.join(', ')}`);
    for (const [id, r] of Object.entries(R)) { const u = this.rel[id]; if (u && ((u.human && u.until > this.bar) || (u.negotiated && u.until > this.bar) || (u.conflict && this.conflicts && this.conflicts.active))) R[id] = u; }
    this.rel = R;
  }
  applyRelations(byAgent, ctx) {
    if (this.mode === 'manual') return;
    for (const [id, r] of Object.entries(this.rel || {})) {
      if (r.internal || !this.agents[id] || !this.agents[id].playing || this.agents[id].frozen || !byAgent[id] || !byAgent[id].length) continue;
      if (r.mode === 'INTERRUPT') { if (ctx.barInPhrase === ctx.phraseLen - 1 && ctx.rng.chance(0.5)) { const c = applyInterrupt(byAgent, id, ctx, !(id === 'noise' && this.noiseOff() && !this.composer.humanHeld('noise'))); this.relStats[id] = (this.relStats[id] || 0) + c; } continue; }
      if (!byAgent[r.target] || !byAgent[r.target].length) continue; // a relation needs a partner: never silence an agent because its target rests
      const res = applyRelation(r.mode, byAgent[id], byAgent[r.target], ctx, ctx.rng, r);
      byAgent[id] = res.notes.filter((n) => n.s >= 0 && n.s < 16); this.relStats[id] = (this.relStats[id] || 0) + res.changed;
    }
  }
  counterOf(p, rng) { return counterRiff(p, rng); }

  // THEME RETURNS (motif obsession): bring an important idea back, transformed
  themeReturn({ theme, how }) {
    const rng = this.rng; const A = this.agents; const src = this.memory.getMotif(theme.motifId); if (!src) return;
    const th = this.obsession.theme(theme.motifId) || theme;
    const others = ['riff', 'lead', 'acid', 'bass', 'stab'].filter((x) => x !== theme.agent && A[x].enabled && this.canModify(x));
    let agent = theme.agent; let p = src.pattern; const label = how; let extra = null;
    if (how === 'handover' && others.length) { agent = rng.pick(others); p = adaptPattern(p, agent, rng); }
    else if (how === 'counter') { agent = rng.pick(['lead', 'stab'].filter((x) => A[x].enabled)) || 'lead'; p = counterRiff(adaptPattern(p, agent === 'stab' ? 'riff' : agent, rng), rng); }
    else if (how === 'octave') p = T.octave(p, rng.chance(0.5) ? 1 : -1);
    else if (how === 'register') p = T.octave(T.octave(p, 1), 1); // an unexpected register: two octaves away
    else if (how === 'fragment') p = T.fragment(p);
    else if (how === 'invert') p = T.invert(p);
    else if (how === 'contract') p = T.contract(p);
    else if (how === 'augment') p = T.augment(p);
    else if (how === 'reharm') p = T.reharm(p, rng.pick([2, -2, 4]));
    else if (how === 'rhythm') { const o = this.obsession.themes.filter((x) => !x.retired && x.motifId !== theme.motifId).map((x) => this.memory.getMotif(x.motifId)).filter(Boolean); const r = o.length ? rng.pick(o).pattern : T.displace(p, 3); p = T.rhythmOf(p, r); }
    else if (how === 'function') { agent = theme.agent === 'bass' ? (A.riff.enabled ? 'riff' : 'lead') : 'bass'; p = adaptPattern(p, agent, rng); } // the riff becomes the bassline (or the reverse)
    else if (how === 'aggressive') { p = T.octave(T.varyPitch(p, rng, 1), 1); this.setTimbre(agent, 'drive', clamp((A[agent].timbre.drive ?? 0.5) + 0.25)); }
    else if (how === 'distort') { th.distortion = clamp((th.distortion || 0) + 0.15); this.setTimbre(agent, 'drive', clamp((A[agent].timbre.drive ?? 0.5) + th.distortion)); if (this.canModify('noise') && A.noise.enabled) { A.noise.role = 'texture'; A.noise.level = Math.max(A.noise.level, 1); extra = 'noise doubles it as texture'; } }
    else if (how === 'timbre') this.choosePalette([agent], `theme ${theme.motifId} in a new colour`);
    else if (how === 'farewell') p = T.fragment(T.octave(p, 1));
    if (how === 'fragmentAcross' && others.length) { // the idea split across two agents: the first half here, the answer there
      const b2 = rng.pick(others); const q = adaptPattern(T.displace(T.fragment(T.displace(p, 8)), 8), b2, rng); p = T.fragment(p);
      if (this.canModify(b2)) { const m2 = this.memory.addMotif({ kind: A[b2].motifKind(), agent: b2, pattern: q, bar: this.bar, parent: src.id, origin: 'recall', transform: 'theme fragmentAcross', fitness: src.fitness }); A[b2].setPattern(q, m2.id, this, `theme ${theme.motifId} (second half)`); A[b2].level = Math.max(A[b2].level, 1); extra = `second half answered by ${A[b2].name}`; }
    }
    if (!this.canModify(agent)) return;
    // an evolution must keep a trace of where it came from (the counter-melody is complementary by design)
    if (how !== 'counter' && how !== 'return' && similarity(src.pattern, p) < 0.2) { p = T.varyPitch(agent === theme.agent ? src.pattern : adaptPattern(src.pattern, agent, rng), rng, 1); if (similarity(src.pattern, p) < 0.2) p = agent === theme.agent ? T.octave(src.pattern, 1) : T.fragment(adaptPattern(src.pattern, agent, rng)); extra = (extra ? extra + ' · ' : '') + 'pulled back toward the original'; }
    const m = how === 'return' ? src : this.memory.addMotif({ kind: A[agent].motifKind(), agent, pattern: p, bar: this.bar, parent: src.id, origin: src.origin === 'user' ? 'user-derived' : 'recall', transform: `theme ${how}`, fitness: src.fitness });
    if (!A[agent].setPattern(p, m.id, this, `theme ${theme.motifId} (${how})`)) return; this.lastReturn = { agent, bar: this.bar, theme: theme.motifId }; A[agent].level = how === 'fragment' || how === 'farewell' ? 1 : 2;
    const sim = similarity(src.pattern, p);
    this.obsession.recordVariation(th, m.id, { how, agent, sim, bar: this.bar });
    this.say('obsession', `Theme ${theme.name} returns — ${label}${agent !== theme.agent ? ` through ${A[agent].name}` : ''} → ${m.id} · ${Math.round(sim * 100)}% of the original${extra ? ` · ${extra}` : ''}${th.state ? ` · ${th.state}` : ''}`);
    if (how === 'farewell') this.obsession.retire(th, 'farewell statement');
  }

  // RHYTHMIC ARBITRATION — the band agrees on who speaks on each step.
  arbitrate(byAgent, ctx) {
    if (this.mode === 'manual') return;
    const A = this.agents; const fg = this.director.section && this.director.section.orch ? this.director.section.orch.fg : [];
    const step = (n) => Math.floor(n.s + 1e-6); const SP = this.space();
    // NOISE REPLACES THE DRUMS: the hat and snare rhythm survives, played by industrial noise (never on human-protected drums)
    if (A.noise.role === 'replace' && A.noise.playing && !A.noise.frozen) {
      const moved = []; const iron = (n, kind, v) => moved.push({ s: n.s, n: kind, v: clamp(n.v * v, 0.2, 1), l: n.l || 1 });
      if (byAgent.hat && this.canModify('hat')) { byAgent.hat = byAgent.hat.filter((n) => { if (n.n === 49) return true; iron(n, NOISE_N.iron, n.n === 46 ? 0.9 : 0.7); return false; }); }
      if (byAgent.snare && this.canModify('snare')) { byAgent.snare = byAgent.snare.filter((n) => { iron(n, NOISE_N.ironSnare, 1); return false; }); }
      byAgent.noise = (byAgent.noise || []).concat(moved);
    }
    // background agents thin out (deterministic: same bar → same choice)
    for (const id of ['acid', 'riff', 'stab', 'lead', 'noise']) {
      if (A[id].level !== 1 || A[id].frozen || !byAgent[id] || (id === 'stab' && ['disco', 'punct'].includes(A.stab.mode))) continue;
      byAgent[id] = byAgent[id].filter((n) => step(n) % 4 === 0 || ((step(n) * 7 + (this.gov.active() ? 0 : ctx.bar * 3)) % 10) / 10 < SP.bgKeep);
    }
    // backbeat belongs to the snare
    const snareSteps = new Set((byAgent.snare || []).filter((n) => n.v > 0.5).map(step));
    for (const id of SP.avoidSnare) {
      if (!byAgent[id] || A[id].frozen) continue;
      if (id === 'riff' && fg[0] === 'riff') continue; // a leading riff may hit with the snare
      byAgent[id] = byAgent[id].filter((n) => !snareSteps.has(step(n)));
    }
    // mid-band hierarchy: lower priority voices yield colliding onsets
    const order = [...fg.filter((x) => SP.midPriority.includes(x)), ...SP.midPriority.filter((x) => !fg.includes(x))];
    const taken = new Set();
    for (const id of order) {
      if (!byAgent[id]) continue;
      // strict: lower voices yield every collision · soft: only background voices yield · off: collisions are intentional
      const yieldNow = SP.midArbitration === 'strict' || (SP.midArbitration === 'soft' && A[id].level === 1);
      if (!A[id].frozen && taken.size && yieldNow && !(id === 'stab' && ['disco', 'punct'].includes(A.stab.mode))) byAgent[id] = byAgent[id].filter((n) => !taken.has(step(n)) || (id === 'stab' && SP.midArbitration !== 'strict' && step(n) % 4 !== 0)); // offbeat stabs may reinforce the riff
      for (const n of byAgent[id]) taken.add(step(n));
    }
    // METER DRIFT: hats (and percussive noise) slide into a 3-step cycle that runs across the barline, more and more, then snap back
    const sec = this.director.section;
    if (sec && sec.drift && this.mode !== 'manual') {
      const bis = ctx.barInSection; const prog = bis / sec.len;
      if (bis < sec.len - 1) for (const id of ['hat', 'noise']) {
        if (!byAgent[id] || !byAgent[id].length || A[id].frozen || !this.canModify(id)) continue;
        const src = byAgent[id].filter((n) => n.n !== 49); const keep = byAgent[id].filter((n) => n.n === 49); if (!src.length) continue;
        const drifted = []; for (let s = 0; s < 16; s++) if ((bis * 16 + s) % 3 === 0) { const o = src[drifted.length % src.length]; drifted.push({ ...o, s, l: Math.min(o.l || 1, 2) }); }
        byAgent[id] = keep.concat(((bis * 7 + ctx.bar) % 10) / 10 < 0.25 + prog * 0.9 ? drifted : src);
      }
    }
    // NEGATIVE SPACE is enforced on the final notes: a gap silences everyone (the FX may sound inside it — a reverse, a riser),
    // and an isolated section contains one voice only
    if (ctx.flags.gap) for (const id of Object.keys(byAgent)) if (id !== 'fx' && byAgent[id]) byAgent[id] = byAgent[id].filter((n) => n.s < ctx.flags.gap);
    if (sec && sec.isolated && this.mode !== 'manual') for (const id of Object.keys(byAgent)) if (id !== sec.isolated && id !== 'fx' && byAgent[id] && this.canModify(id)) byAgent[id] = [];
    if (sec && sec.noImpact && ctx.barInSection === 0) for (const id of ['fx', 'hat']) if (byAgent[id]) byAgent[id] = byAgent[id].filter((n) => !(n.s === 0 && (n.n === 72 || n.n === 49)));
    for (const id of Object.keys(byAgent)) if (A[id]) A[id].lastNotes = byAgent[id];
  }

  // Re-render the current bar after a live intervention (the worker swaps unsent notes).
  rerender(fromId) {
    if (!this.lastCtx) return null;
    const ctx = { ...this.lastCtx, bus: { ...this.lastCtx.bus }, rerender: true };
    const savedBar = this.bar; this.bar = this.lastCtx.bar;
    const start = RENDER_ORDER.indexOf(fromId) >= 0 ? fromId : 'kick';
    const byAgent = this.renderAll(ctx, start);
    this.bar = savedBar; this.lastCtx = ctx;
    const ids = RENDER_ORDER.slice(RENDER_ORDER.indexOf(start));
    const notes = [];
    for (const id of ids) for (const n of bend(this, id, id === 'lead' ? this.voiceLead(byAgent[id], ctx) : byAgent[id], ctx) || []) notes.push({ ...n, ag: AGENT_INDEX[id] });
    return { bar: ctx.bar, agents: ids.map((id) => AGENT_INDEX[id]), notes };
  }

  // ------------------------------------------------------------ mix engineer (role-based gain)
  mixEngineer(sec, auto) {
    const A = this.agents; const fg = sec.orch ? sec.orch.fg : []; const E = MIXENG; const t = sec.type;
    const room = this.space().atmosSections.includes(t);
    const energy = clamp(sec.energy * 0.75 + this.macros.energy * 0.25);
    const out = {};
    for (const id of AGENT_IDS) {
      const a = A[id]; let g = 0;
      if (a.level === 1) g += a.kind === 'drum' ? E.drumBackground : id === 'stab' && ['disco', 'punct'].includes(a.mode) ? -2 : E.background; // stabs are punctuation: they must hit even from the background
      if (a.level === 2 && fg[0] === id && ['riff', 'stab', 'lead', 'acid'].includes(id)) g += E.frontBoost;
      if (id === 'noise') g += ['BURST', 'TENSION'].includes(t) || ['perc', 'counter', 'texture', 'replace', 'contour', 'harmonic', 'feedback'].includes(a.role) ? E.noiseBurst + ({ replace: 1.5, texture: -2, contour: -2, harmonic: -1, feedback: -1 }[a.role] || 0) : E.noise;
      if (id === 'fx') g += E.fx;
      if (!this.drumNoise) g += { snare: -3, hat: -3.5, fx: -2.5 }[id] || 0; // CLEAN KIT: the noise-made drums sit under the kick and the bass
      if (id === 'atmos' && !room) g += a.carpet ? E.atmosOutsideRoom / 2 : E.atmosOutsideRoom; // a planned carpet is meant to be heard, softly
      if (id === 'bass' && fg[0] === 'bass') g += 1.5; // the bass in front is really in front
      if (id === 'hat') g += (energy - 0.7) * E.hatEnergySlope;
      if (id === 'kick' && t === 'BREAKDOWN') g += E.breakdownKick;
      if (id === 'acid' && fg[0] === 'bass') g += a.func === 'groove' || a.func === 'response' ? E.lowEndYield / 3 : E.lowEndYield;
      if (id === 'bass' && fg[0] === 'acid') g += E.lowEndYield / 2;
      g += ((PERSONA_MIX[this.P.dominant] || {}).gain || {})[id] || 0;
      g = Math.round((clamp(g, E.clamp[0], E.clamp[1]) + ((E.balance || {})[id] || 0)) * 2) / 2;
      if (id === 'atmos') g += this.gov.padLift();
      out[id] = g;
      if (this.mixGain[id] !== g) { auto.push({ s: 0, key: `${id}.again`, to: g, dur: (this.mixGain[id] ?? 0) <= -40 ? 0 : E.rampSteps }); this.mixGain[id] = g; }
    }
    return out;
  }

  // ------------------------------------------------------------ space budget (anti-clutter)
  enforceBudget() {
    const sec = this.director.section; if (!sec || this.mode === 'manual') return;
    const A = this.agents; const fg = sec.orch ? sec.orch.fg : [];
    const LAYER = ['bass', 'acid', 'riff', 'stab', 'lead', 'atmos', 'noise'];
    const SP = this.space(); const budget = SP.budgetFor(sec.energy);
    const human = (id) => !!A[id].userTouch && this.protectedFor(id) || A[id].locked;
    const prio = (id) => (human(id) ? 100 : 0) + (fg.includes(id) ? 10 : 0) + (id === 'bass' ? 5 : 0) + (this.core && this.core.has(id) ? 4 : 0) + (id === 'acid' && sec.acidFunc && sec.acidFunc !== 'none' ? 3 : 0) + (this.P.focus[id] ?? 0.3) * 3 + (A[id].level === 2 ? 2 : 0);
    const cut = (ids, why) => { for (const id of ids) if (!human(id) && A[id].level > 0) { A[id].level = 0; this.say('space', `${A[id].name} steps out — ${why}`); } };
    if (!SP.atmosSections.includes(sec.type) && A.atmos.level > 0 && !fg.includes('atmos') && !human('atmos') && !(this.composer.plan && this.composer.plan.carpet)) cut(['atmos'], 'no room for a pad here');
    const acidBusy = A.acid.level > 0 && sec.acidFunc && sec.acidFunc !== 'none'; // percussive noise is free only while the acid is not also colouring the groove
    const on = LAYER.filter((id) => A[id].enabled && A[id].level > 0 && !(id === 'noise' && PERC_NOISE.has(A.noise.role) && !acidBusy)).sort((a, b) => prio(b) - prio(a));
    if (on.length > budget) cut(on.slice(budget), `space budget ${budget} layers`);
    const mids = LAYER.filter((id) => ['riff', 'stab', 'lead'].includes(id) && A[id].enabled && A[id].level > 0).sort((a, b) => prio(b) - prio(a));
    if (mids.length > SP.maxMid) cut(mids.slice(SP.maxMid), 'too many voices in the mid band');
    const midFg = mids.filter((id) => A[id].level === 2);
    if (SP.midArbitration === 'strict') for (const id of midFg.slice(1)) if (!human(id)) A[id].level = 1;
  }

  // ------------------------------------------------------------ phrase-level decisions
  phraseDecision(sec) {
    const rng = this.rng; const t = sec.type;
    if (['BUILD', 'BURST'].includes(t)) return;
    const evo = this.macros.evolution;
    if (!rng.chance(0.18 + evo * 0.35)) { if (this.isHypnotic() && rng.chance(0.3)) this.say('hold', `Hypnotic repetition: holding ${sec.orch.fg.map((id) => this.agents[id].motifId).join('/')} — letting the filter move instead`); return; }
    const w = {
      addLayer: t === 'BREAKDOWN' ? 0.2 : 0.8, removeLayer: t === 'VALLEY' || t === 'BREAKDOWN' ? 0.9 : 0.45, rotateFocus: 0.6,
      newMotif: t === 'DEVELOPMENT' ? 0.4 : 0.1, recall: (t === 'DEVELOPMENT' || t === 'GROOVE' || t === 'VALLEY' ? 1.5 : 0.4) * (this.bar > 128 ? 1 : 0.1),
      themeReturn: this.obsession.themes.some((x) => !x.retired) ? 0.7 : 0, develop: t === 'DROP' || t === 'RELEASE' ? 0.6 : 0.5, relation: 0.2 + this.chaos() * 0.5, drums: 0.5, hold: this.isHypnotic() ? 1.6 : 0.6,
    };
    const action = rng.weighted(w);
    this.execute({ action, why: 'phrase' });
  }

  execute(act) {
    if (this.gov.active() && ['addLayer', 'removeLayer', 'rotateFocus', 'restore', 'recall'].includes(act.action)) return; // GOVERNED: entries and exits are written in the score
    const rng = this.rng; const sec = this.director.section; const A = this.agents;
    const melodic = ['riff', 'acid', 'lead', 'stab', 'bass'];
    const pickMod = (ids) => rng.shuffle(ids.filter((id) => this.canModify(id)))[0];
    switch (act.action) {
      case 'addLayer': {
        const id = pickMod(AGENT_IDS.filter((x) => A[x].level === 0 && x !== 'fx'));
        if (!id) return;
        A[id].level = 1; A[id].ensurePattern(rng, this.contextForBar(), this);
        this.say('arrange', act.msg || `Adding ${A[id].name} in the background (${A[id].motifId || 'texture'})`); break;
      }
      case 'removeLayer': {
        const id = pickMod(AGENT_IDS.filter((x) => A[x].level > 0 && !['kick', 'fx'].includes(x) && !(sec.orch && sec.orch.fg.includes(x))));
        if (!id) return;
        const back = this.bar + rng.pick([8, 16]); A[id].level = 0;
        this.director.schedule(back, { action: 'restore', agent: id, level: 1 }, `${A[id].name} returns`);
        this.say('arrange', `Arrangement needs space. Removing ${A[id].name} for ${back - this.bar} bars`); break;
      }
      case 'pause': { this.forceGap = 2; this.director.schedule(this.bar + 1, { action: 'impactReturn' }, 'return after silence'); this.say('anti', 'An unresolved pause — almost nothing for a bar'); break; }
      case 'impactReturn': { this.forceImpact = true; this.say('anti', 'Return after silence'); break; }
      case 'restore': { if (this.canModify(act.agent) && sec.type !== 'BREAKDOWN') { A[act.agent].level = act.level; this.say('arrange', act.msg || `${A[act.agent].name} returns`); } break; }
      case 'rotateFocus': {
        const cur = sec.orch.fg[0]; const cands = melodic.filter((x) => x !== cur && this.canModify(x));
        const id = cands.length ? rng.weighted(cands.map((x) => [x, (this.P.focus[x] ?? 0.4) + 0.1])) : null;
        if (!id) return;
        A[id].level = 2; A[id].ensurePattern(rng, this.contextForBar(), this);
        if (cur && this.canModify(cur) && cur !== 'bass') A[cur].level = 1;
        sec.orch.fg = [id, ...sec.orch.fg.filter((x) => x !== id && x !== cur)].slice(0, 2); this.director.focus = id;
        this.say('arrange', `${A[id].name} engine is taking the foreground.${cur ? ` ${A[cur].name} temporarily reduced.` : ''}`); break;
      }
      case 'newMotif': {
        const id = act.agent || pickMod(['riff', 'acid', 'lead', 'stab', 'bass']);
        if (!id) return;
        if (!act.scheduled) { this.director.schedule(this.bar + 4, { action: 'newMotif', agent: id, scheduled: true }, `new ${A[id].name} motif`); this.say('plan', `Introducing a ${id === 'riff' ? 'distorted counter-riff' : `new ${A[id].name} motif`} in four bars`); return; }
        if (!this.canModify(id)) return;
        const ctx = this.contextForBar(); const style = id === 'riff' ? rng.weighted(this.P.riffStyles) : id === 'bass' ? rng.weighted(this.P.bassStyles) : null;
        const p = A[id].generate(rng, ctx, style); if (!p) return;
        const sim = this.memory.findSimilar(p, A[id].motifKind());
        const m = this.memory.addMotif({ kind: A[id].motifKind(), agent: id, pattern: p, bar: this.bar });
        if (!A[id].setPattern(p, m.id, this, `new motif ${m.id}`)) return; A[id].level = Math.max(A[id].level, 2);
        if (id === 'riff') this.setTimbre('riff', 'drive', clamp(A.riff.timbre.drive + 0.15));
        this.say('motif', `${A[id].name} plays new motif ${m.id}${sim.sim > 0.7 ? ` (echoes ${sim.motif.id} ${Math.round(sim.sim * 100)}%)` : ''}`); break;
      }
      case 'recall': return this.recallMotif(act);
      case 'themeReturn': { const r = this.obsession.scheduleReturn(this.director.section, rng) || (() => { const th = this.obsession.themes.filter((x) => !x.retired).sort((a, b) => b.importance - a.importance)[0]; return th ? { theme: th, how: rng.pick(['handover', 'octave', 'counter']) } : null; })(); if (r) this.themeReturn(r); break; }
      case 'develop': {
        const id = act.agent || pickMod(sec.orch.fg.length ? sec.orch.fg : melodic);
        if (act.why === 'plan: develop' && id && A[id]) A[id].planHoldUntil = 0; // the plan itself asked for this development
        if (!id || !A[id].pattern) return;
        const T_ = this.memory.identity.tendencies;
        const op = rng.weighted({ displace: 0.5 + T_.syncopation * 0.5, invert: 0.1 + this.chaos() * 0.3, octave: 0.5 + T_.octaveJumps, fragment: 0.15, varyPitch: 1.2, transpose: 0.2, retrograde: 0.05 + this.chaos() * 0.2 });
        const p = op === 'displace' ? T.displace(A[id].pattern, rng.pick([1, 2, -2])) : op === 'octave' ? T.octave(A[id].pattern, rng.chance(0.6) ? 1 : -1) : op === 'transpose' ? T.transpose(A[id].pattern, rng.pick([2, 3, -2, 4])) : op === 'varyPitch' ? T.varyPitch(A[id].pattern, rng, 1) : T[op](A[id].pattern);
        const m = this.memory.addMotif({ kind: A[id].motifKind(), agent: id, pattern: p, bar: this.bar, parent: A[id].motifId, transform: op, fitness: (this.memory.getMotif(A[id].motifId) || {}).fitness ?? 0.5 });
        const from = A[id].motifId; if (!A[id].setPattern(p, m.id, this, `developing ${from} (${op})`)) return;
        this.say('motif', `Developing ${A[id].name} motif ${from} → ${m.id} (${op})`); break;
      }
      case 'relation': {
        const id = pickMod(['bass', 'riff', 'acid', 'stab', 'lead', 'hat', 'kick', 'noise']); if (!id) return;
        const def = AGENT_DEFS.find((x) => x.id === id); const r = this.relationPick(id, def.relations.filter((x) => x !== A[id].relation), rng);
        if (!r || r === A[id].relation) return; A[id].relation = r;
        this.say('relation', `${A[id].name} switches behaviour → ${r.toUpperCase()}`); break;
      }
      case 'drums': {
        const id = pickMod(['hat', 'snare', 'kick']); if (!id) return;
        const out = mutate(this, { target: id, type: rng.pick(['rhythmic', 'density']), intensity: 0.3 + this.chaos() * 0.4 }, rng);
        if (out.length) this.say('mutate', `Groove refresh: ${out.join('; ')}`); break;
      }
      case 'hold': this.say('hold', 'Hypnotic hold: repetition is working, keeping the loop intact'); break;
      case 'djReturn': this.performer.ramp(this.pendingAuto, act.id, act.to, act.bars, null); break;
      case 'djAuto': this.pendingAuto.push({ s: 0, key: act.key, to: act.to, dur: act.dur || 0 }); break;
      case 'regrow': {
        const id = act.agent; if (!this.canModify(id)) return;
        A[id].pattern = null; A[id].style = null; A[id].ensurePattern(rng, this.contextForBar(), this); A[id].level = Math.max(1, A[id].level);
        this.say('agent', `${A[id].name} regrows from silence → ${A[id].motifId}`); break;
      }
      case 'reinterpret': {
        const src = this.memory.getMotif(act.motif); const id = act.agent; if (!src || !this.canModify(id)) return;
        const p = adaptPattern(src.pattern, id, rng);
        const m = this.memory.addMotif({ kind: A[id].motifKind(), agent: id, pattern: p, bar: this.bar, parent: src.id, origin: 'recall', transform: `from ${src.agent}`, fitness: src.fitness });
        if (!A[id].setPattern(p, m.id, this, `reinterpreting ${src.id}`)) return; A[id].level = Math.max(1, A[id].level);
        this.say('human', `Reinterpreting your ${src.agent.toUpperCase()} idea ${src.id} through ${A[id].name} → ${m.id}`); break;
      }
      default: break;
    }
    return null;
  }

  recallMotif() {
    const rng = this.rng; const A = this.agents;
    const minAge = Math.max(96, Math.round(this.bar * 0.3));
    const m = this.memory.recallCandidate(this.bar, minAge, ['riff', 'bass', 'acid', 'lead'], rng);
    if (!m) return;
    const targets = ['riff', 'acid', 'lead', 'bass'].filter((x) => this.canModify(x));
    if (!targets.length) return;
    const target = rng.chance(0.7) ? rng.pick(targets.filter((x) => x !== m.agent).length ? targets.filter((x) => x !== m.agent) : targets) : rng.pick(targets);
    const op = rng.pick(['displace', 'octave', 'invert', 'varyPitch', 'fragment', 'transpose']);
    let p = adaptPattern(m.pattern, target, rng);
    p = op === 'displace' ? T.displace(p, rng.pick([1, 2, 3])) : op === 'octave' ? T.octave(p, target === 'bass' ? 0 : 1) : op === 'transpose' ? T.transpose(p, rng.pick([2, -2, 4])) : op === 'varyPitch' ? T.varyPitch(p, rng, 1) : T[op](p);
    const nm = this.memory.addMotif({ kind: A[target].motifKind(), agent: target, pattern: p, bar: this.bar, parent: m.id, origin: 'recall', transform: `${op} via ${target}`, fitness: m.fitness });
    if (!A[target].setPattern(p, nm.id, this, `recalled ${m.id}`)) return; A[target].level = 2;
    this.director.section.orch.fg = [target, ...this.director.section.orch.fg.filter((x) => x !== target)].slice(0, 2);
    const mins = ((this.bar - m.lastUsed) * 4 * 60 / this.bpm / 60).toFixed(1);
    this.say('memory', `Recalling ${m.kind} ${m.id} from ${mins} min ago → ${op}, handed to ${A[target].name} as ${nm.id}`);
    // change the groove underneath and go again
    if (this.canModify('hat')) { const out = mutate(this, { target: 'hat', type: 'rhythmic', intensity: 0.7 }, rng); if (out.length) this.say('mutate', `Groove shift: ${out[0]}`); }
    this.memory.touch(m.id, this.bar);
  }

  react(signals, ctx) {
    const rng = this.rng; const cd = (k, n) => { if ((this.cooldown[k] || -99) > this.bar - n) return false; this.cooldown[k] = this.bar; return true; };
    for (const s of signals) {
      const P_ = this.composer.plan; const holding = P_ && !P_.open && ['hold', 'micro', 'return', 'fragment'].includes(P_.motif);
      if ((s.kind === 'stale' || s.kind === 'agentStale') && holding) { if (cd('holdNote', 32)) this.say('hold', `Repetition is the plan here (${P_.motif.toUpperCase()}): the idea stays`); continue; }
      if (s.kind === 'sparse' && P_ && !P_.open) continue; // the plan decides the density: space is not an error
      if (s.kind === 'stale' && cd('stale', 6)) {
        const cands = AGENT_IDS.filter((id) => this.agents[id].playing && this.canModify(id) && id !== 'fx' && id !== 'atmos');
        const id = cands.length ? cands.sort((a, b) => this.agents[b].repeatCount - this.agents[a].repeatCount)[0] : null;
        if (!id) continue;
        const type = ['hat', 'snare', 'kick'].includes(id) ? 'rhythmic' : rng.pick(['harmonic', 'rhythmic', 'structural']);
        this.pushUndo(`auto-mutate ${id}`, [id]);
        const out = mutate(this, { target: id, type, intensity: 0.35 + this.chaos() * 0.3 }, rng);
        if (out.length) this.say('evaluate', `Groove has been unchanged for ${s.bars} bars — predictable. ${out[0]}${MELODIC.includes(id) ? '' : ', harmony untouched'}`);
      } else if (s.kind === 'agentStale' && cd('agentStale', 8)) {
        this.execute({ action: 'develop', agent: s.agent });
      } else if (s.kind === 'crowded' && cd('crowded', 8)) {
        const sec = this.director.section; const keep = sec.orch.fg[0];
        const victim = s.agents.filter((x) => x !== keep && this.canModify(x)).sort((x, y) => (x === 'bass') - (y === 'bass'))[0];
        if (victim) { this.agents[victim].level = 1; this.say('evaluate', `${s.band === 'mid' ? 'Mid band' : 'Low end'} crowded (${s.agents.map((x) => this.agents[x].name).join('/')}). ${this.agents[victim].name} pushed to background`); }
      } else if (s.kind === 'clash' && cd('clash', 16)) {
        if (this.canModify('riff') && this.agents.riff.pattern && this.agents.riff.pattern.follow === 'key') { this.agents.riff.pattern.follow = 'chord'; this.say('evaluate', 'Accidental dissonance: riff now follows chord roots'); }
      } else if (s.kind === 'plateau' && this.form !== 'song' && cd('plateau', 48)) {
        const q = this.director.queue;
        if (q[0] && q[0].type !== 'BREAKDOWN' && this.director.section.type !== 'BREAKDOWN' && this.memory.barsSince('BREAKDOWN', this.bar) > 96) { const len = rng.pick([8, 16]); q.splice(0, q.length, this.director.makeSection('BREAKDOWN', q[0].start, len, 'energy plateau')); this.director.ensureQueue(rng); this.say('evaluate', `Energy plateau detected. Preparing a ${len}-bar breakdown`); }
      } else if (s.kind === 'lowLong' && this.form !== 'song' && cd('lowLong', 48)) {
        const q = this.director.queue;
        if (q[0] && !['BUILD', 'TENSION'].includes(q[0].type)) { q.splice(0, q.length, this.director.makeSection('BUILD', q[0].start, 8, 'low energy for too long')); this.director.ensureQueue(rng); this.say('evaluate', 'Low energy for too long. Next: an 8-bar build'); }
      } else if (s.kind === 'dense' && cd('dense', 16)) {
        if (this.canModify('hat') && this.agents.hat.pattern) { this.agents.hat.pattern = T.thin(this.agents.hat.pattern, rng, 0.4); this.say('evaluate', 'Too much information. Thinning the hats'); }
      } else if (s.kind === 'sparse' && cd('sparse', 16)) {
        this.execute({ action: 'addLayer', msg: null });
      }
    }
  }

  // ------------------------------------------------------------ human contamination
  // a TEMPORARY idea lives until the section ends. COLLAB and CONTAMINATION up keep it longer, CONTAMINATION down lets it go sooner
  stay(sec) { const end = sec.start + sec.len; const c = turn(this, 'contamination'); const left = Math.max(1, end - this.bar); return (c < 0 ? this.bar + Math.max(1, Math.round(left * (1 + c))) : end + Math.round(c * 16)) + (this.mode === 'collaborative' ? 16 : 0); }
  touch(id, kind, before) {
    const a = this.agents[id]; const policy = this.policy;
    const span = Math.round((16 + this.macros.contamination * 48) * (this.mode === 'collaborative' ? 2 : this.mode === 'autonomous' ? 0.75 : 1));
    const sec = this.director.section;
    a.userTouch = { bar: this.bar, policy, until: policy === 'temporary' ? this.stay(sec) : this.bar + span };
    this.userTouched[id] = this.bar;
    if (!a.pattern) return;
    const sim = this.memory.findSimilar(a.pattern, a.motifKind(), a.motifId);
    const m = this.memory.addMotif({ kind: a.motifKind(), agent: id, pattern: a.pattern, bar: this.bar, origin: policy === 'learned' ? 'learned' : 'user', parent: a.motifId, transform: `human:${kind}`, fitness: 0.7, protect: policy !== 'temporary' });
    if (this.sources && this.sources.stats) this.sources.stats.human = (this.sources.stats.human || 0) + 1;;
    if (policy === 'temporary') m.protected = false;
    a.motifId = m.id;
    let msg = `Human contaminated ${a.name} (${kind}) → ${m.id} [${policy.toUpperCase()}]`;
    if (sim.motif && sim.sim > 0.6) msg += ` · resembles ${sim.motif.id} (${Math.round(sim.sim * 100)}%)`;
    if (this.form === 'song' && this.song && this.song.adopt(sec, id, m.id) && (m.protected = true)) msg += ` · it becomes the ${sec.part === 'CHORUS' ? 'chorus hook' : 'verse idea'} and will come back`;
    if (policy === 'learned') { this.memory.identity.vocabulary.push(m.id); this.memory.learnPattern(a.pattern, 0.12 + this.macros.contamination * 0.15); msg += ' · learned into identity'; }
    if (policy !== 'temporary' && sec.orch && !sec.orch.fg.includes(id) && MELODIC.includes(id)) sec.orch.fg = [id, ...sec.orch.fg].slice(0, 2);
    this.say('human', msg);
    // the organism reacts: dependent agents re-align, and contamination may spread
    if (id === 'kick' && this.agents.bass.playing) this.say('relation', `Bass listens to the new kick (${this.agents.bass.relation.toUpperCase()})`);
    if (policy !== 'temporary' && MELODIC.includes(id) && this.rng.chance(this.macros.contamination * 0.8)) {
      const target = this.rng.pick(['riff', 'acid', 'lead', 'bass'].filter((x) => x !== id));
      this.director.schedule(this.bar + 8, { action: 'reinterpret', agent: target, motif: m.id }, `reinterpret ${m.id} via ${target}`);
      this.say('plan', `Will reinterpret your ${a.name} idea through ${this.agents[target].name} in 8 bars`);
    }
    if (this.memory.identity.tendencies && kind === 'inject') this.memory.learnPattern(a.pattern, 0.04);
  }

  // HUMAN CO-COMPOSITION — every intervention is classified, remembered, and (when significant) preceded by a snapshot
  classifyHuman(action) {
    const t = action.type; const pol = (this.policy || 'persistent').toUpperCase();
    const C = { step: pol, pattern: pol, inject: pol, rel: pol, keep: 'PERSISTENT', mutate: 'TEMPORARY', destroy: 'TEMPORARY', reverse: 'TEMPORARY', swap: 'TEMPORARY', fill: 'TEMPORARY', interrupt: 'TEMPORARY', density: 'TEMPORARY', section: 'TEMPORARY', extend: 'TEMPORARY', chord: 'TEMPORARY', key: 'PERSISTENT', progression: pol === 'LEARNED' ? 'LEARNED' : 'PERSISTENT', freeze: 'TEMPORARY', macro: 'TEMPORARY', sound: 'TEMPORARY', timbre: 'TEMPORARY', preset: 'TEMPORARY', presetStep: 'TEMPORARY', presetRandom: 'TEMPORARY', mix: 'TEMPORARY', mixMode: 'PERSISTENT', personality: 'PERSISTENT', tempo: 'PERSISTENT', swing: 'PERSISTENT', gesture: 'PERSISTENT', mode: 'PERSISTENT', policy: 'PERSISTENT' };
    if (t === 'agent') return action.prop === 'frozen' || action.prop === 'locked' ? 'TEMPORARY' : action.prop === 'enabled' ? 'PERSISTENT' : 'TEMPORARY';
    return C[t] || null;
  }
  act(action) {
    const out = { rerender: null, params: [], immediate: [], log: [] };
    this.planLog = [];
    const hClass = action.auto ? null : this.classifyHuman(action);
    if (hClass && this.riffHold && (action.agent === 'riff' || action.target === 'riff' || action.target === 'all' || action.to === 'riff')) { this.riffHold = null; this.agents.riff.mainHeld = false; }
    // a human intervention always wins over the plan's and the agents' holds on the agents it touches
    if (hClass) for (const id of AGENT_IDS) if (action.agent === id || action.target === id || action.target === 'all' || action.to === id) { this.agents[id].planHoldUntil = 0; this.agents[id].keepUntil = 0; }
    if (hClass) {
      const significant = ['step', 'pattern', 'inject', 'progression', 'key', 'section', 'freeze', 'mutate', 'interrupt', 'personality', 'mixMode', 'destroy', 'swap', 'mode'].includes(action.type) || (action.type === 'agent' && ['frozen', 'enabled'].includes(action.prop));
      let snap = null; if (significant && this.director.section) snap = this.autoSnapshot(`before your ${action.type}${action.agent ? ' ' + action.agent : ''}`);
      const h = { n: (this.humanCount = (this.humanCount || 0) + 1), bar: this.bar, type: action.type, target: action.agent || action.key || action.sectionType || (action.prop ? `${action.prop}=${action.value}` : action.value) || null, cls: hClass, snap, responses: [] };
      (this.humanLog = this.humanLog || []).push(h); if (this.humanLog.length > 60) this.humanLog.shift();
    }
    const A = this.agents; const rng = this.rng;
    const touchStart = (id) => { this.pushUndo(`${action.type} ${id}`, [id]); return A[id].pattern ? clonePattern(A[id].pattern) : null; };
    const EDITS = ['step', 'pattern', 'mutate', 'destroy', 'reverse', 'inject', 'swap', 'keep', 'rel']; const rel = action.type === 'rel' || (action.type === 'agent' && action.prop === 'relation'); const hands = EDITS.includes(action.type) || rel ? this.gov.before() : null; // WRITTEN phrases: you edit the bar that is sounding
    switch (action.type) {
      case 'step': {
        const a = A[action.agent]; if (!a) break;
        const before = touchStart(action.agent);
        if (!a.pattern) { a.ensurePattern(rng, this.contextForBar(), this); }
        const lane = a.pattern.lanes[action.lane] || (a.pattern.lanes[action.lane] = emptyLane(a.pattern.len));
        lane[action.step % a.pattern.len] = action.cell ? { ...action.cell } : null;
        if (a.level === 0) a.level = 1;
        this.touch(action.agent, 'step edit', before); out.rerender = action.agent; break;
      }
      case 'pattern': { const a = A[action.agent]; touchStart(action.agent); a.pattern = clonePattern(action.pattern); this.touch(action.agent, 'pattern', null); out.rerender = action.agent; break; }
      case 'agent': {
        const a = A[action.agent]; if (!a) break;
        if (action.prop === 'level') { a.level = action.value; this.userTouched[action.agent] = this.bar; if (action.value > 0 && !a.pattern) a.ensurePattern(rng, this.contextForBar(), this); a.userTouch = { bar: this.bar, policy: this.policy, until: this.bar + 16 }; }
        else if (action.prop === 'relation') { a.relation = action.value; this.say('human', `${a.name} behaviour → ${action.value.toUpperCase()} (human)`); }
        else { a[action.prop] = action.value; if (action.prop === 'enabled') this.userTouched[`en.${action.agent}`] = this.bar; if (action.prop === 'enabled' && action.value && !a.pattern) a.ensurePattern(rng, this.contextForBar(), this); }
        if (action.prop !== 'relation') this.say('human', `${a.name} ${action.prop} → ${String(action.value).toUpperCase()}`);
        out.rerender = action.agent; break;
      }
      case 'mutate': {
        this.pushUndo(`mutate ${action.target} ${action.mtype}`);
        const lines = mutate(this, { target: action.target, type: action.mtype, intensity: action.intensity }, rng);
        for (const l of lines) this.say('mutate', `MUTATE ${action.mtype.toUpperCase()} @${Math.round(action.intensity * 100)}% · ${l}`);
        if (!lines.length) this.say('mutate', 'Nothing mutable there (locked / frozen / silent)');
        out.rerender = 'kick'; break;
      }
      case 'destroy': {
        const id = action.agent; const a = A[id]; if (!a || !a.pattern) break; touchStart(id);
        for (const k of Object.keys(a.pattern.lanes)) a.pattern.lanes[k] = a.pattern.lanes[k].map((c, i) => (c && rng.chance(0.25) && i % 4 === 0 ? c : null));
        this.say('human', `${a.name} pattern destroyed by human`);
        if (this.mode !== 'manual') { this.director.schedule(this.bar + 8, { action: 'regrow', agent: id }, `${a.name} regrows`); this.say('plan', `${a.name} will regrow from the debris in 8 bars`); }
        a.userTouch = { bar: this.bar, policy: 'temporary', until: this.bar + 7 };
        out.rerender = id; break;
      }
      case 'reverse': { const id = action.agent; const a = A[id]; if (!a || !a.pattern) break; touchStart(id); a.pattern = T.retrograde(a.pattern); this.touch(id, 'reverse', null); out.rerender = id; break; }
      case 'inject': {
        const id = action.agent; const a = A[id]; if (!a) break; touchStart(id);
        if (!a.pattern) a.ensurePattern(rng, this.contextForBar(), this);
        const laneKey = action.lane || Object.keys(a.pattern.lanes)[0];
        const lane = emptyLane(a.pattern.len); const old = a.pattern.lanes[laneKey].filter(Boolean);
        action.steps.forEach((s, i) => { const src = old[i % Math.max(1, old.length)] || { v: 0.85, p: 1, r: 1, d: 0, o: 0, l: 1 }; lane[s % a.pattern.len] = { ...src, l: 1, p: 1 }; });
        a.pattern.lanes[laneKey] = lane; if (!a.level) a.level = 2;
        this.touch(id, 'inject', null); out.rerender = id; break;
      }
      case 'keep': {
        const a = A[action.agent]; if (!a || !a.pattern) break;
        const m = this.memory.addMotif({ kind: a.motifKind(), agent: a.id, pattern: a.pattern, bar: this.bar, origin: 'learned', parent: a.motifId, transform: 'kept', fitness: 0.85, protect: true });
        this.memory.identity.vocabulary.push(m.id); this.memory.learnPattern(a.pattern, 0.08); a.motifId = m.id;
        this.say('memory', `Saved ${a.name} idea as ${m.id} into the identity vocabulary`); break;
      }
      case 'swap': {
        const from = A[action.from]; if (!from || !from.pattern) break; touchStart(action.to);
        const p = adaptPattern(from.pattern, action.to, rng); const to = A[action.to];
        const m = this.memory.addMotif({ kind: to.motifKind(), agent: to.id, pattern: p, bar: this.bar, parent: from.motifId, origin: 'user', transform: `handed from ${from.id}` });
        to.setPattern(p, m.id, this, 'handed over'); to.level = 2; this.touch(action.to, `motif from ${from.name}`, null); out.rerender = 'kick'; break;
      }
      case 'rel': { const cur = this.rel[action.agent]; if (!cur) break; this.rel[action.agent] = { ...cur, mode: action.mode, human: true, until: this.bar + 64 }; this.say('human', `${this.agents[action.agent].name} now ${action.mode}s ${this.agents[cur.target].name} (human)`); out.rerender = action.agent; break; }
      case 'fill': this.forceFill = true; this.say('human', 'Fill requested'); break;
      case 'interrupt': {
        const step = Math.max(0, Math.min(15, Math.ceil(action.step ?? 8)));
        const ctx = this.lastCtx; if (ctx) { ctx.flags = { ...ctx.flags, gap: step }; }
        this.forceImpact = true; this.say('human', `INTERRUPT at step ${step} — silence, then impact`); out.rerender = 'kick'; break;
      }
      case 'density': { this.macros.density = clamp(this.macros.density + action.delta); this.say('human', `Density ${action.delta > 0 ? '+' : '−'} → ${Math.round(this.macros.density * 100)}%`); const h = A.hat; if (h.pattern && this.mode !== 'manual' && !this.piece.on) h.pattern = action.delta > 0 ? T.densify(h.pattern, rng, 0.5) : T.thin(h.pattern, rng, 0.5); out.rerender = 'hat'; break; }
      case 'chord': {
        this.pushUndo('force chord');
        this.forcedChord = { deg: action.deg, seventh: !!action.seventh, from: this.lastCtx ? this.lastCtx.bar : this.bar, until: this.bar + (action.bars || 4) };
        this.say('human', `Harmonic override: ${chordName(this.key, { deg: action.deg, seventh: action.seventh })} (${chordRootName(this.key, { deg: action.deg })}) for ${action.bars || 4} bars`);
        out.rerender = 'bass'; break;
      }
      case 'key': {
        this.pushUndo('key change');
        this.key = { root: action.root ?? this.key.root, mode: action.mode ?? this.key.mode };
        if (!action.keepProg) this.prog = buildProgression(rng, this.key, this.P, this.macros.harmony);
        this.homeProg = this.prog; this.memory.keys.push({ bar: this.bar, key: { ...this.key }, human: true });
        this.say('human', `Key forced → ${keyName(this.key)} · ${this.prog.id}`); out.rerender = 'bass'; break;
      }
      case 'progression': { this.pushUndo('progression'); this.prog = { id: 'human', chords: action.degs.map((d) => ({ deg: d, seventh: false })), barsPer: action.barsPer || 1 }; this.homeProg = this.prog; this.say('human', `Progression written by human: ${this.progText()}`); out.rerender = 'bass'; break; }
      case 'freeze': { this.freezeAll = !!action.value; this.say('human', this.freezeAll ? 'FREEZE — the moment is held, the brain stops deciding' : 'Unfrozen — the brain resumes'); break; }
      case 'section': {
        const t = action.sectionType;
        if (this.piece.on) { this.piece.ask(t, action.when); break; }
        if (this.form === 'song' && this.song) { // SONG FORM: the request becomes a part of the song, on the phrase, not a cut in the middle of it
          const d = this.director; const sec = d.section; const played = this.bar - sec.start;
          if (action.when === 'now' && played < sec.len) sec.len = Math.max(played, Math.min(sec.len, Math.ceil(Math.max(1, played) / 2) * 2));
          d.clearQueue(); const r = this.song.force(t, rng); d.ensureQueue(rng);
          let s0 = sec.start + sec.len; for (const q of d.queue) { q.start = s0; s0 += q.len; }
          this.say('human', `You asked for ${t}: the song goes to its ${r.name}${r.skipped > 0 ? ` (skipping ${r.skipped} part${r.skipped > 1 ? 's' : ''})` : ''} ${action.when === 'now' ? `at bar ${sec.start + sec.len}, on the phrase` : 'after this part'}`);
          break;
        }
        if (action.when === 'now') { this.director.forced = t; this.director.section.len = this.bar - this.director.section.start; this.say('human', `Section forced NOW → ${t}`); }
        else { this.director.forced = t; this.director.clearQueue(); this.director.queue.push(...this.director.planSection(this.director.section.type, this.director.section.start + this.director.section.len, rng)); this.director.ensureQueue(rng); this.say('human', `Next section forced → ${t}`); }
        break;
      }
      case 'extend': { if (!this.director.section) break; if (this.piece.on) this.piece.extend(action.bars || 8); this.director.section.len += action.bars || 8; this.say('human', `Section extended by ${action.bars || 8} bars`); let s = this.director.section.start + this.director.section.len; for (const q of this.director.queue) { q.start = s; s += q.len; } break; }
      case 'macro': { this.macros[action.key] = clamp(action.value); if (action.key === 'density' || action.key === 'energy' || action.key === 'noise') out.rerender = 'hat'; break; }
      case 'sound': { this.sound[action.key] = clamp(action.value); out.params.push({ key: `m.${action.key}`, value: this.sound[action.key] }); this.userTouched[`m.${action.key}`] = this.bar; break; }
      case 'preset': case 'presetStep': case 'presetRandom': {
        const id = action.agent; const a = this.agents[id]; if (!a) break;
        const snd = action.type === 'preset' ? (SOUNDS[id] || []).concat(this.mySounds).find((x) => x.id === action.id && x.agent === id) : action.type === 'presetStep' ? stepSound(id, a.preset, action.dir || 1) : pickSound(id, rng, this.mix, a.preset, !this.drumNoise);
        if (snd) { this.applySound(id, snd, 'human'); this.userTouched[`snd.${id}`] = this.bar; for (const p of this.pendingParams.splice(0)) out.params.push(p); }
        break;
      }
      case 'design': { this.designing = AGENT_IDS.includes(action.agent) ? action.agent : null; if (this.designing) { const d = this.designing; this.performer.drop(d); for (const [k, v] of Object.entries(this.agents[d].timbre)) out.params.push({ key: `${d}.${k}`, value: v }); } break; } /* while you sculpt a sound nobody else touches it */
      case 'mySave': {
        const id = action.agent, name = cleanName(action.name); if (!this.agents[id] || !name) break;
        const snd = makeSound(id, name, this.agents[id].timbre); const syn = this.bodies[id] || 0; if (syn) snd.syn = syn; delete this.bodyPick[id]; const i = this.mySounds.findIndex((x) => x.id === snd.id);
        if (i < 0 && this.mySounds.filter((x) => x.agent === id).length >= MAX_PER_AGENT) { this.say('human', `${this.agents[id].name} already has ${MAX_PER_AGENT} sounds of yours: delete one first`); break; }
        if (i >= 0) this.mySounds[i] = snd; else this.mySounds.push(snd);
        this.agents[id].timbre = { ...this.agents[id].timbre, ...snd.params }; this.agents[id].preset = snd.id; this.userTouched[`snd.${id}`] = this.bar;
        this.say('human', `YOUR SOUND “${name}” saved for ${this.agents[id].name}: the machine can now compose with it`); break;
      }
      case 'myDelete': { const s = this.mySounds.find((x) => x.id === action.id); if (!s) break; this.mySounds = this.mySounds.filter((x) => x !== s); this.say('human', `Your sound “${s.name}” deleted`); break; }
      case 'mineMode': {
        if (!MINE_MODES.includes(action.value)) break; this.mineMode = action.value;
        if (action.value === 'only') { for (const id of AGENT_IDS) { if (this.designing === id || isMine(this.agents[id].preset)) continue; const s = pickMine(this, id); if (s) this.applySound(id, s, 'yours'); } for (const p of this.pendingParams.splice(0)) out.params.push(p); }
        this.say('human', { off: 'The machine uses its own sounds', mix: 'The machine mixes its sounds and yours', only: 'The machine uses only your sounds where you made one' }[action.value]); break;
      }
      case 'timbre': { this.userTouched[`snd.${action.agent}`] = this.bar; this.agents[action.agent].timbre[action.key] = clamp(action.value); out.params.push({ key: `${action.agent}.${action.key}`, value: clamp(action.value) }); break; }
      case 'mix': { this.mixer[action.agent][action.prop] = action.value; this.userTouched[`mix.${action.agent}.${action.prop}`] = this.bar; out.params.push(...this.mixParams()); break; }
      case 'mixMode': {
        if (!MIX_MODES[action.value]) break; this.mixMode = action.value; this.userTouched.mixMode = this.bar;
        const M = MIX_MODES[action.value]; this.applyModeSound(); this.pendingParams = this.pendingParams.filter((p) => !p.key.startsWith('m.'));
        out.params.push(...this.mixModeParams(), ...['distortion', 'saturation', 'pressure', 'crush'].map((k) => ({ key: `m.${k}`, value: M[k] }))); if (this.director.section) out.params.push(...colourAuto(this, this.director.section).map((x) => ({ key: x.key, value: x.to }))); /* the new mode's colour is heard now, not at the next section */
        this.say('mix', `Mix behaviour → ${M.label}`); break;
      }
      case 'form': { const f = formOf(action.value); if (f !== this.form) { if (this.form === 'piece') this.piece.leave(); this.form = f; if (f === 'piece') { this.piece.enterForm(); this.director.clearQueue(); this.say('human', 'FORM → PIECE: one idea is born, grows, breaks and ends. Its own time: seven, five, eleven'); break; } this.director.replan(rng); this.say('human', f === 'song' ? 'FORM → SONG: the machine now writes songs — verses, choruses, bridges, half time and stops, genre changes' : 'FORM → FLOW: continuous club form'); } break; }
      case 'drumNoise': { this.drumNoise = !!action.value; out.params.push({ key: 'm.cleanKit', value: this.drumNoise ? 0 : 1 }); this.say('human', `DRUM NOISE → ${this.drumNoise ? 'ON: noise percussion and noisy kits allowed' : 'OFF: clean drum kit, no noise instrument, tonal risers'}`); if (this.noiseOff() && this.composer.plan && this.composer.plan.noise !== 'silent') { this.composer.plan.noise = 'silent'; this.composer.plan.allowed.delete('noise'); if (!this.composer.humanHeld('noise')) this.agents.noise.level = 0; } break; }
      case 'mask': { this.mask = readMask({ ...this.mask, ...action.value }); out.params.push(...maskParams(this.mask)); if (action.value && action.value.id !== undefined) this.say('human', this.mask.id === 'none' ? 'SOUND MASK → NONE: the mix as it is' : `SOUND MASK → ${this.mask.id.toUpperCase()} ${Math.round(this.mask.amount * 100)}: the whole piece wears it`); break; }
      case 'hd': { this.hd = action.value === 'off' ? 'off' : 'on'; out.params.push({ key: 'm.hd', value: this.hd === 'on' ? 1 : 0 }); this.say('human', `QUALITY → ${this.hd === 'on' ? 'HD: the mix in full width, less mud, more air' : 'CLASSIC: the mix as it was'}`); break; }
      case 'kit': { this.kit = action.value === 'off' ? 'off' : 'on'; out.params.push({ key: 'm.kit', value: this.kit === 'on' ? 1 : 0 }); this.say('human', `DRUMS → ${this.kit === 'on' ? 'NEW: layered hits, short and dry' : 'CLASSIC: the drums as they were'}`); break; }
      case 'snr': { this.snr = action.value === 'off' ? 'off' : 'on'; out.params.push({ key: 'm.snr', value: this.snr === 'on' ? 1 : 0 }); this.say('human', `SNARE → ${this.snr === 'on' ? 'DRUM: a real snare, fewer hits' : 'CLASSIC: the snare as it was, close to a clap'}`); break; }
      case 'bank': { this.bank = action.value === 'off' ? 'off' : 'on'; this.say('human', `SOUNDS → ${this.bank === 'on' ? 'NEW: every song also picks electric piano, organ, strings, voices, strings that are plucked' : 'CLASSIC: the sounds as they were'}`); break; }
      case 'body': { const B = BODIES[action.agent]; if (!B) break; if (action.value === 'auto') delete this.bodyPick[action.agent]; else if (action.value === 0 || B.includes(action.value)) { this.bodyPick[action.agent] = action.value; if (this.bank !== 'on') this.bank = 'on'; } this.say('human', `${A[action.agent].name} body → ${action.value === 'auto' ? 'AUTO' : BODY_NAMES[this.bodyOf(action.agent)]}`); break; }
      case 'touch': { this.touchMode = action.value === 'live' ? 'live' : 'flat'; out.params.push({ key: 'm.touch', value: this.touchMode === 'live' ? 1 : 0 }); this.say('human', `TOUCH → ${this.touchMode === 'live' ? 'LIVE: a note played harder is brighter, not only louder' : 'FLAT: velocity only changes the volume'}`); break; }
      case 'melody': { this.gov.write = action.value !== 'loops'; for (const id of AGENT_IDS) A[id].phrase = null; this.say('human', `MELODY → ${this.gov.write ? 'WRITTEN: whole phrases, chords led by the shortest way, a bass that walks to the next chord' : 'LOOPS: one-bar ideas moved under the chords, as before'}`); out.rerender = 'bass'; break; }
      case 'crew': { this.gov.crew = action.value === 'on'; for (const id of AGENT_IDS) A[id].phrase = null; this.say('human', `CREW → ${this.gov.crew ? 'ON: a drummer and a band who know the genre, ideas that develop, everybody together on the accents' : 'OFF: the machine as before'}`); break; }
      case 'mood': case 'pen': case 'style': { // the song that is playing gives way at the end of its phrase, a new one starts in the chosen language
        const kind = action.type; const v = kind === 'pen' ? action.value === 'on' : kind === 'mood' ? (MOODS.includes(action.value) ? action.value : 'classic') : action.value === 'electro' ? 'electro' : 'auto'; const old = this.gov[kind] ?? (kind === 'mood' ? 'classic' : null); this.gov[kind] = v; if (v === old) break; const d = this.director; const sec = d.section;
        if (kind === 'mood') this.say('human', `MOOD → ${{ mixed: 'MIXED: two songs in the light, one in the dark', dark: 'DARK: low, uneven, with holes and endings that do not land', classic: 'CLASSIC: the songs as they were' }[v]}`);
        const matters = kind === 'mood' ? this.gov.who(1, sec && sec.genre) : this.gov.on && (kind === 'style' || (this.gov.style === 'electro' && this.gov.write)); /* a switch that changes nothing now does not throw the song away */ if (matters) this.song.home = null; if (this.form === 'song' && this.song.song && sec && matters) { const played = this.bar - sec.start; sec.len = Math.max(played, Math.min(sec.len, Math.ceil(Math.max(1, played) / 4) * 4)); d.clearQueue(); this.song.pend = null; this.song.n = this.song.song.n; this.song.qi = this.song.song.parts.length; d.ensureQueue(rng); let s0 = sec.start + sec.len; for (const q of d.queue) { q.start = s0; s0 += q.len; } }
        if (kind === 'mood') { if (this.piece.on) this.piece.another('MOOD'); break; }
        if (action.type === 'pen') { this.say('human', `SONGWRITER → ${v ? 'ON: every song has a character and one theme, and tells it for sixteen bars' : 'OFF: the machine as before'}`); break; }
        this.say('human', `STYLE → ${v === 'electro' ? 'FRENCH ELECTRO: slap bass in front, broken chords, cuts and sudden silence' : 'ALL GENRES'}`); break;
      }
      case 'gov': { this.setGov(action.value === 'governed'); out.params.push(...this.allParams()); this.pendingParams = []; break; }
      case 'grit': { this.grit = action.value === 'classic' ? 'classic' : 'fine'; out.params.push({ key: 'm.fine', value: this.grit === 'fine' ? 1 : 0 }); this.say('human', `DISTORTION → ${this.grit === 'fine' ? 'FINE: no digital dirt, the low end no longer grinds the rest' : 'CLASSIC: the original, rougher sound'}`); break; }
      case 'leadStyle': { this.leadStyle = action.value === 'classic' ? 'classic' : 'dark'; out.params.push({ key: 'lead.dark', value: this.leadStyle === 'dark' ? 1 : 0 }, ...this.mixParams()); this.say('human', `LEAD → ${this.leadStyle === 'dark' ? 'DARK: dragged, polyphonic, atmospheric' : 'CLASSIC: the original bright lead'}`); break; }
      case 'colour': { this.colourLock = COLOURS[action.value] ? action.value : null; this.userTouched.colour = this.bar; const sec = this.director.section; if (sec) out.params.push(...colourAuto(this, sec).map((x) => ({ key: x.key, value: x.to }))); this.say('human', `COLOUR → ${this.colourLock ? COLOURS[this.colourLock].label + ' for every section' : 'AUTO: the machine chooses a colour per section'}`); break; }
      case 'mode': { this.mode = action.value; this.say('brain', `Mode → ${action.value.toUpperCase()}`); break; }
      case 'policy': { this.policy = action.value; this.say('brain', `Interventions now ${action.value.toUpperCase()}`); break; }
      case 'personality': {
        this.mix = action.mix; this.P = blendPersonality(this.mix);
        const [lo, hi] = this.P.bpm; if (this.form === 'flow') this.targetBpm = Math.round((lo + hi) / 2); else if (this.form === 'song' && this.gov.style !== 'electro' && this.song.home) this.song.home = { bpm: this.song.home.bpm }; /* a song never changes tempo while it plays */ this.swing = this.P.swing;
        if (action.applySound !== false) { this.sound = { ...this.sound, ...this.P.sound }; for (const k of Object.keys(this.P.sound)) out.params.push({ key: `m.${k}`, value: this.sound[k] }); }
        this.macros.chaos = this.P.chaos; this.macros.aggression = this.P.aggression; this.macros.density = this.P.density;
        this.applyRig(); out.params.push(...this.mixModeParams());
        this.director.replan(rng);
        this.say('brain', `Personality → ${this.P.name} · upcoming: ${this.director.queue.map((s) => s.type).join(' → ')}`); break;
      }
      case 'tempo': { this.targetBpm = clamp(action.value, 70, 180); this.song.home = { ...this.song.home, bpm: this.targetBpm }; if (this.song.song) this.song.song.bpm = this.targetBpm; /* your tempo is the tempo of the next songs too */ if (action.jump) this.bpm = this.targetBpm; break; }
      case 'swing': { this.userTouched.swing = this.bar; this.swing = clamp(action.value, 0, 0.4); break; }
      case 'undo': {
        const u = this.undoStack.pop(); if (!u) { this.say('brain', 'Nothing to undo'); break; }
        for (const [id, s] of Object.entries(u.agents)) this.agents[id].restore(s);
        this.key = u.key; this.prog = u.prog; this.macros = { ...this.macros, ...u.macros };
        if (this.form === 'piece') this.piece.release(); this.say('brain', `UNDO: ${u.label}`); out.rerender = 'kick'; break;
      }
      case 'snapshot': { const s = this.snapshot(action.label); out.snapshot = s; break; }
      case 'recall': {
        const s = this.snapshots.find((x) => x.id === action.id) || action.snapshot; if (!s) break;
        if (action.now) { this.applySnapshot(s); out.rerender = 'kick'; out.params.push(...this.allParams()); } else { this.pendingSnapshot = s; this.say('memory', `Snapshot ${s.label} will be recalled at the next section`); }
        break;
      }
      case 'deleteSnapshot': { this.snapshots = this.snapshots.filter((x) => x.id !== action.id); break; }
      case 'gesture': { this.gestures.push({ key: action.key, points: action.points, bars: action.bars, startBar: this.bar }); if (this.gestures.length > 8) this.gestures.shift(); this.say('human', `Gesture on ${action.key} looping every ${action.bars} bars`); break; }
      case 'clearGestures': { this.gestures = []; this.say('human', 'Gestures cleared'); break; }
      case 'release': { const a = A[action.agent]; if (a) { a.userTouch = null; a.locked = false; if (this.form === 'piece') this.piece.release(a.id); this.say('human', `${a.name} released back to the brain (kept as ${a.motifId})`); } break; }
      case 'nameIdentity': { this.memory.identity.name = String(action.name).slice(0, 40); break; }
      default: break;
    }
    if (hands) this.gov.after(hands, rel ? action.agent : null);
    out.params.push(...this.bodyParams());
    out.log = this.planLog;
    return out;
  }

  // ------------------------------------------------------------ snapshots & persistence
  musicalState() {
    return {
      agents: Object.fromEntries(AGENT_IDS.map((id) => [id, this.agents[id].serialize()])), key: { ...this.key }, prog: JSON.parse(JSON.stringify(this.prog)),
      macros: { ...this.macros }, sound: { ...this.sound }, mixer: JSON.parse(JSON.stringify(this.mixer)), mix: { ...this.mix }, bpm: this.targetBpm, swing: this.swing, ...(this.form === 'piece' ? { piece: this.piece.place() } : {}),
      section: this.director.section ? { type: this.director.section.type, orch: this.director.section.orch } : null,
    };
  }
  snapshot(label) {
    const sec = this.director.section;
    const s = { id: 'SNAP' + (this.snapshots.length ? Number(this.snapshots[this.snapshots.length - 1].id.slice(4)) + 1 : 1), label: label || `${sec.type} ${keyName(this.key)}`, bar: this.bar, time: Date.now(), state: this.musicalState() };
    this.snapshots.push(s); if (this.snapshots.length > 64) this.snapshots.shift();
    this.memory.addSonic({ bar: this.bar, sound: { ...this.sound }, timbre: Object.fromEntries(AGENT_IDS.map((id) => [id, { ...this.agents[id].timbre }])), tags: [sec.type, this.P.dominant], score: 1 });
    for (const id of AGENT_IDS) if (this.agents[id].motifId) { this.memory.reward(this.agents[id].motifId, 0.15); const m = this.memory.getMotif(this.agents[id].motifId); if (m) m.protected = true; }
    this.say('memory', `SNAPSHOT ${s.id} "${s.label}" saved at bar ${this.bar} — performance continues`);
    return s;
  }
  autoSnapshot(label) { // light snapshot for restoration: no rewards, no protection side effects
    const s = { id: 'AUTO' + ((this.autoSnapN = (this.autoSnapN || 0) + 1)), label, bar: this.bar, time: Date.now(), state: this.musicalState(), auto: true };
    this.snapshots.push(s); const autos = this.snapshots.filter((x) => x.auto); if (autos.length > 16) this.snapshots.splice(this.snapshots.indexOf(autos[0]), 1);
    if (this.snapshots.length > 64) this.snapshots.shift(); return s.id;
  }
  // which material came from the human, what became of it
  humanMotifs() {
    const all = [...this.memory.motifs.values()]; const isHuman = (m) => m.origin === 'user' || m.origin === 'learned' || (m.transform || '').startsWith('human');
    const roots = all.filter(isHuman);
    const descends = (m, rootId) => { let x = m; for (let i = 0; i < 12 && x; i++) { if (x.parent === rootId) return true; x = this.memory.getMotif(x.parent); } return false; };
    const playing = new Set(AGENT_IDS.map((id) => this.agents[id].motifId).filter(Boolean));
    return roots.slice(-12).map((m) => {
      const kids = all.filter((x) => x.id !== m.id && descends(x, m.id)); const th = this.obsession.theme(m.id); const heard = this.obsession.heard[m.id];
      return { id: m.id, agent: m.agent, born: m.born, origin: m.origin, how: m.transform, alive: true, protected: !!m.protected, derived: kids.map((k) => ({ id: k.id, agent: k.agent, how: k.transform })), heardBars: heard ? heard.bars : 0, theme: th ? { state: th.state, returns: th.returns, agents: [...new Set((th.history || []).map((x) => x.agent))] } : null, playingNow: playing.has(m.id) || kids.some((k) => playing.has(k.id)) };
    });
  }
  applySnapshot(s) {
    const st = s.state;
    for (const id of AGENT_IDS) if (st.agents[id]) this.agents[id].restore(st.agents[id]);
    this.key = { ...st.key }; this.prog = JSON.parse(JSON.stringify(st.prog)); this.homeProg = this.prog;
    this.macros = { ...this.macros, ...st.macros }; this.sound = { ...st.sound }; this.mixer = JSON.parse(JSON.stringify(st.mixer));
    this.mix = { ...st.mix }; this.P = blendPersonality(this.mix); this.targetBpm = st.bpm; if (this.song.home) this.song.home.bpm = st.bpm; this.swing = st.swing; if (this.form === 'piece') this.piece.recall(st.piece);
    for (const p of this.allParams()) this.pendingParams.push(p);
    this.say('memory', `Snapshot ${s.id} "${s.label}" recalled`);
  }
  mixParams() {
    const solo = AGENT_IDS.some((x) => this.mixer[x].solo);
    return AGENT_IDS.flatMap((id) => { const m = this.mixer[id]; const audible = !m.mute && (!solo || m.solo); return [{ key: `${id}.vol`, value: audible ? m.vol : 0 }, { key: `${id}.pan`, value: m.pan }, { key: `${id}.dsend`, value: m.dly ?? 0.5 }, { key: `${id}.rsend`, value: m.rev ?? 0.5 }, { key: `${id}.hp`, value: id === 'lead' && this.leadStyle !== 'classic' ? 180 : this.gov.eq(id, 'hp', MIX.hp[id] || 0) } /* the dark lead lives low: keep its fundamentals */, { key: `${id}.lp`, value: this.gov.eq(id, 'lp', MIX.lp[id] || 0) }]; });
  }
  // SOUNDS: NEW — which body (way of making the sound) each instrument has in this song. It never touches the notes and never uses the composition's random numbers.
  bodyOf(id) {
    if (this.bank !== 'on' || !BODIES[id]) return 0; if (this.bodyPick[id] !== undefined) return this.bodyPick[id];
    const p = this.agents[id].preset; if (isMine(p)) { const s = this.mySounds.find((x) => x.id === p); return (s && s.syn) || 0; }
    const g = this.gov.on && this.gov.s; return pickBody(this.seed, this.form === 'song' ? this.song.state()?.n ?? 0 : this.form === 'piece' ? 1000 + Math.max(1, this.piece.n) : Math.floor(this.bar / 64), id, g ? g.song : null);
  }
  bodyParams(all = false) { // what changed since the engine was last told
    if (this.bank === undefined) return []; const out = [];
    for (const id of Object.keys(BODIES)) { const v = this.designing === id && this.bodies[id] !== undefined ? this.bodies[id] : this.bodyOf(id); if (all || this.bodies[id] !== v) { this.bodies[id] = v; out.push({ key: `${id}.syn`, value: v }); } }
    return out;
  }
  allParams() {
    const out = [];
    for (const k of SOUND_MACROS) out.push({ key: `m.${k}`, value: this.sound[k] ?? 0 });
    for (const id of AGENT_IDS) for (const [k, v] of Object.entries(this.agents[id].timbre)) out.push({ key: `${id}.${k}`, value: v });
    out.push(...this.mixParams());
    out.push(...this.mixModeParams(), { key: 'm.reverbHp', value: this.gov.on && this.gov.rig ? this.gov.rig.reverbHp : MIX.reverbHp }, { key: 'm.cleanKit', value: this.drumNoise ? 0 : 1 }, { key: 'lead.dark', value: this.leadStyle === 'classic' ? 0 : 1 }, { key: 'm.fine', value: this.grit === 'classic' ? 0 : 1 }, { key: 'm.touch', value: this.touchMode === 'live' ? 1 : 0 }, ...maskParams(this.mask), ...this.bodyParams(true)); if (this.snr !== undefined) out.push({ key: 'm.snr', value: this.snr === 'on' ? 1 : 0 }); if (this.kit !== undefined) out.push({ key: 'm.kit', value: this.kit === 'on' ? 1 : 0 }); if (this.hd !== undefined) out.push({ key: 'm.hd', value: this.hd === 'on' ? 1 : 0 });
    return out;
  }
  progText() { return this.prog.chords.map((c) => chordName(this.key, c)).join('–'); }

  // BOTS: GOVERNED / FREE. Going back to FREE gives the machine its fixed rig again, except what the human moved.
  setGov(on) {
    if (on === this.gov.on) return; const g = this.gov;
    if (on) { g.on = true; g.s = null; g.rigKey = null; }
    else {
      for (const id of AGENT_IDS) for (const [k, base] of [['vol', MIX.vol], ['pan', MIX.pan], ['dly', MIX.dly], ['rev', MIX.rev]]) { const key = `mix.${id}.${k}`; if (key in g.wrote && g.mine(key, this.mixer[id][k]) && this.userTouched[key] === undefined) this.mixer[id][k] = base[id] ?? 0; }
      const M = MIX_MODES[this.mixMode] || MIX_MODES.pushed; for (const k of ['distortion', 'saturation', 'pressure', 'crush', 'width', 'feedback', 'resonance', 'filter']) if (g.free(k)) this.sound[k] = M[k] ?? this.P.sound[k];
      if (this.userTouched.swing === undefined) this.swing = this.P.swing; const fresh = new Governor(this); fresh.on = false; fresh.write = g.write; fresh.style = g.style; for (const id of AGENT_IDS) this.agents[id].phrase = null; this.gov = fresh;
    }
    this.say('human', on ? 'BOTS → GOVERNED: one score decides who plays, who rests and where the knobs go' : 'BOTS → FREE: every bot decides for itself, as before');
  }

  serialize() {
    return {
      type: 'plastic-hell-brain', version: 1, pieces: 2, seed: this.seed, rng: this.rng.state, renderRng: this.renderRng.state,
      bar: this.bar, bpm: this.bpm, targetBpm: this.targetBpm, swing: this.swing, key: this.key, prog: this.prog, homeProg: this.homeProg,
      macros: this.macros, sound: this.sound, mixer: this.mixer, mixGain: this.mixGain, mixMode: this.mixMode, drumNoise: this.drumNoise, colourLock: this.colourLock || null, leadStyle: this.leadStyle || 'dark', grit: this.grit || 'fine', touch: this.touchMode, mask: this.mask, ...(this.rolled ? { rolled: this.rolled } : {}), hd: this.hd, bank: this.bank, snr: this.snr, kit: this.kit, bodyPick: this.bodyPick, gov: this.gov.serialize(), mySounds: this.mySounds, mineMode: this.mineMode, mode: this.mode, policy: this.policy, mix: this.mix, balance: 2,
      agents: Object.fromEntries(AGENT_IDS.map((id) => [id, this.agents[id].serialize()])),
      memory: this.memory.serialize(), performer: this.performer.serialize(), obsession: this.obsession.serialize(), tension: this.tension.serialize(), anti: this.anti.serialize(), conflicts: this.conflicts.serialize(), composer: this.composer.serialize(), form: this.form, ...(this.form === 'piece' ? { piece: this.piece.serialize() } : {}), song: this.song.serialize(), negotiation: this.negotiation.serialize(), interruptNext: this.interruptNext || null, acidFuncs: this.acidFuncs || [], lastReturn: this.lastReturn || null, unstableUntil: this.unstableUntil || 0, forceGap: this.forceGap || null, forceImpact: !!this.forceImpact, lastObsessionMoves: this.lastObsessionMoves || [], bassEnvLast: this.bassEnvLast || null, riffHold: this.riffHold || null, riffMoves: this.riffMoves || [], lastHoldNote: this.lastHoldNote ?? null, humanLog: this.humanLog || [], humanCount: this.humanCount || 0, autoSnapN: this.autoSnapN || 0, noiseRoles: this.noiseRoles, rel: this.rel, sourceStats: this.sources.stats, intel: this.intel.serialize(), director: this.director.serialize(), evaluator: this.evaluator.serialize(),
      snapshots: this.snapshots, userTouched: this.userTouched, staleBars: this.staleBars, recentLib: this.recentLib, structFp: this.structFp, cooldown: this.cooldown, forceFill: this.forceFill, freezeAll: this.freezeAll, gestures: this.gestures, forcedChord: this.forcedChord,
      undo: this.undoStack.slice(-20),
    };
  }
  // NEW SEED: a brand-new composition and every knob turned by the seed (big knobs, sounds, performer, faders, swing). Yours stay only the switches, mute, solo, the personality and the instruments you chose
  static reseed(old, seed, identity = null) {
    const b = new Brain({ seed, gov: old.gov.on ? 'governed' : 'free', melody: old.gov.write ? 'written' : 'loops', style: old.gov.style, crew: old.gov.crew ? 'on' : 'off', pen: old.gov.pen ? 'on' : 'off', mood: old.gov.mood, touch: old.touchMode, mask: old.mask, mix: old.mix, form: old.form, identity, policy: old.policy, mode: old.mode, drumNoise: old.drumNoise, mySounds: old.mySounds, mineMode: old.mineMode, hd: old.hd, bank: old.bank, snr: old.snr, kit: old.kit, bodyPick: old.bodyPick });
    if (old.userTouched && old.userTouched.mixMode !== undefined) b.act({ type: 'mixMode', value: old.mixMode });
    b.colourLock = old.colourLock || null; b.leadStyle = old.leadStyle || 'dark'; b.grit = old.grit || 'fine';
    b.rollKnobs(); for (const id of AGENT_IDS) for (const k of ['mute', 'solo']) b.mixer[id][k] = old.mixer[id][k];
    for (const k of ['mixMode', 'colour']) if (old.userTouched && old.userTouched[k] !== undefined && b.userTouched[k] === undefined) b.userTouched[k] = -999; /* remembered as the human's choice, not as a recent touch */
    b.say('human', `NEW SEED ${seed}: a new piece, every knob turned, your switches kept`);
    return b;
  }
  rollKnobs() { // where the seed puts the knobs: wide enough to hear another machine, never where the sound breaks or hisses
    const u = (k, lo, hi) => +(lo + (hi - lo) * hash01(`${this.seed}:knob:${k}`)).toFixed(3); const P = this.P; const near = (k, x, w, lo, hi) => clamp(u(k, x - w, x + w), lo, hi);
    Object.assign(this.macros, { energy: u('energy', 0.42, 0.82), chaos: near('chaos', P.chaos, 0.18, 0.04, 0.55), density: near('density', P.density, 0.16, 0.3, 0.85), aggression: near('aggression', P.aggression, 0.24, 0.25, 0.95), harmony: u('harmony', 0.22, 0.78), evolution: u('evolution', 0.35, 0.78), repetition: u('repetition', 0.32, 0.68), contamination: u('contamination', 0.35, 0.8), noise: u('noise', 0, 0.32) });
    const clean = this.mixMode === 'clean'; /* CLEAN stays clean */ this.rolled = { distortion: clean ? 0 : u('dist', 0, 0.2), filter: u('filter', 0.455, 0.5), swing: u('swing', -0.03, 0.08) }; Object.assign(this.sound, { ...(clean ? {} : { distortion: this.rolled.distortion, crush: u('crush', 0, 0.05) }), filter: this.rolled.filter, noise: u('hiss', 0, 0.1), chaos: u('drift', 0.05, 0.3) });
    for (const [k, w] of [['vol', 0.08], ['dly', 0.4], ['rev', 0.4]]) this.mixer.fx[k] = +clamp(this.mixer.fx[k] * u(`fx:${k}`, 1 - w, 1 + w)).toFixed(3); this.mixer.fx.pan = u('fx:pan', -0.3, 0.3); if (!this.gov.on) { for (const id of AGENT_IDS) if (id !== 'fx') { const M = this.mixer[id]; for (const [k, w] of [['vol', 0.08], ['dly', 0.45], ['rev', 0.45]]) M[k] = +clamp(M[k] * u(`${id}:${k}`, 1 - w, 1 + w)).toFixed(3); if (!['kick', 'snare', 'bass'].includes(id)) M.pan = u(`${id}:pan`, -0.3, 0.3); } for (const k of ['saturation', 'width', 'feedback', 'resonance', ...(clean ? [] : ['pressure'])]) this.sound[k] = clamp(u(`s:${k}`, this.sound[k] - 0.15, this.sound[k] + 0.15), 0.05, 0.8); }
    this.swing = clamp(this.swing + this.rolled.swing, 0, 0.3); if (this.mask.id !== 'none') this.mask = { ...this.mask, amount: u('mask', 0.35, 0.8) };
  }
  static restore(o) {
    const b = new Brain({ seed: o.seed, mix: o.mix, mode: o.mode, policy: o.policy, mySounds: o.mySounds, mineMode: o.mineMode, hd: o.hd, bank: o.bank, snr: o.snr, kit: o.kit, bodyPick: o.bodyPick }); const defMixer = JSON.parse(JSON.stringify(b.mixer));
    b.rng.state = o.rng; b.renderRng.state = o.renderRng;
    Object.assign(b, { colourLock: o.colourLock || null, leadStyle: o.leadStyle === 'classic' ? 'classic' : 'dark', grit: o.grit === 'classic' ? 'classic' : 'fine', touchMode: o.touch === 'live' ? 'live' : 'flat', mask: readMask(o.mask), ...(o.rolled ? { rolled: o.rolled } : {}), drumNoise: !!o.drumNoise, mixMode: o.mixMode || b.mixMode, bar: o.bar, bpm: o.bpm, targetBpm: o.targetBpm, swing: o.swing, key: o.key, prog: o.prog, homeProg: o.homeProg || o.prog, macros: { ...b.macros, ...o.macros }, sound: { ...b.sound, ...o.sound }, mixer: { ...b.mixer, ...o.mixer }, snapshots: o.snapshots || [], userTouched: o.userTouched || {}, staleBars: o.staleBars || 0, recentLib: o.recentLib || [], structFp: o.structFp || '', cooldown: o.cooldown || {}, forceFill: !!o.forceFill, freezeAll: !!o.freezeAll, gestures: o.gestures || [], forcedChord: o.forcedChord || null, undoStack: o.undo || [] });
    for (const id of AGENT_IDS) b.agents[id].restore(o.agents[id]);
    b.memory = MusicalMemory.restore(o.memory); b.performer.restore(o.performer); b.obsession.restore(o.obsession); b.tension.restore(o.tension); b.anti.restore(o.anti); b.conflicts.restore(o.conflicts); b.composer.restore(o.composer); b.form = formOf(o.form); if (b.form === 'piece') b.piece.restore(o.piece); b.song.restore(o.song); b.gov.restore(o.gov); b.negotiation.restore(o.negotiation); b.interruptNext = o.interruptNext || null; b.acidFuncs = o.acidFuncs || []; b.lastReturn = o.lastReturn || null; b.unstableUntil = o.unstableUntil || 0; b.forceGap = o.forceGap || null; b.forceImpact = !!o.forceImpact; b.lastObsessionMoves = o.lastObsessionMoves || []; b.bassEnvLast = o.bassEnvLast || null; b.riffHold = o.riffHold || null; b.riffMoves = o.riffMoves || []; b.lastHoldNote = o.lastHoldNote ?? null; b.humanLog = o.humanLog || []; b.humanCount = o.humanCount || 0; b.autoSnapN = o.autoSnapN || 0; b.noiseRoles = o.noiseRoles || []; b.rel = o.rel || {}; if (o.sourceStats) b.sources.stats = o.sourceStats; b.intel.restore(o.intel); b.director.restore(o.director); b.evaluator.restore(o.evaluator);
    b.recent = b.memory.history.slice(-40); b.mixGain = {};
    if ((o.balance || 0) < 2) { for (const id of AGENT_IDS) if (b.mixer[id] && defMixer[id]) Object.assign(b.mixer[id], { vol: defMixer[id].vol, dly: defMixer[id].dly, rev: defMixer[id].rev }); b.policy = 'temporary'; } /* sessions saved before the pad/bass/drums balance: new faders, interventions that follow the song */
    b.say('brain', `Session restored at bar ${b.bar} · identity "${b.memory.identity.name}" · ${b.memory.motifs.size} motifs remembered`);
    for (const p of b.allParams()) b.pendingParams.push(p);
    return b;
  }

  // ------------------------------------------------------------ compact state for the UI
  uiState() {
    const d = this.director; const sec = d.section; const ctx = this.lastCtx;
    const motifs = [...this.memory.motifs.values()].slice(-40).map((m) => ({ id: m.id, kind: m.kind, agent: m.agent, born: m.born, uses: m.uses, fitness: +m.fitness.toFixed(2), origin: m.origin, parent: m.parent, transform: m.transform, protected: m.protected }));
    return {
      seed: this.seed, bar: this.bar - 1, bpm: this.bpm, targetBpm: this.targetBpm, swing: this.swing, mode: this.mode, policy: this.policy, mix: this.mix, personality: this.P.name, mixMode: this.mixMode, drumNoise: !!this.drumNoise, colour: this.colour || null, colourLock: this.colourLock || null, leadStyle: this.leadStyle || 'dark', form: this.form, song: this.form === 'song' ? this.song.state() : null, piece: this.piece.state(), core: this.core ? [...this.core] : [], pcolor: this.P.color,
      key: keyName(this.key), keyRoot: this.key.root, keyMode: this.key.mode, root: NOTE_NAMES[this.key.root], chord: ctx ? chordName(this.key, ctx.chord) : '', chordDeg: ctx ? ctx.chord.deg : 0,
      prog: this.prog.id, progText: this.progText(), progDegs: this.prog.chords.map((c) => c.deg), progBarsPer: this.prog.barsPer, forcedChord: this.forcedChord,
      section: sec ? { id: sec.id, type: sec.type, start: sec.start, len: sec.len, energy: sec.energy, fg: sec.orch ? sec.orch.fg : [], why: sec.why, purpose: SECTIONS[sec.type].purpose, phrase: sec.phrase } : null,
      queue: d.queue.map((q) => ({ type: q.type, start: q.start, len: q.len, energy: q.energy, why: q.why })),
      scheduled: d.scheduled.map((s) => ({ bar: s.bar, msg: s.msg })), strategy: d.strategy, freeze: this.freezeAll,
      act: this.intel.act ? { n: this.intel.act.n, roman: roman(this.intel.act.n), start: this.intel.act.start, len: this.intel.act.len, shape: this.intel.act.shape, theme: this.intel.act.theme } : null,
      targetEnergy: this.intel.targetEnergy(this.bar), energy: this.evaluator.actualEnergy, tension: ctx ? ctx.tension : 0,
      dims: this.evaluator.dims, signals: this.evaluator.lastSignals, staleBars: this.staleBars, tolerance: this.repetitionTolerance(), hypnotic: this.isHypnotic(),
      macros: this.macros, macroRest: { ...REST, chaos: this.P.chaos, density: this.P.density, aggression: this.P.aggression }, sound: this.sound, mixer: this.mixer, mixGain: this.mixGain,
      library: { parts: LIBRARY_COUNT, sounds: SOUND_COUNT }, dj: this.performer.state(), djLast: this.performer.last, themes: this.obsession.state(), anti: this.anti.state(), conflicts: this.conflicts.state(), plan: this.composer.state(), negotiation: this.negotiation.state(), human: { log: (this.humanLog || []).slice(-8).map((h) => ({ n: h.n, bar: h.bar, type: h.type, target: h.target, cls: h.cls, snap: h.snap, responses: h.responses.length })), motifs: this.humanMotifs() }, noiseRole: this.agents.noise.role || null, acidFunc: this.agents.acid.level > 0 ? this.agents.acid.func || null : null, sources: this.sources.stats, relations: Object.entries(this.rel || {}).map(([id, r]) => ({ id, mode: r.mode, target: r.target, changed: this.relStats[id] || 0, human: !!r.human })), tensionPlan: this.tension.plan ? { target: this.tension.plan.target, steps: this.tension.plan.steps } : null, tensionBoost: +this.tension.boost.toFixed(2),
      gov: this.gov.on ? 'governed' : 'free', melody: this.gov.write ? 'written' : 'loops', style: this.gov.style, crew: !!this.gov.crew, pen: !!this.gov.pen, mood: this.gov.mood || 'classic', touch: this.touchMode, mask: this.mask, govState: this.gov.state(), grit: this.grit || 'fine', mySounds: this.mySounds.map((s) => ({ id: s.id, agent: s.agent, name: s.name })), mineMode: this.mineMode, hd: this.hd === 'on', bank: this.bank === 'on', snr: this.snr === 'on', kit: this.kit === 'on',
      agents: AGENT_IDS.map((id) => { const a = this.agents[id]; const snd = a.preset && (isMine(a.preset) ? this.mySounds : SOUNDS[id] || []).find((x) => x.id === a.preset); return { id, name: a.name, preset: snd ? snd.name : null, presetId: a.preset || null, presetCount: (SOUNDS[id] || []).length, lib: a.phrase ? null : a.pattern && a.pattern.lib, enabled: a.enabled, locked: a.locked, frozen: a.frozen, level: a.level, style: a.style, relation: a.relation, motifId: a.motifId, intention: a.intention, pattern: a.phrase && a.now ? a.now : a.pattern, timbre: a.timbre, body: this.bodies[id] || 0, bodyPick: this.bodyPick[id] ?? 'auto', energy: a.energy, repeat: a.repeatCount, touched: a.userTouch ? { policy: a.userTouch.policy, until: a.userTouch.until } : null, notes: a.lastNotes.map((n) => [+n.s.toFixed(3), n.n, +n.v.toFixed(2), +(n.l || 1).toFixed(2)]) }; }),
      history: this.memory.sections.slice(-48).map((s) => ({ type: s.type, start: s.start, len: s.len, energy: s.energy, success: s.success, act: s.act, prog: s.prog, key: s.key })),
      log: this.recent.slice(-50), motifs, motifCount: this.memory.motifs.size, identity: this.memory.identity,
      snapshots: this.snapshots.map((s) => ({ id: s.id, label: s.label, bar: s.bar, time: s.time, auto: !!s.auto })), undoDepth: this.undoStack.length, gestures: this.gestures.map((g) => ({ key: g.key, bars: g.bars })),
    };
  }
}

// convert a motif to another agent's idiom
export function adaptPattern(p, target, rng) {
  let q = clonePattern(p);
  if (!q.lanes.n) { // drum → melodic rhythm
    const lane = emptyLane(STEPS); const src = Object.values(q.lanes).find((l) => l.some(Boolean)) || emptyLane(STEPS);
    src.slice(0, STEPS).forEach((c, i) => { if (c) lane[i] = { d: rng.pick([0, 0, 2, 4, 7]), o: 0, c: 0, l: 1, v: c.v ?? 0.8, p: 1, a: false, s: false }; });
    q = { len: STEPS, lanes: { n: lane }, follow: 'chord' };
  }
  if (target === 'lead' && q.len === 16) q = T.augment(q);
  if (target !== 'lead' && q.len > 16) q = { ...q, len: 16, lanes: { n: q.lanes.n.slice(0, 16) } };
  if (target === 'stab') q.lanes.n = q.lanes.n.map((c) => (c ? { ...c, d: 0, o: 0, l: Math.min(2, c.l || 1) } : null));
  if (target === 'bass') q.lanes.n = q.lanes.n.map((c) => (c ? { ...c, o: Math.min(1, Math.max(0, c.o || 0)) } : null));
  if (target === 'acid') q.lanes.n = q.lanes.n.map((c) => (c ? { ...c, a: rng.chance(0.3), s: rng.chance(0.2), l: Math.min(2, c.l || 1) } : null));
  q.follow = q.follow || 'chord';
  return q;
}

export { AGENT_IDS, AGENT_DEFS, AGENT_INDEX, PERSONALITIES, SECTIONS, MODES };
