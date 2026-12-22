// THE COMPOSITION DIRECTOR — musical intention before musical activity.
// Before the agents render anything, every section gets a PLAN: its purpose, one protagonist, a few supporting voices,
// the voices that must stay silent, a density target, a noise policy, a motif behaviour, a transition strategy, the
// entries/exits of each phrase, and its NEGATIVE SPACE (planned silences of three kinds: notes / instrument / total
// output including effect tails). The plan is AUTHORITATIVE: the gate at the end of every bar enforces it on the final
// notes. Agents, negotiation, obsession and conflicts may propose; only the plan decides who plays.
//
//   COMPOSITIONAL decision  → this file (what should happen)
//   ORCHESTRATION decision  → this file (who may perform it) — director.orchestrate is now only a suggestion
//   PERFORMANCE decision    → agents / performer (how the allowed material is played)
//   SOUND decision          → timbres, mixer, worklet (what it sounds like)
import { clamp } from './rng.js';
import { degreeToMidi } from './theory.js';
import { genBassLine } from './patterns.js';

const MEL = ['riff', 'bass', 'acid', 'stab', 'lead'];
const DRUMS = ['kick', 'snare', 'hat'];
// purpose and density (number of non-drum voices, protagonist included) of each section type
const PURPOSE = {
  INTRO: ['establish the identity', 1], GROOVE: ['lock the groove around one idea', 2], DEVELOPMENT: ['develop the idea', 2], BUILD: ['raise the pressure without adding voices', 1],
  TENSION: ['unsettle', 1], DROP: ['release with force', 3], BREAKDOWN: ['strip down, expose', 1], RELEASE: ['restore the force, transformed', 3], VALLEY: ['breathe', 1], BURST: ['controlled destruction', 3],
};
// which drums play: k s h
const DRUM_PLAN = { GROOVE: 'ksh', DEVELOPMENT: 'ksh', BUILD: 'ksh', DROP: 'ksh', RELEASE: 'ksh', BURST: 'ksh', TENSION: 'kh', VALLEY: 'h', BREAKDOWN: '', INTRO: 'k' };
// who supports whom
const SUPPORT = { riff: ['bass', 'stab', 'acid'], bass: ['acid', 'riff', 'stab'], acid: ['bass', 'stab', 'riff'], stab: ['bass', 'riff', 'acid'], lead: ['bass', 'stab'], noise: ['bass'] };
// how much noise each personality allows (share of sections that may give noise a role)
const NOISE_BUDGET = { destroyer: 0, industrial: 0.1, acid: 0, pop: 0, noise: 0.6 }; /* CLEAN KIT: the noise instrument stays out (only the NOISE and INDUSTRIAL personalities keep a little); DRUM NOISE ON restores it */
const NOISE_BUDGET_ON = { destroyer: 0.22, industrial: 0.5, acid: 0.18, pop: 0.08, noise: 0.7 }; // with the DRUM NOISE option (the previous budget)
// a groove section where the bass may lead (and choose a slap / reverse voice)
const BASS_LEADS = ['GROOVE', 'DROP', 'DEVELOPMENT', 'RELEASE', 'TENSION', 'BURST'];

export class Composer {
  constructor(brain) { this.brain = brain; this.plan = null; this.plans = []; this.noiseCooldownUntil = -1; this.lastProtagonist = null; this.contrastFrom = null; this.spaceLog = []; }

  humanHeld(id) { const b = this.brain; const a = b.agents[id]; return !!a && ((a.userTouch && b.protectedFor(id)) || a.locked || a.frozen); }
  allows(id) { const p = this.plan; if (!p || p.open) return true; return p.allowed.has(id) || id === 'fx' || this.humanHeld(id); }

