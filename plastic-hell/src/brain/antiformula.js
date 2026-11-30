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
};
// ways of preparing a release (the tension engine used to know only one)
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
      strat = pick([['fierce', 1]]); if (strat) out.why = 'a breakdown that attacks instead of resting';
    } else if (['GROOVE', 'DEVELOPMENT'].includes(plan.type) && chance(0.22 + formula * 0.35 + (this.metrics && this.metrics.dense ? 0.3 : 0))) {
      strat = pick([['meterDrift', 1], ['minimal', this.metrics && this.metrics.dense ? 1.4 : 0.5], ['subtract', 0.8], ['noiseTakeover', 0.35]]);
      if (strat === 'noiseTakeover') out.noiseRole = 'replace';
    } else if (['DROP', 'RELEASE'].includes(plan.type) && chance(0.15 + formula * 0.3)) {
      strat = pick([['subtract', 1], ['kickless', 0.6]]);
    }
    // section lengths: if every section has been 8/16/32 bars, use an odd length
    const conventional = this.lengths.slice(-6).every((l) => [8, 16, 32].includes(l));
    if (!strat && conventional && this.lengths.length >= 6 && ['GROOVE', 'DEVELOPMENT', 'BREAKDOWN', 'TENSION', 'VALLEY'].includes(out.type) && chance(0.35)) { strat = 'oddLength'; out.len = rng.pick([12, 20, 24, 6, 10]); }
    if (strat) { out.anti = strat; this.strategies.push({ name: strat, bar: startBar, type: out.type, why: out.why }); if (this.strategies.length > 80) this.strategies.shift(); this.forceNext = null; }
    this.note(prevType, out, startBar);
    return out;
  }
  note(prevType, out, startBar) { this.trans.push(`${prevType}>${out.type}`); if (this.trans.length > 60) this.trans.shift(); }
  noteLength(len) { this.lengths.push(len); if (this.lengths.length > 30) this.lengths.shift(); }

  // ---------- choose how a release is prepared: the least worn recipe that suits the target
  pickRecipe(target, rng) {
    const w = {};
    for (const r of Object.keys(RECIPES)) {
      let x = { classic: 1, riser: 0.9, roll: 0.9, strip: 0.7, noiseWall: 0.7, cold: 0.45, sweep: 0.7 }[r];
      x *= Math.pow(0.35, this.recipes.slice(-6).filter((y) => y === r).length); // worn recipes fade
      if (target === 'BURST' && r === 'cold') x *= 2;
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
    else if (action === 'redirect') { b.director.queue = []; b.director.forced = b.evaluator.actualEnergy > 0.6 ? rng.pick(['VALLEY', 'BREAKDOWN']) : rng.pick(['BURST', 'TENSION']); b.director.ensureQueue(rng); msg = `energy has stayed flat — changing direction toward ${b.director.queue[0] ? b.director.queue[0].type : '?'}`; }
    else if (action === 'newStrategy') { this.forceNext = true; msg = 'the last transitions all look alike — the next one must take another road'; }
    else if (action === 'noise') { this.forceNoise = true; msg = 'noise has been absent — it will take a rhythmic role next'; }
    else { const t = b.obsession.themes.filter((x) => !x.retired).sort((x, y) => y.importance - x.importance)[0]; if (t) { b.themeReturn({ theme: t, how: rng.pick(['reharm', 'rhythm', 'register', 'function']) }); msg = `reinterpreting theme ${t.name} to change its function`; } }
    if (!msg) return;
    this.responses.push({ bar: b.bar, action, monotony: this.monotony, msg }); if (this.responses.length > 60) this.responses.shift();
    b.say('longform', `Long-form (monotony ${this.monotony}): ${msg}`);
  }

  state() {
    const top = {}; for (const k of this.trans.slice(-16)) top[k] = (top[k] || 0) + 1;
    return { monotony: this.monotony, metrics: this.metrics, habits: Object.entries(top).sort((a, c) => c[1] - a[1]).slice(0, 4), strategies: this.strategies.slice(-6), recipes: this.recipes.slice(-6), responses: this.responses.slice(-4) };
  }
  serialize() { return { trans: this.trans, recipes: this.recipes, strategies: this.strategies, lengths: this.lengths, responses: this.responses, monotony: this.monotony, lastEval: this.lastEval, win: this.win, metrics: this.metrics, forceNext: this.forceNext, forceNoise: !!this.forceNoise }; }
  restore(o) { if (o) Object.assign(this, o); }
}
