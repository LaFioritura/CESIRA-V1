// ANTI-FORMULA DIRECTOR + LONG-FORM INTELLIGENCE
// The director recognises its own habits (which transitions, which preparations, which section lengths it keeps
// using) and, when a familiar solution is becoming predictable, chooses a different structural strategy.
// Every unusual decision is motivated by a measured habit or by the long-form monitor — never by dice alone.
import { clamp } from './rng.js';

export const STRATEGIES = {
  collapse: 'the build collapses instead of dropping',
  kickless: 'a drop without the kick — bass and riff carry it',
  fierce: 'the breakdown brings the most aggressive riff instead of a pad',
  unresolved: 'the transition refuses resolution (no impact, no drop)',
  minimal: 'a dense passage suddenly becomes minimal',
  meterDrift: 'the groove slowly loses its meter (3 against 4), then snaps back',
  oddLength: 'an unconventional section length',
  subtract: 'an expected element is removed instead of adding one',
  noiseTakeover: 'noise takes over the percussion',
  falseDrop: 'a false drop: the impact never comes, only a fragment remains',
  isolate: 'one agent alone — everything else steps out',
  pause: 'an unresolved pause, then the return after silence',
  bassOut: 'the bass withdraws, then returns with an impact',
  oldReturn: 'an old idea returns unexpectedly',
  displace: 'the whole groove shifts against the kick',
  unstable: 'the harmony loses its footing for a few bars',
};
// ways of preparing a release (the tension engine used to know only one)
// how a drop is entered when the previous section did not prepare it (v3 always inserted a BUILD)
export const DROP_ENTRIES = {
  prepared: 'a build prepares it',
  abrupt: 'it arrives with no preparation at all',
  afterSilence: 'a bar of silence, then the drop',
  falseDrop: 'the build leads to a false drop (a short empty valley), then the real one',
  incompleteBuild: 'the build is cut short — the drop arrives early',
};
export const RECIPES = {
  classic: 'strip the hats, hold the bass, raise the harmony, filter the riff, cut',
  riser: 'riser and filter climb, nothing removed',
  roll: 'snare roll and hat ratchets, no silence',
  strip: 'everything leaves except the kick, then a full bar of silence',
  noiseWall: 'a wall of gated noise grows over the groove',
  cold: 'no preparation at all — the release arrives cold',
  sweep: 'the whole mix is high-passed away, then slammed back',
};

export class AntiFormula {
  constructor(brain) {
    this.brain = brain; this.trans = []; this.recipes = []; this.strategies = []; this.lengths = [];
    this.win = []; this.lastEval = 0; this.responses = []; this.monotony = 0; this.metrics = null; this.forceNext = null;
  }
  // MULTI-TIMESCALE: micro events (a counter-rhythm, a tension move, an interruption, a drum mutation) are remembered;
  // the director may let one of them grow into the next section's decision.
  seed(kind, agent) { const b = this.brain; (this.seeds = this.seeds || []).push({ bar: b.bar, kind, agent, used: false }); if (this.seeds.length > 30) this.seeds.shift(); }
  growSeed(out, rng) {
    const b = this.brain; const s = (this.seeds || []).filter((x) => !x.used && b.bar - x.bar <= 32).pop(); if (!s || !rng.chance(0.45)) return null;
    s.used = true; const who = b.agents[s.agent] ? b.agents[s.agent].name : s.agent;
    if (s.kind === 'counter' && ['GROOVE', 'DEVELOPMENT', 'TENSION', 'RELEASE'].includes(out.type)) { out.fgHint = s.agent; return `the ${who} counter-rhythm (bar ${s.bar}) grows into this section`; }
    if (s.kind === 'tension') return (out.anti = 'unstable', `the ${who} tension (bar ${s.bar}) spreads to the harmony`);
    if (s.kind === 'interrupt') return (out.anti = 'pause', `the ${who} interruption (bar ${s.bar}) becomes a structural pause`);
    if (s.kind === 'mutation') return (out.anti = 'displace', `a drum mutation (bar ${s.bar}) shifts the whole groove`);
    return null;
  }

  habit(list, key, n = 12) { const r = list.slice(-n); return r.length ? r.filter((x) => x === key).length / r.length : 0; }
  used(name, n = 4) { return this.strategies.slice(-n).some((s) => s.name === name); }