  // ---------------------------------------------------------------- the plan of a section
  planSection(sec, prev, rng) {
    const b = this.brain; const A = b.agents; const t = sec.type; const P = b.P; const dom = P.dominant || 'destroyer';
    const [purpose, baseD] = PURPOSE[t] || ['continue', 2];
    let density = baseD + (dom === 'noise' && ['DROP', 'BURST'].includes(t) ? 1 : 0);
    if (t === 'GROOVE' && rng.chance(0.35)) density = 1; // sometimes a kick, a bass and one idea are the whole groove
    const obs = b.obsession.obsessed(); const next = b.director.queue[0];
    // ---- motif behaviour: HOLD is the default; contrast removes the main idea so that its RETURN means something
    let motif = { GROOVE: 'hold', DROP: 'hold', RELEASE: 'micro', DEVELOPMENT: rng.weighted({ develop: 0.5, micro: 0.3, hold: 0.2 }), BREAKDOWN: rng.weighted({ fragment: 0.5, hold: 0.3, contrast: 0.2 }), BUILD: rng.weighted({ hold: 0.6, fragment: 0.4 }), TENSION: rng.weighted({ hold: 0.5, micro: 0.5 }), VALLEY: rng.weighted({ contrast: 0.4, hold: 0.6 }), BURST: 'hold', INTRO: 'hold' }[t] || 'hold';
    if (this.contrastFrom && ['GROOVE', 'DROP', 'RELEASE', 'DEVELOPMENT'].includes(t)) motif = 'return';
    // ---- protagonist: continuity first (an idea is worth keeping), obsession and strategies can override
    const en = (id) => A[id] && A[id].enabled;
    let protagonist;
    const ret = b.lastReturn && b.lastReturn.bar === sec.start ? b.lastReturn : null;
    if (sec.isolated) protagonist = sec.isolated;
    else if (sec.fgHint && en(sec.fgHint)) protagonist = sec.fgHint; // an explicit decision for this section (micro → section) comes first
    else if (ret && en(ret.agent) && MEL.includes(ret.agent)) { protagonist = ret.agent; motif = 'return'; }
    else if (motif === 'return' && this.contrastFrom && en(this.contrastFrom)) protagonist = this.contrastFrom;
    else if (obs && MEL.includes(obs.agent) && en(obs.agent)) protagonist = obs.agent;
    else {
      const w = {};
      for (const id of [...MEL, 'noise']) { if (!en(id)) continue; let x = (P.focus[id] ?? 0.3) + 0.05; if (id === 'lead' && (P.focus.lead ?? 0) < 0.9) x *= 0.35; if (id === 'noise') x *= this.noiseAllowed(t) && !(b.form === 'song' && !b.drumNoise && dom !== 'noise') ? (dom === 'noise' || b.drumNoise ? 0.3 : 0.1) : 0; if (id === 'bass' && BASS_LEADS.includes(t) && (P.focus.bass ?? 0.5) >= 0.5) x *= 3; if (id === 'acid' && dom !== 'acid') x *= 0.4; /* acid is a colour, rarely the lead (unless the ACID personality) */ if (id === this.lastProtagonist && motif !== 'contrast') x *= 3.5; if (id === this.lastProtagonist && motif === 'contrast') x = 0; if (x > 0) w[id] = x; }
      protagonist = Object.keys(w).length ? rng.weighted(w) : 'riff';
    }
    if (motif === 'contrast') this.contrastFrom = this.lastProtagonist || protagonist; else if (motif === 'return') this.contrastFrom = null;
    // ---- supporters
    const pool = MEL.filter((id) => en(id) && id !== protagonist && (id !== 'lead' || (P.focus.lead ?? 0) >= 0.9 || (SUPPORT[protagonist] || []).includes('lead')));
    if (obs && obs.agents) for (const id of obs.agents) if (MEL.includes(id) && en(id) && !pool.includes(id) && id !== protagonist) pool.push(id); // the obsession's adopters may support
    if (['BREAKDOWN', 'VALLEY', 'INTRO'].includes(t) && en('atmos')) pool.push('atmos');
    const rel = SUPPORT[protagonist] || []; const supporters = [];
    if (ret && ret.agent !== protagonist && en(ret.agent) && MEL.includes(ret.agent) && density > 1) { supporters.push(ret.agent); } const cand = pool.slice();
    for (const s0 of supporters) if (cand.includes(s0)) cand.splice(cand.indexOf(s0), 1);
    for (let k = supporters.length; k < Math.max(0, density - 1) && cand.length; k++) { const w = cand.map((id) => [id, ((P.focus[id] ?? 0.3) + 0.05 + (rel.indexOf(id) === 0 ? 0.25 : rel.includes(id) ? 0.1 : 0) + (id === 'atmos' ? 0.45 : 0)) * (id === 'acid' && dom !== 'acid' ? 0.45 : 1)]); const pick = rng.weighted(w); supporters.push(pick); cand.splice(cand.indexOf(pick), 1); }
    // ---- drums: energy does not need more voices; the drums carry it
    let drums = DRUM_PLAN[t] ?? 'ksh';
    if (sec.anti === 'kickless') drums = drums.replace('k', '');
    if (protagonist === 'bass' && rng.chance(0.4)) A.kick.relation = 'sparse'; // a bass protagonist makes the kick selective
    if (t === 'BREAKDOWN' && rng.chance(0.3)) drums = 'h';
    // ---- foundation: in this music a kick and a bassline are the floor, not an extra voice
    const foundation = drums.includes('k') && en('bass') && protagonist !== 'bass' && (P.focus.bass ?? 0.5) >= 0.6 && !['BREAKDOWN', 'VALLEY'].includes(t) && sec.anti !== 'bassOut' && !sec.isolated;
    if (foundation) { const i = supporters.indexOf('bass'); if (i >= 0) supporters.splice(i, 1); }
    // ---- noise policy: a strict budget, a reason, and a cooldown
    let noise = 'silent';
    if (protagonist === 'noise') noise = 'takeover';
    else if (this.noiseAllowed(t) && rng.chance((b.drumNoise ? NOISE_BUDGET_ON : NOISE_BUDGET)[dom] ?? 0.2)) noise = { GROOVE: 'perc', DROP: 'perc', DEVELOPMENT: 'texture', BREAKDOWN: 'atmos', VALLEY: 'atmos', TENSION: 'counter', BUILD: 'perc', RELEASE: 'perc', BURST: 'perc' }[t] || 'silent';
    if (['perc', 'counter'].includes(noise) && !b.drumNoise && dom !== 'noise') noise = 'silent'; // no noise in the drum kit unless asked
    if (b.form === 'song' && !b.drumNoise && dom !== 'noise' && noise !== 'takeover') noise = 'silent'; // songs: no noise colour unless asked
    if (noise !== 'silent') this.noiseCooldownUntil = sec.start + sec.len + (dom === 'noise' ? 16 : dom === 'industrial' ? 32 : 64 + Math.round(rng.next() * 64));
    // ---- transition strategy into the next section
    let transition = 'none';
    if (next) {
      if (next.entry === 'abrupt') transition = 'cut'; else if (next.entry === 'afterSilence') transition = 'silence';
      else if (['DROP', 'RELEASE', 'BURST'].includes(next.type) && t === 'BUILD') transition = 'prepared';
      else if (['BREAKDOWN', 'VALLEY'].includes(next.type)) transition = rng.weighted({ filter: 1, tail: 0.8, cut: 0.4 });
      else if (['GROOVE', 'DROP', 'RELEASE'].includes(next.type) && ['BREAKDOWN', 'VALLEY', 'TENSION'].includes(t)) transition = rng.weighted({ kickdrop: 1, silence: 0.6, none: 0.4 });
    }
    // ---- allowed voices now, and the phrase timeline (entries with a reason, exits with a reason)
    const allowed = new Set([protagonist, ...supporters.slice(0, sec.len >= 16 ? Math.max(0, supporters.length - 1) : supporters.length), ...[...drums].map((c) => ({ k: 'kick', s: 'snare', h: 'hat' }[c]))]);
    if (noise !== 'silent') allowed.add('noise');
    if (foundation) allowed.add('bass');
    const timeline = [];
    if (sec.len >= 16 && supporters.length > 0) { const late = supporters[supporters.length - 1]; if (!allowed.has(late)) timeline.push({ bar: sec.start + sec.phrase, add: late, why: 'the second phrase opens up' }); }
    if (sec.len >= 16 && next && ['BREAKDOWN', 'VALLEY', 'TENSION'].includes(next.type) && supporters.length) timeline.push({ bar: sec.start + sec.len - sec.phrase, remove: supporters[0], why: 'making room before the transition' });
    // ---- the bass voice: when the bass leads (or carries the floor in a groove) it may play SLAP or REVERSE
    let bassVoice = 'normal';
    if (en('bass') && BASS_LEADS.includes(t) && drums.includes('k')) {
      if (protagonist === 'bass') bassVoice = rng.weighted({ slap: 1, reverse: 0.85, normal: 0.45 });
      else if (foundation) bassVoice = rng.weighted({ normal: 1.4, slap: 0.4, reverse: 0.35 });
    }
    // ---- carpet: a long sustained pad under calm (and some groove) sections — background, outside the voice count
    const carpetP = { BREAKDOWN: 0.95, VALLEY: 0.9, INTRO: 0.75, RELEASE: 0.6, DEVELOPMENT: 0.6, GROOVE: 0.55, TENSION: 0.4, BUILD: 0.35, DROP: 0.3 }[t] ?? 0; /* the pad is the bed of the music: more often */
    const carpet = en('atmos') && protagonist !== 'atmos' && !supporters.includes('atmos') && !sec.isolated && rng.chance(Math.min(0.97, carpetP * (0.85 + (P.focus.atmos ?? 0.4))));
    if (carpet) allowed.add('atmos');
    // ---- negative space inside the section
    const spaces = this.planSpaces(sec, t, transition, protagonist, rng);
    const plan = { id: sec.id, type: t, start: sec.start, len: sec.len, purpose, density, protagonist, supporters, drums, noise, motif, transition, allowed, timeline, spaces, open: t === 'INTRO' && !prev, rests: {}, foundation, bassVoice, carpet };
    this.plan = plan; this.lastProtagonist = protagonist; this.plans.push(this.summary(plan)); if (this.plans.length > 60) this.plans.shift();
    this.apply(plan, sec, rng);
    const inactive = [...MEL, 'noise', 'atmos'].filter((id) => en(id) && !plan.allowed.has(id) && !timeline.some((x) => x.add === id));
    b.say('plan', `${t}: ${purpose} · lead ${A[protagonist] ? A[protagonist].name : protagonist}${foundation ? ' · floor KICK + BASS' : ''}${supporters.length ? ` · support ${supporters.map((id) => A[id].name).join(', ')}` : ''} · silent ${inactive.map((id) => A[id].name).join(', ') || '—'} ${carpet ? ' · carpet ATMOS (long pad underneath)' : ''}${bassVoice !== 'normal' ? ` · bass voice ${bassVoice.toUpperCase()}` : ''} · noise ${noise} · motif ${motif} · ${transition !== 'none' ? `exit ${transition}` : 'no transition gesture'}${spaces.length ? ` · space: ${spaces.map((s) => s.type).join(', ')}` : ''}`);
    return plan;
  }

  noiseAllowed(t) { const b = this.brain; return b.bar >= this.noiseCooldownUntil && !['INTRO'].includes(t) && b.agents.noise.enabled; }

  // ---------------------------------------------------------------- NEGATIVE SPACE: silence is a planned resource
  //  kind 'notes'      silence in the note sequence (effect tails ring on)
  //  kind 'instrument' one instrument's output is silent
  //  kind 'total'      the complete audio output is silent, effect tails included (the worklet mutes and flushes them)
  planSpaces(sec, t, transition, protagonist, rng) {
    const out = []; const ph = sec.phrase; const at = (k) => sec.start + Math.min(sec.len - 1, k);
    const add = (bar, type, kind, len = 1, extra = {}) => { if (bar > sec.start && bar < sec.start + sec.len) out.push({ bar, len, type, kind, ...extra }); };
    if (['GROOVE', 'DROP', 'RELEASE'].includes(t) && sec.len >= 16) { if (rng.chance(0.35)) add(at(ph * 2 - 1), rng.pick(['halfBeat', 'oneBeat']), 'notes'); if (rng.chance(0.2)) add(at(ph), 'kickRest', 'instrument', 2); }
    if (t === 'DEVELOPMENT') { if (rng.chance(0.35)) add(at(ph), 'harmonicSubtraction', 'instrument', ph); else if (rng.chance(0.3)) add(at(ph), 'rhythmicSubtraction', 'instrument', ph); }
    if (t === 'BREAKDOWN') { const r = rng.next(); if (r < 0.3) add(at(ph), 'tailOnly', 'notes'); else if (r < 0.5) add(at(ph), 'barSilence', 'notes'); else if (r < 0.7) add(at(Math.floor(sec.len / 2)), 'bassOnly', 'instrument', ph); }
    if (t === 'VALLEY') { if (rng.chance(0.3)) add(at(ph), 'totalSilence', 'total'); else if (rng.chance(0.45)) add(at(2), 'isolated', 'instrument', Math.max(2, ph), { keep: protagonist }); }
    if (t === 'TENSION' && rng.chance(0.4)) add(at(ph - 1), rng.pick(['oneBeat', 'kickRest']), rng.pick(['notes', 'instrument']));
    // the transition itself
    const last = sec.start + sec.len - 1;
    if (transition === 'kickdrop') out.push({ bar: last, len: 1, type: 'kickDrop', kind: 'instrument' });
    if (transition === 'tail') out.push({ bar: last, len: 1, type: 'tailOnly', kind: 'notes' });
    if (transition === 'filter') out.push({ bar: last - Math.min(3, sec.len - 1), len: Math.min(4, sec.len), type: 'filterAway', kind: 'instrument' });
    return out;
  }