  // ---------- structural review of a planned transition (called by the director while planning)
  review(prevType, plan, startBar, rng) {
    const b = this.brain; const out = { ...plan };
    if (b.mode === 'manual' || plan.why === 'human override') { this.note(prevType, out, startBar); return out; }
    const drops = this.trans.slice(-8).filter((k) => k.endsWith('>DROP')).length; // how dominant has the drop become?
    const formula = clamp(this.habit(this.trans, `${prevType}>${plan.type}`) * 2 + drops / 8 + (this.forceNext ? 0.5 : 0));
    const lastAt = this.strategies.length ? this.strategies[this.strategies.length - 1].bar : -999;
    const room = startBar - lastAt >= 24 || this.forceNext; // never two strategies back to back
    const evo = b.macros.evolution; const chance = (x) => room && rng.chance(clamp(x * (0.6 + evo * 0.8)));
    const pick = (cands) => { const ok = cands.filter(([n]) => !this.used(n)); return ok.length ? rng.weighted(ok) : null; };
    let strat = null;
    const dropRoom = startBar - (this.strategies.filter((x) => ['collapse', 'kickless', 'unresolved', 'noiseTakeover'].includes(x.name)).pop() || { bar: -999 }).bar >= 16;
    if (plan.type === 'DROP' && ['BUILD', 'TENSION'].includes(prevType) && dropRoom && rng.chance(clamp(formula * 0.75 * (0.6 + evo * 0.8)))) {
      strat = pick([['collapse', 1], ['kickless', 0.9], ['unresolved', 0.7], ['noiseTakeover', 0.5]]);
      if (strat === 'collapse') { out.type = rng.pick(['BREAKDOWN', 'VALLEY']); out.why = `the build collapses instead of dropping (${drops} drops in the last 8 sections)`; }
      if (strat === 'unresolved') { out.type = rng.pick(['DEVELOPMENT', 'GROOVE']); out.why = 'refusing the expected release'; }
      if (strat === 'kickless') out.why = 'a drop without its kick — the expected element removed';
      if (strat === 'noiseTakeover') { out.noiseRole = 'replace'; out.why = 'noise takes the drums for this drop'; }
    } else if (plan.type === 'BREAKDOWN' && chance(0.25 + formula * 0.4)) {
      strat = pick([['fierce', 1], ['isolate', 0.7], ['pause', 0.4]]); if (strat === 'fierce') out.why = 'a breakdown that attacks instead of resting';
    } else if (['GROOVE', 'DEVELOPMENT'].includes(plan.type) && chance(0.22 + formula * 0.35 + (this.metrics && this.metrics.dense ? 0.3 : 0))) {
      const M = this.metrics || {}; const old = b.obsession.themes.some((t) => t.state === 'dormant') || [...b.memory.motifs.values()].some((m) => startBar - m.born > 200 && m.fitness > 0.55);
      strat = pick([['meterDrift', 1], ['minimal', M.dense ? 1.4 : 0.5], ['subtract', 0.8], ['noiseTakeover', 0.35], ['isolate', M.dense ? 1 : 0.3], ['pause', M.silenceBars === 0 ? 0.8 : 0.2], ['oldReturn', old ? 0.9 : 0], ['displace', 0.5], ['unstable', M.harmonies <= 1 ? 1 : 0.3]]);
      if (strat === 'noiseTakeover') out.noiseRole = 'replace';
    } else if (['DROP', 'RELEASE'].includes(plan.type) && chance(0.15 + formula * 0.3)) {
      strat = pick([['subtract', 1], ['kickless', 0.6], ['bassOut', 0.6], ['pause', 0.3]]);
    }
    if (!strat) { const g = this.growSeed(out, rng); if (g) { strat = out.anti || 'grown'; out.why = g; if (out.anti) out.anti = out.anti; b.say('anti', `Micro → section: ${g}`); } }
    if (strat === 'grown') { this.note(prevType, out, startBar); return out; }
    // section lengths: if every section has been 8/16/32 bars, use an odd length
    const conventional = this.lengths.slice(-6).every((l) => [8, 16, 32].includes(l));
    if (!strat && conventional && this.lengths.length >= 6 && ['GROOVE', 'DEVELOPMENT', 'BREAKDOWN', 'TENSION', 'VALLEY'].includes(out.type) && chance(0.35)) { strat = 'oddLength'; out.len = rng.pick([12, 20, 24, 6, 10]); }
    if (strat) { out.anti = strat; this.strategies.push({ name: strat, bar: startBar, type: out.type, why: out.why }); if (this.strategies.length > 80) this.strategies.shift(); this.forceNext = null; }
    this.note(prevType, out, startBar);
    return out;
  }
  note(prevType, out, startBar) { this.trans.push(`${prevType}>${out.type}`); if (this.trans.length > 60) this.trans.shift(); }
  noteLength(len) { this.lengths.push(len); if (this.lengths.length > 30) this.lengths.shift(); }