  // ---------------------------------------------------------------- apply the plan (authority over levels and motifs)
  apply(plan, sec, rng) {
    const b = this.brain; const A = b.agents;
    if (plan.open && plan.noise === 'silent' && !['noiseLed', 'percOnly'].includes(sec.opening) && A.noise.enabled && !this.humanHeld('noise') && b.canModify('noise')) A.noise.level = 0; /* the opening has no noise either when the plan says so */
    if (plan.open) { if (plan.carpet && ['minimal', 'kickBass'].includes(sec.opening) && A.atmos.enabled && !this.humanHeld('atmos') && b.canModify('atmos')) { A.atmos.level = 1; A.atmos.relation = 'swell'; A.atmos.carpet = true; } return; } // the opening keeps its own layering (brain.openingStrategy), plus its carpet
    for (const id of [...MEL, 'noise', 'atmos', ...DRUMS]) {
      if (!A[id].enabled || this.humanHeld(id) || !b.canModify(id)) continue;
      if (!plan.allowed.has(id)) { A[id].level = 0; continue; }
      const want = id === plan.protagonist ? 2 : DRUMS.includes(id) ? (sec.energy > 0.5 ? 2 : 1) : 1;
      A[id].level = Math.max(A[id].level === 0 ? want : A[id].level, want === 2 ? 2 : 1);
      if (id !== plan.protagonist && !DRUMS.includes(id) && A[id].level === 2) A[id].level = 1; // ONE protagonist in front, everybody else supports
      if (!A[id].pattern) A[id].ensurePattern(rng, b.contextForBar(), b);
    }
    if (sec.orch) { sec.orch.fg = [plan.protagonist]; for (const id of Object.keys(sec.orch.levels)) sec.orch.levels[id] = A[id].level; }
    // noise role from the plan (or silence)
    if (A.noise.enabled && !this.humanHeld('noise')) { if (plan.noise === 'silent') { A.noise.level = 0; } else { A.noise.role = { takeover: 'replace', perc: 'perc', texture: 'texture', atmos: 'atmos', counter: 'counter' }[plan.noise] || plan.noise; A.noise.level = plan.noise === 'takeover' ? 2 : 1; } }
    // the bass voice (SLAP / REVERSE / normal) — the articulation is the worklet's, the line follows it when the plan allows a new idea
    if (A.bass.enabled && !this.humanHeld('bass') && b.canModify('bass')) {
      const bv = plan.bassVoice || 'normal'; const was = A.bass.voice || 'normal'; A.bass.voice = bv;
      const st = A.bass.pattern && A.bass.pattern.style;
      if (bv !== 'normal' && plan.motif !== 'return' && st !== bv && (plan.protagonist === 'bass' || rng.chance(0.5))) {
        const p = genBassLine(rng, b.P, bv); A.bass.planHoldUntil = 0;
        const m = b.memory.addMotif({ kind: 'bass', agent: 'bass', pattern: p, bar: b.bar });
        A.bass.setPattern(p, m.id, b, `plan: ${bv} bass`);
      }
      if (bv !== was) b.say('bass', bv === 'slap' ? 'BASS goes SLAP — hard thumb attack, octave pops, short and funky' : bv === 'reverse' ? 'BASS goes REVERSE — each note swells into the next kick and cuts' : 'BASS back to its normal voice');
    }
    // carpet: the pad lies under the section, long and quiet (background, not a voice that competes)
    if (plan.carpet && A.atmos.enabled && !this.humanHeld('atmos') && b.canModify('atmos')) { A.atmos.level = 1; A.atmos.relation = rng.weighted({ drone: 1, swell: 0.6, shimmer: 0.3 }); A.atmos.carpet = true; if (!A.atmos.pattern) A.atmos.ensurePattern(rng, b.contextForBar(), b); }
    else A.atmos.carpet = false;
    // motif behaviour: HOLD means the notes do not change (only a human may change them)
    const holders = [plan.protagonist, ...plan.supporters, ...(plan.foundation ? ['bass'] : [])].filter((id) => MEL.includes(id));
    for (const id of holders) A[id].planHoldUntil = ['hold', 'micro', 'return', 'fragment'].includes(plan.motif) ? sec.start + sec.len : 0;
    if (plan.motif === 'develop' && MEL.includes(plan.protagonist)) b.director.schedule(sec.start + Math.min(sec.phrase, sec.len - 1), { action: 'develop', agent: plan.protagonist, why: 'plan: develop' }, `${A[plan.protagonist].name} develops its idea`);
    if (plan.motif === 'return') b.say('plan', `RETURN: ${A[plan.protagonist].name} comes back with its idea after a section of contrast`);
  }

  // ---------------------------------------------------------------- every bar: timeline, spaces (flags), and authority
  bar() {
    const b = this.brain; const p = this.plan; if (!p || p.open || b.mode === 'manual') return;
    for (const e of p.timeline.filter((x) => x.bar === b.bar)) {
      if (e.add && !p.allowed.has(e.add)) { p.allowed.add(e.add); if (b.canModify(e.add)) { b.agents[e.add].level = Math.max(1, b.agents[e.add].level); if (!b.agents[e.add].pattern) b.agents[e.add].ensurePattern(b.rng, b.contextForBar(), b); } b.say('plan', `${b.agents[e.add].name} enters — ${e.why}`); }
      if (e.remove && p.allowed.has(e.remove) && e.remove !== p.protagonist) { p.allowed.delete(e.remove); if (b.canModify(e.remove)) b.agents[e.remove].level = 0; b.say('plan', `${b.agents[e.remove].name} leaves — ${e.why}`); }
    }
    // authority: whoever was raised outside the plan goes back to silence, and only the protagonist stays in front
    for (const id of MEL) if (id !== p.protagonist && b.agents[id].level === 2 && b.canModify(id) && !this.humanHeld(id)) b.agents[id].level = 1;
    for (const id of [...MEL, 'noise', 'atmos', ...DRUMS]) if (!p.allowed.has(id) && b.agents[id].level > 0 && b.canModify(id) && !this.humanHeld(id)) b.agents[id].level = 0;
  }
  // a frustrated or inspired agent asks to enter: the director decides (only at a phrase boundary, never on a HOLD of the protagonist's idea)
  // the protagonist changes officially (an agent reasserts itself, an obsession needs its carrier in front)
  setProtagonist(id, why) { const b = this.brain; if (b.gov.active()) return; /* GOVERNED: the score is written, nobody pushes to the front */ const p = this.plan; if (!p || p.open || p.protagonist === id || !b.agents[id]) return; const was = p.protagonist; p.protagonist = id; p.allowed.add(id); if (was && b.agents[was] && b.canModify(was) && b.agents[was].level === 2) b.agents[was].level = 1; this.lastProtagonist = id; b.say('plan', `${b.agents[id].name} becomes the protagonist — ${why}${was && b.agents[was] ? ` (${b.agents[was].name} steps back)` : ''}`); }
  hasRoom(id) { const p = this.plan; if (p && this.brain.gov.active()) return p.allowed.has(id); if (!p || p.open || p.allowed.has(id)) return true; return [...p.allowed].filter((x) => !DRUMS.includes(x) && !(p.carpet && x === 'atmos')).length < p.density && !['BREAKDOWN', 'VALLEY'].includes(p.type); }
  requestEntry(id, why) {
    const b = this.brain; const p = this.plan; if (!p || p.open) return true; if (p.allowed.has(id)) return true; if (b.gov.active()) return false;
    const voices = [...p.allowed].filter((x) => !DRUMS.includes(x) && !(p.carpet && x === 'atmos')).length;
    if (voices < p.density && !['BREAKDOWN', 'VALLEY'].includes(p.type)) { p.allowed.add(id); b.say('plan', `${b.agents[id].name} may enter — ${why} (room in the plan)`); return true; }
    return false;
  }
  flags(ctx) {
    const b = this.brain; const p = this.plan; if (!p || b.mode === 'manual') return;
    const f = ctx.flags; f.noiseDuties = p.noise === 'takeover' || (p.transition === 'cut' && ctx.barInSection === p.len - 1); f.noDeco = p.noise !== 'takeover';
    // decorations only where the plan wants a gesture
    if (!(p.transition === 'prepared' && p.type === 'BUILD')) delete f.riser;
    if (f.impact && !f.impactForced && !(ctx.barInSection === 0 && ['DROP', 'RELEASE', 'BURST'].includes(p.type) && b.director.section.entry !== 'abrupt')) delete f.impact;
    if (!(p.transition === 'filter' || p.transition === 'tail')) delete f.downlifter;
    if (!(['silence', 'prepared', 'tail'].includes(p.transition))) delete f.reverse;
    const sp = p.spaces.find((s) => b.bar >= s.bar && b.bar < s.bar + s.len); f.space = sp || null;
    if (sp && b.bar === sp.bar) { this.spaceLog.push({ bar: b.bar, type: sp.type, kind: sp.kind, section: p.type }); if (this.spaceLog.length > 200) this.spaceLog.shift(); b.say('space', `${{ halfBeat: 'Half a beat of silence', oneBeat: 'One beat of silence', kickRest: 'The kick rests', harmonicSubtraction: 'Harmonic subtraction — the chords step out', rhythmicSubtraction: 'Rhythmic subtraction — hats and snare step out', tailOnly: 'Only the tails remain', barSilence: 'A bar of silence (notes)', bassOnly: 'Bass alone', totalSilence: 'Complete silence — tails cut', isolated: 'The idea alone', kickDrop: 'The kick drops out before the return', filterAway: 'Filtered disappearance' }[sp.type]} (${sp.kind})`); }
    if (sp && b.bar === sp.bar) {
      if (sp.type === 'tailOnly') ctx.autoAdd = [{ s: 0, key: 'auto.reverb', to: 0.7, dur: 0 }, { s: 0, key: 'auto.delay', to: 0.55, dur: 0 }];
      if (sp.type === 'totalSilence') ctx.autoAdd = [{ s: 0, key: 'fx.silence', to: 2, dur: 16 }];
      if (sp.type === 'filterAway' && b.bar - (b.userTouched['m.filter'] ?? -999) > 16) ctx.autoAdd = [{ s: 0, key: 'auto.filter', to: -0.85, dur: sp.len * 16 - 2 }];
    }
  }