  // ---------- choose how a drop is entered (least worn entry wins; conventional preparation stays the most common)
  pickDropEntry(prevType, rng) {
    const base = { prepared: 1.4, abrupt: 0.7, afterSilence: 0.7, falseDrop: 0.55, incompleteBuild: 0.6 };
    if (this.brain.mode === 'chaos') { base.abrupt *= 1.6; base.falseDrop *= 1.4; }
    const P = this.brain.P; base.abrupt *= 0.6 + (P.abruptness ?? 0.4); base.afterSilence *= 0.6 + (P.abruptness ?? 0.4);
    const w = {}; for (const [k, x] of Object.entries(base)) w[k] = x * Math.pow(0.4, (this.entries || []).slice(-5).filter((y) => y === k).length);
    const e = rng.weighted(w); (this.entries = this.entries || []).push(e); if (this.entries.length > 40) this.entries.shift(); return e;
  }

  // ---------- choose how a release is prepared: the least worn recipe that suits the target
  pickRecipe(target, rng) {
    const w = {};
    for (const r of Object.keys(RECIPES)) {
      let x = { classic: 1, riser: 0.9, roll: 0.9, strip: 0.7, noiseWall: 0.7, cold: 0.45, sweep: 0.7 }[r];
      x *= Math.pow(0.35, this.recipes.slice(-6).filter((y) => y === r).length); // worn recipes fade
      if (target === 'BURST' && r === 'cold') x *= 2;
      if (r === 'noiseWall' && this.brain.composer && !this.brain.composer.allows('noise')) x = 0; if (r === 'noiseWall' && !this.brain.drumNoise && this.brain.P.dominant !== 'noise') x = 0; /* CLEAN KIT: no noise wall either */ // no noise wall without a plan role for noise
      w[r] = x;
    }
    const r = rng.weighted(w); this.recipes.push(r); if (this.recipes.length > 40) this.recipes.shift(); return r;
  }