  // ---------------------------------------------------------------- the gate: the plan's last word on the final notes
  gate(byAgent, ctx) {
    const b = this.brain; const p = this.plan; if (!p || b.mode === 'manual') return;
    const held = (id) => this.humanHeld(id);
    if (!p.open) for (const id of Object.keys(byAgent)) if (id !== 'fx' && !p.allowed.has(id) && !held(id)) byAgent[id] = [];
    if (b.noiseOff() && byAgent.noise && !held('noise')) byAgent.noise = []; /* NOISE OFF: whatever asked for it (an interruption, a role, an opening), the noise instrument stays silent */
    const sp = ctx.flags.space; if (!sp) return;
    const only = (keep) => { for (const id of Object.keys(byAgent)) if (!keep.includes(id) && !held(id)) byAgent[id] = []; };
    const cut = (ids) => { for (const id of ids) if (byAgent[id] && !held(id)) byAgent[id] = []; };
    if (sp.type === 'halfBeat') for (const id of Object.keys(byAgent)) byAgent[id] = (byAgent[id] || []).filter((n) => n.s < 14 || held(id));
    if (sp.type === 'oneBeat') for (const id of Object.keys(byAgent)) byAgent[id] = (byAgent[id] || []).filter((n) => n.s < 12 || held(id));
    if (sp.type === 'kickRest') cut(['kick']);
    if (sp.type === 'kickDrop') byAgent.kick = (byAgent.kick || []).filter((n) => n.s < 8 || held('kick'));
    if (sp.type === 'harmonicSubtraction') cut(['stab', 'atmos', 'lead']);
    if (sp.type === 'rhythmicSubtraction') cut(['hat', 'snare']);
    if (['tailOnly', 'barSilence', 'totalSilence'].includes(sp.type)) only([]);
    const fxKeep = ctx.flags.impactForced ? ['fx'] : []; // a return after silence keeps its impact even inside an instrument space
    if (sp.type === 'bassOnly') {
      /* "bass alone" when the bass has no line in this bar (no foundation in a BREAKDOWN) was dead air:
         the bass then holds the chord root, long and soft, so the space is heard as written */
      const bass = this.brain.agents.bass;
      if (!(byAgent.bass || []).length && bass && bass.enabled && this.brain.canModify('bass')) {
        const r = degreeToMidi(ctx.key, ctx.chord.deg, bass.oct);
        byAgent.bass = [{ s: 0, n: r, v: 0.72, l: 7 }, { s: 8, n: r, v: 0.62, l: 6 }];
        if (this.plan && this.plan.allowed) this.plan.allowed.add('bass'); /* the space itself gives the bass its role */
      }
      only(['bass', ...fxKeep]);
    }
    if (sp.type === 'isolated') only([sp.keep, ...fxKeep]);
  }

  summary(p) { return { id: p.id, type: p.type, start: p.start, len: p.len, purpose: p.purpose, protagonist: p.protagonist, supporters: p.supporters, foundation: !!p.foundation, drums: p.drums, noise: p.noise, motif: p.motif, bassVoice: p.bassVoice || 'normal', carpet: !!p.carpet, transition: p.transition, density: p.density, spaces: p.spaces.map((s) => ({ bar: s.bar, type: s.type, kind: s.kind })) }; }
  state() { const p = this.plan; return p ? { ...this.summary(p), allowed: [...p.allowed], recentSpaces: this.spaceLog.slice(-5) } : null; }
  serialize() { const p = this.plan; return { plan: p ? { ...p, allowed: [...p.allowed] } : null, plans: this.plans, noiseCooldownUntil: this.noiseCooldownUntil, lastProtagonist: this.lastProtagonist, contrastFrom: this.contrastFrom, spaceLog: this.spaceLog }; }
  restore(o) { if (!o) return; Object.assign(this, o); if (o.plan) this.plan = { ...o.plan, allowed: new Set(o.plan.allowed) }; }
}