  // ---------- LONG-FORM MONITOR: is the performance still developing, or just continuing?
  observeBar(byAgent, ctx) {
    const b = this.brain; const sec = b.director.section;
    const LAYER = ['bass', 'acid', 'riff', 'stab', 'lead', 'atmos', 'noise'];
    const layers = LAYER.filter((id) => (byAgent[id] || []).length).length;
    const notes = Object.values(byAgent).reduce((s, l) => s + (l ? l.length : 0), 0);
    this.win.push({ bar: b.bar, layers, notes, noise: (byAgent.noise || []).length > 0, energy: ctx.energy, fg: sec.orch && sec.orch.fg[0], prog: b.prog.id, type: sec.type, silent: notes < 6 });
    if (this.win.length > 128) this.win.shift();
    if (b.bar - this.lastEval >= 32 && this.win.length >= 64) { this.lastEval = b.bar; this.evaluate(); }
  }
  evaluate() {
    const b = this.brain; const W = this.win.slice(-64); const n = W.length;
    const mean = (f) => W.reduce((s, x) => s + f(x), 0) / n;
    const lm = mean((x) => x.layers); const lv = Math.sqrt(mean((x) => (x.layers - lm) ** 2));
    const e = W.map((x) => x.energy); const eRange = Math.max(...e) - Math.min(...e);
    const fgCount = {}; for (const x of W) if (x.fg) fgCount[x.fg] = (fgCount[x.fg] || 0) + 1; const dom = Math.max(0, ...Object.values(fgCount)) / n;
    const domAgent = Object.entries(fgCount).sort((a, c) => c[1] - a[1])[0];
    const progs = new Set(W.map((x) => x.prog)).size; const types = new Set(W.map((x) => x.type)).size;
    const noise = mean((x) => (x.noise ? 1 : 0)); const silence = W.filter((x) => x.silent).length;
    const transDiv = new Set(this.trans.slice(-8)).size / Math.max(1, Math.min(8, this.trans.length));
    const m = { layerVar: +lv.toFixed(2), energyRange: +eRange.toFixed(2), dominance: +dom.toFixed(2), dominant: domAgent ? domAgent[0] : null, harmonies: progs, sectionTypes: types, noise: +noise.toFixed(2), silenceBars: silence, transitionDiversity: +transDiv.toFixed(2), dense: lm > 3.6 && lv < 0.6 };
    // monotony: each dimension that stopped moving adds to the score
    const parts = { flatDensity: lv < 0.55 ? 1 : lv < 0.9 ? 0.4 : 0, flatEnergy: eRange < 0.2 ? 1 : eRange < 0.35 ? 0.4 : 0, dominance: dom > 0.7 ? 1 : dom > 0.55 ? 0.4 : 0, staticHarmony: progs <= 1 ? 1 : 0, noSpace: silence === 0 && lm > 3 ? 0.5 : 0, sameTransitions: transDiv < 0.5 ? 1 : 0 };
    const score = (parts.flatDensity * 1 + parts.flatEnergy * 1.2 + parts.dominance * 0.9 + parts.staticHarmony * 0.8 + parts.noSpace * 0.6 + parts.sameTransitions * 0.9) / 5.4;
    this.metrics = m; this.monotony = +score.toFixed(2);
    if (score >= 0.32 && b.mode !== 'manual' && !b.freezeAll) this.respond(parts, m);
  }
  respond(parts, m) {
    const b = this.brain; const rng = b.rng; const A = b.agents;
    const w = {
      rest: parts.dominance * 1.2, subtract: parts.flatDensity, silence: (parts.noSpace + parts.flatDensity * 0.5), destabilize: parts.staticHarmony * 1.1,
      redirect: parts.flatEnergy * 1.1, newStrategy: parts.sameTransitions, reinterpret: 0.4 + parts.dominance * 0.3, noise: m.noise < 0.25 ? 0.6 : 0,
    };
    const recent = this.responses.slice(-2).map((r) => r.action); for (const k of Object.keys(w)) if (recent.includes(k)) w[k] *= 0.3;
    const action = rng.weighted(Object.entries(w).filter(([, x]) => x > 0).map(([k, x]) => [k, x]) .concat([['reinterpret', 0.05]]));
    let msg = '';
    if (action === 'rest' && m.dominant && A[m.dominant] && b.canModify(m.dominant)) { A[m.dominant].level = 0; b.director.schedule(b.bar + 8, { action: 'enter', id: m.dominant, level: 2 }, `${A[m.dominant].name} returns`); msg = `${A[m.dominant].name} has led ${Math.round(m.dominance * 100)}% of the last 64 bars — it rests for a phrase`; }
    else if (action === 'subtract') { const on = ['acid', 'stab', 'lead', 'atmos', 'riff'].filter((id) => A[id].level > 0 && b.canModify(id)); const out = rng.shuffle(on).slice(0, Math.min(2, Math.max(0, on.length - 1))); for (const id of out) A[id].level = 0; msg = out.length ? `density has not moved for 64 bars — removing ${out.map((id) => A[id].name).join(' + ')}` : ''; }
    else if (action === 'silence') { b.forceGap = rng.pick([2, 4, 8]); msg = 'no negative space for 64 bars — an unexpected silence'; }
    else if (action === 'destabilize') { const cur = b.chordAt(0).deg; b.forcedChord = { deg: (cur + rng.pick([3, 4, 5])) % 7, seventh: true, from: b.bar, until: b.bar + 2 }; msg = 'the harmony has not moved — pulling it to a distant chord for two bars'; }
    else if (action === 'redirect' && b.form !== 'song') { b.director.clearQueue(); b.director.forced = b.evaluator.actualEnergy > 0.6 ? rng.pick(['VALLEY', 'BREAKDOWN']) : rng.pick(['BURST', 'TENSION']); b.director.ensureQueue(rng); msg = `energy has stayed flat — changing direction toward ${b.director.queue[0] ? b.director.queue[0].type : '?'}`; }
    else if (action === 'newStrategy') { this.forceNext = true; msg = 'the last transitions all look alike — the next one must take another road'; }
    else if (action === 'noise') { this.forceNoise = true; msg = 'noise has been absent — it will take a rhythmic role next'; }
    else { const t = b.obsession.themes.filter((x) => !x.retired).sort((x, y) => y.importance - x.importance)[0]; if (t) { b.themeReturn({ theme: t, how: rng.pick(['reharm', 'rhythm', 'register', 'function']) }); msg = `reinterpreting theme ${t.name} to change its function`; } }
    if (!msg) return;
    this.responses.push({ bar: b.bar, action, monotony: this.monotony, msg }); if (this.responses.length > 60) this.responses.shift();
    b.say('longform', `Long-form (monotony ${this.monotony}): ${msg}`);
  }

  state() {
    const top = {}; for (const k of this.trans.slice(-16)) top[k] = (top[k] || 0) + 1;
    return { monotony: this.monotony, metrics: this.metrics, habits: Object.entries(top).sort((a, c) => c[1] - a[1]).slice(0, 4), strategies: this.strategies.slice(-6), recipes: this.recipes.slice(-6), entries: (this.entries || []).slice(-6), responses: this.responses.slice(-4) };
  }
  serialize() { return { seeds: this.seeds || [], entries: this.entries || [], trans: this.trans, recipes: this.recipes, strategies: this.strategies, lengths: this.lengths, responses: this.responses, monotony: this.monotony, lastEval: this.lastEval, win: this.win, metrics: this.metrics, forceNext: this.forceNext, forceNoise: !!this.forceNoise }; }
  restore(o) { if (o) Object.assign(this, o); }
}
