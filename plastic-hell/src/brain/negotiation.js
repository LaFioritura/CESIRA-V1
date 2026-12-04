// AGENT AUTONOMY 2.0 — every agent has a musical identity (profile), an inner state (boredom, frustration, a local
// memory of its own motifs) and, at every phrase, may PROPOSE an intention. The director NEGOTIATES: it accepts,
// rejects, delays, lets a conflict happen, combines two intentions, or lets one agent dominate for a while. It does
// not always pick the safest option: an interesting conflict can be worth more than immediate coherence.
// Every accepted intention changes real notes, rhythm, orchestration, relations or automation.
import { clamp } from './rng.js';
import { T, genBassLine, counterRiff } from './patterns.js';

export const INTENTS = ['PRESERVE_CURRENT_MOTIF', 'DEVELOP_MOTIF', 'INTRODUCE_NEW_PATTERN', 'ANSWER_ANOTHER_AGENT', 'CREATE_COUNTER_RHYTHM', 'INCREASE_TENSION', 'REDUCE_DENSITY', 'INTERRUPT_PATTERN', 'CHANGE_REGISTER', 'REINTERPRET_THEME', 'WITHDRAW', 'REASSERT_IDENTITY'];

// AGENT IDENTITY — these numbers drive the proposals below (they are not decoration)
//   density: preferred amount of notes · risk: appetite for bold moves · repetition: tolerance for its own loops
//   mutation: appetite for development · conflict: tendency to fight · lead: how much it wants the foreground
//   answers / fights: whom it prefers to answer / to fight · rhythm & harmony: its rhythmic and harmonic taste
export const PROFILES = {
  riff: { density: 0.55, risk: 0.3, repetition: 0.9, mutation: 0.25, conflict: 0.3, lead: 0.95, answers: ['stab', 'lead'], fights: [], rhythm: 'hooks, held', harmony: 'chord tones' },
  bass: { density: 0.6, risk: 0.45, repetition: 0.75, mutation: 0.35, conflict: 0.55, lead: 0.5, answers: ['kick'], fights: ['riff'], rhythm: 'syncopated, its own groove', harmony: 'roots and approaches' },
  acid: { density: 0.7, risk: 0.75, repetition: 0.8, mutation: 0.6, conflict: 0.7, lead: 0.55, answers: ['riff'], fights: ['bass', 'stab'], rhythm: 'hypnotic 16ths', harmony: 'unstable, chromatic' },
  stab: { density: 0.35, risk: 0.35, repetition: 0.6, mutation: 0.3, conflict: 0.3, lead: 0.35, answers: ['riff'], fights: [], rhythm: 'offbeat punctuation', harmony: 'voicings' },
  lead: { density: 0.3, risk: 0.5, repetition: 0.4, mutation: 0.55, conflict: 0.35, lead: 0.4, answers: ['riff'], fights: ['riff'], rhythm: 'phrases with space', harmony: 'melodic' },
  noise: { density: 0.45, risk: 0.9, repetition: 0.3, mutation: 0.8, conflict: 0.9, lead: 0.3, answers: ['snare'], fights: ['hat', 'snare'], rhythm: 'holes and interruptions', harmony: 'none / feedback' },
  hat: { density: 0.75, risk: 0.25, repetition: 0.7, mutation: 0.3, conflict: 0.2, lead: 0.1, answers: ['kick'], fights: [], rhythm: 'steady 8ths/16ths', harmony: 'none' },
};
const AGENTS = Object.keys(PROFILES);

export class Negotiation {
  constructor(brain) { this.brain = brain; this.history = []; this.delayed = []; this.mind = Object.fromEntries(AGENTS.map((id) => [id, { boredom: 0, frustration: 0, sameMotifBars: 0, lastMotif: null, intention: null, mem: [], dominantUntil: -1 }])); this.stats = { accept: 0, reject: 0, delay: 0, conflict: 0, combine: 0, dominate: 0 }; }

  // ---- every bar: inner state (boredom from repeating itself, frustration from being kept quiet)
  bar(byAgent) {
    const b = this.brain; const sec = b.director.section; const fg = sec && sec.orch ? sec.orch.fg : [];
    for (const id of AGENTS) {
      const a = b.agents[id]; const m = this.mind[id]; const P = PROFILES[id];
      if (a.motifId === m.lastMotif && (byAgent[id] || []).length) m.sameMotifBars++; else if (a.motifId !== m.lastMotif) { m.sameMotifBars = 0; m.lastMotif = a.motifId; }
      m.boredom = clamp(m.sameMotifBars / (16 + P.repetition * 96));
      const wantsFront = P.lead > 0.45 && a.enabled; const quiet = a.level === 0 || (a.level === 1 && !fg.includes(id));
      m.frustration = clamp(m.frustration + (wantsFront && quiet ? 0.012 * P.lead : -0.01));
      if (a.motifId && (byAgent[id] || []).length) { const e = m.mem.find((x) => x.motif === a.motifId); if (e) e.bars++; else { m.mem.push({ motif: a.motifId, bars: 1, score: 0.5 }); if (m.mem.length > 12) m.mem.shift(); } }
    }
  }
  // local memory: at the end of a section each agent remembers how well its motif did
  sectionEnded(success) { const b = this.brain; for (const id of AGENTS) { const e = this.mind[id].mem.find((x) => x.motif === b.agents[id].motifId); if (e && success !== undefined) e.score = clamp(e.score * 0.7 + success * 0.3); } }

  // ---- every phrase: proposals → negotiation → consequences
  phrase(sec, ctx) {
    const b = this.brain; if (b.mode === 'manual' || b.freezeAll) return;
    const rng = b.rng; const A = b.agents; const SP = b.space(); const layers = ['bass', 'acid', 'riff', 'stab', 'lead', 'atmos', 'noise'].filter((id) => A[id].level > 0).length; const budget = SP.budgetFor(sec.energy);
    const tense = ['TENSION', 'BUILD', 'BURST', 'DEVELOPMENT'].includes(sec.type); const release = ['DROP', 'RELEASE'].includes(sec.type);
    const obs = b.obsession.obsessed(); const fg = sec.orch ? sec.orch.fg : [];
    const proposals = this.delayed.filter((p) => p.until >= b.bar).map((p) => ({ ...p, delayed: true })); this.delayed = [];
    for (const id of AGENTS) {
      const a = A[id]; if (!a.enabled || a.frozen || !b.canModify(id) || proposals.some((p) => p.agent === id)) continue;
      if (b.composer && !b.composer.allows(id) && this.mind[id].frustration < 0.6) continue; // silent voices stay silent unless they insist
      const P = PROFILES[id]; const m = this.mind[id]; const playing = a.level > 0;
      const target = (P.answers.find((x) => A[x] && A[x].playing) || fg.find((x) => x !== id && A[x].playing));
      const plan = b.composer && b.composer.plan && !b.composer.plan.open ? b.composer.plan : null;
      const foe = P.fights.find((x) => A[x] && A[x].playing) || (id === 'bass' && plan && plan.protagonist !== 'bass' && A[plan.protagonist] && A[plan.protagonist].playing ? plan.protagonist : undefined);
      const held = (id === 'riff' && b.riffHold && b.riffHold.until > b.bar) || (a.keepUntil || 0) > b.bar;
      const w = {
        PRESERVE_CURRENT_MOTIF: playing && !held ? P.repetition * (1 - m.boredom) * 0.6 * ((b.memory.getMotif(a.motifId) || {}).fitness ?? 0.5) * 1.6 : 0,
        DEVELOP_MOTIF: playing && a.pattern && !held ? m.boredom * P.mutation * 1.4 : 0,
        INTRODUCE_NEW_PATTERN: playing && !held ? m.boredom * m.boredom * P.risk * 1.6 : 0,
        ANSWER_ANOTHER_AGENT: playing && target && id !== 'hat' ? (1 - P.lead) * 0.6 + (fg.includes(target) ? 0.15 : 0) : 0,
        CREATE_COUNTER_RHYTHM: playing && foe ? P.conflict * (tense ? 0.75 : 0.35) * (plan && ['develop', 'micro'].includes(plan.motif) ? 1.6 : 1) : 0,
        INCREASE_TENSION: playing && ['acid', 'noise', 'lead', 'bass'].includes(id) ? P.risk * (tense ? 0.7 : 0.2) * (1 - ctx.tension * 0.6) * (P.harmony.startsWith('unstable') ? 1.5 : 1) : 0,
        REDUCE_DENSITY: playing && layers > budget ? (1 - P.density) * 0.8 : 0,
        INTERRUPT_PATTERN: id === 'noise' && a.enabled ? P.conflict * P.risk * (sec.len - ctx.barInSection <= sec.phrase ? 0.55 : 0.2) : 0,
        CHANGE_REGISTER: playing && ['riff', 'acid', 'lead', 'bass', 'stab'].includes(id) ? m.boredom * 0.6 * P.risk : 0,
        REINTERPRET_THEME: obs && obs.agent !== id && !(obs.agents || []).includes(id) && ['riff', 'acid', 'lead', 'bass', 'stab'].includes(id) ? 0.55 : 0,
        WITHDRAW: playing && layers > budget && !fg.includes(id) ? (1 - P.lead) * 0.5 : 0,
        REASSERT_IDENTITY: (!playing || !fg.includes(id)) && m.frustration > 0.5 ? m.frustration * P.lead : 0,
      };
      // the strongest desires are the most likely, but a weaker one can surface (weighted by desire²)
      const cands = Object.entries(w).filter(([, x]) => x >= 0.3); if (!cands.length) continue;
      const intent = rng.weighted(cands.map(([k, x]) => [k, x * x])); const score = w[intent];
      proposals.push({ agent: id, intent, score: +score.toFixed(2), target: intent === 'CREATE_COUNTER_RHYTHM' ? foe : intent === 'ANSWER_ANOTHER_AGENT' ? target : intent === 'REINTERPRET_THEME' ? obs.agent : null });
    }
    if (!proposals.length) return;
    // ---- the director evaluates every proposal against the musical context
    const recent = this.history.filter((h) => b.bar - h.bar < 16 && h.decision === 'ACCEPTED');
    const boldness = clamp(0.2 + b.chaos() * 0.4 + (b.anti ? b.anti.monotony * 0.4 : 0));
    for (const p of proposals) {
      let v = p.score; const why = [];
      if (release && ['INCREASE_TENSION', 'INTERRUPT_PATTERN', 'CREATE_COUNTER_RHYTHM'].includes(p.intent)) { v -= 0.3; why.push('a release wants coherence'); }
      if (tense && ['INCREASE_TENSION', 'CREATE_COUNTER_RHYTHM', 'INTERRUPT_PATTERN'].includes(p.intent)) { v += 0.15; why.push('tension is wanted'); }
      if (layers >= budget && ['INTRODUCE_NEW_PATTERN', 'REASSERT_IDENTITY'].includes(p.intent) && !fg.includes(p.agent)) { v -= 0.25; why.push('no room'); }
      if (layers > budget && ['REDUCE_DENSITY', 'WITHDRAW'].includes(p.intent)) { v += 0.2; why.push('the arrangement is crowded'); }
      if (b.forcedChord && b.forcedChord.until > b.bar && p.intent === 'INCREASE_TENSION') { v -= 0.2; why.push('the harmony is already unstable'); }
      if (recent.some((h) => h.agent === p.agent && h.intent === p.intent)) { v -= 0.3; why.push('it just did that'); }
      if (p.intent === 'INTERRUPT_PATTERN' && this.history.some((h) => h.intent === 'INTERRUPT_PATTERN' && h.decision.startsWith('ACCEPTED') && b.bar - h.bar < 96)) { v -= 0.35; why.push('an interruption loses its force if repeated'); }
      if (p.intent === 'PRESERVE_CURRENT_MOTIF' && b.obsession.theme(b.agents[p.agent].motifId)) { v += 0.15; why.push('its motif is a theme'); }
      if (p.intent === 'REINTERPRET_THEME') { v += 0.1; why.push('the obsession invites it'); }
      if (p.delayed) { v += 0.15; why.push('it waited'); }
      if (b.composer && !b.composer.allows(p.agent)) { if (p.intent === 'REASSERT_IDENTITY' && b.composer.hasRoom(p.agent)) { why.push('the plan has room'); p.needsEntry = true; } else { v = 0; why.push('not in the plan'); } }
      if (['DEVELOP_MOTIF', 'INTRODUCE_NEW_PATTERN', 'CHANGE_REGISTER', 'REDUCE_DENSITY'].includes(p.intent) && (A[p.agent].planHoldUntil || 0) > b.bar) { v -= 0.5; why.push('the plan holds this idea'); }
      // not always the safest option: a bold, conflictual idea sometimes wins on purpose
      if (v < 0.55 && ['CREATE_COUNTER_RHYTHM', 'INCREASE_TENSION', 'INTERRUPT_PATTERN'].includes(p.intent) && rng.chance(boldness * 0.6)) { v = 0.6; why.push('the director takes the risk'); p.bold = true; }
      p.value = +v.toFixed(2); p.why = why;
    }
    proposals.sort((x, y) => y.value - x.value);
    let accepted = 0;
    for (const p of proposals) {
      let decision;
      if (p.value >= 0.55 && accepted < 2) decision = 'ACCEPTED';
      else if (p.value >= 0.4 && !p.delayed) { decision = 'DELAYED'; this.delayed.push({ ...p, until: b.bar + sec.phrase * 2 }); }
      else decision = 'REJECTED';
      if (decision === 'ACCEPTED') {
        // two accepted intentions that clash: allow the conflict (tension) or combine them (coherence)
        const clash = this.history.slice(-6).find((h) => h.decision === 'ACCEPTED' && h.bar === b.bar && ((h.target === p.agent && ['CREATE_COUNTER_RHYTHM', 'INCREASE_TENSION'].includes(h.intent)) || (p.target === h.agent && ['CREATE_COUNTER_RHYTHM'].includes(p.intent))));
        if (clash) { if (tense || p.bold) { decision = 'ACCEPTED · CONFLICT ALLOWED'; this.stats.conflict++; } else { decision = 'COMBINED'; this.stats.combine++; p.combinedWith = clash.agent; } }
        // an answer to an agent that has just decided to keep or develop its motif: the two intentions are combined into one gesture
        const partner = !clash && p.intent === 'ANSWER_ANOTHER_AGENT' && this.history.slice(-6).find((h) => h.bar === b.bar && h.agent === p.target && ['PRESERVE_CURRENT_MOTIF', 'DEVELOP_MOTIF', 'REASSERT_IDENTITY'].includes(h.intent) && (h.decision.startsWith('ACCEPTED') || h.decision === 'COMBINED'));
        if (partner) { decision = 'COMBINED'; this.stats.combine++; p.combinedWith = partner.agent; p.why.push(`${A[partner.agent].name} ${partner.intent.toLowerCase().replace(/_/g, ' ')} + ${A[p.agent].name} answers`); }
        if (p.intent === 'REASSERT_IDENTITY' && this.mind[p.agent].frustration > 0.7) { decision = 'ACCEPTED · TEMPORARY DOMINANCE'; this.stats.dominate++; }
        accepted++;
      }
      this.stats[decision.startsWith('ACCEPTED') ? 'accept' : decision === 'DELAYED' ? 'delay' : decision === 'COMBINED' ? 'accept' : 'reject']++;
      const effect = decision.startsWith('ACCEPTED') || decision === 'COMBINED' ? this.execute(p, decision, sec, ctx) : '';
      if (effect && b.anti) { const k = { CREATE_COUNTER_RHYTHM: 'counter', INCREASE_TENSION: 'tension', INTERRUPT_PATTERN: 'interrupt' }[p.intent]; if (k) b.anti.seed(k, p.agent); }
      const h = { bar: b.bar, agent: p.agent, intent: p.intent, target: p.target, score: p.score, value: p.value, decision, why: p.why, effect };
      this.history.push(h); if (this.history.length > 300) this.history.shift();
      this.mind[p.agent].intention = p.intent;
      this.mind[p.agent].frustration = clamp(this.mind[p.agent].frustration + (decision === 'REJECTED' ? 0.15 : decision === 'DELAYED' ? 0.05 : -0.35));
      if (decision !== 'REJECTED' || p.why.length) b.say('negotiation', `${A[p.agent].name} proposes ${p.intent}${p.target ? ` (${A[p.target].name})` : ''} ${p.score} → ${decision}${p.why.length ? ` — ${p.why.join(', ')}` : ''}${effect ? ` · ${effect}` : ''}`);
    }
  }

  // ---- consequences in the music
  execute(p, decision, sec, ctx) {
    const b = this.brain; const A = b.agents; const a = A[p.agent]; const rng = b.rng; const id = p.agent;
    const newMotif = (pat, how) => { const m = b.memory.addMotif({ kind: a.motifKind(), agent: id, pattern: pat, bar: b.bar, parent: a.motifId, transform: `intention: ${how}`, fitness: (b.memory.getMotif(a.motifId) || {}).fitness ?? 0.5 }); return a.setPattern(pat, m.id, b, how) ? m.id : null; };
    switch (p.intent) {
      case 'PRESERVE_CURRENT_MOTIF': { const bars = sec.phrase * 2; if (id === 'riff') b.riffHold = { motif: a.motifId, until: b.bar + bars }; else a.keepUntil = b.bar + bars; return `${a.motifId} is kept for ${bars} bars`; }
      case 'DEVELOP_MOTIF': { const before = a.motifId; b.execute({ action: 'develop', agent: id, why: 'intention' }); return a.motifId !== before ? `${before} → ${a.motifId}` : 'nothing to develop'; }
      case 'INTRODUCE_NEW_PATTERN': { const pat = a.generate(rng, b.contextForBar(), a.style); const mid = pat ? newMotif(pat, 'a new pattern of its own') : null; return mid ? `new motif ${mid}` : 'no new pattern'; }
      case 'ANSWER_ANOTHER_AGENT': { b.rel[id] = { mode: 'ANSWER', target: p.target, negotiated: true, until: b.bar + sec.phrase * 2 }; if (id === 'stab') a.mode = 'respond'; return `answers ${A[p.target].name} in its gaps`; }
      case 'CREATE_COUNTER_RHYTHM': {
        if (id === 'bass') { const avoid = new Array(16).fill(false); for (const s of (b.lastCtx && b.lastCtx.bus[p.target] && b.lastCtx.bus[p.target].onsets) || []) avoid[s] = true; const mid = newMotif(genBassLine(rng, b.P, 'syncop', avoid), 'a counter-rhythm'); b.rel.bass = { mode: 'COMPETE', target: p.target, negotiated: true, until: b.bar + sec.phrase * 2 }; return mid ? `counter-rhythm ${mid} against ${A[p.target].name}` : 'counter-rhythm via COMPETE'; }
        if (['riff', 'lead', 'stab', 'acid'].includes(id) && a.pattern && A[p.target] && A[p.target].pattern && A[p.target].pattern.lanes.n) { const mid = newMotif(counterRiff(A[p.target].pattern, rng), 'a counter-line'); if (mid) return `counter-line ${mid} in ${A[p.target].name}'s gaps`; }
        b.rel[id] = { mode: id === 'noise' ? 'COMPETE' : 'DISPLACE', target: p.target, k: 3, negotiated: true, until: b.bar + sec.phrase * 2 }; return `${id === 'noise' ? 'competes with' : 'displaces against'} ${A[p.target].name}`;
      }
      case 'INCREASE_TENSION': {
        if (id === 'acid') { b.rel.acid = { mode: 'CONTRADICT', target: 'bass', chromatic: true, negotiated: true, until: b.bar + sec.phrase * 2 }; a.tensionUntil = b.bar + sec.phrase * 2; return `chromatic passing tones and tritones for ${sec.phrase * 2} bars`; }
        if (id === 'bass') { a.env = 'free'; b.pendingAuto.push({ s: 0, key: 'm.bassDuck', to: 0.4, dur: 4 }); return 'the bass breaks free of the kick'; }
        if (id === 'noise') { a.role = 'feedback'; a.level = Math.max(a.level, 1); return 'noise feedback swells'; }
        b.setTimbre(id, 'drive', clamp((a.timbre.drive ?? 0.5) + 0.25)); return 'more drive';
      }
      case 'REDUCE_DENSITY': { if (!a.pattern) return ''; const mid = newMotif(T.thin(a.pattern, rng, 0.6), 'fewer notes'); return mid ? `thinned → ${mid}` : 'held (cannot thin)'; }
      case 'INTERRUPT_PATTERN': { b.interruptNext = id; a.level = Math.max(a.level, 1); return b.noiseOff() ? 'the next bar is cut at step 12 (a clean stop: noise is off)' : 'the next bar is cut at step 12 by a noise chop'; }
      case 'CHANGE_REGISTER': { if (id === 'riff') { a.octShift = a.octShift ? 0 : rng.pick([12, -12]); return `riff ${a.octShift ? (a.octShift > 0 ? 'an octave up' : 'an octave down') : 'back to its register'}`; } if (!a.pattern) return ''; const mid = newMotif(T.octave(a.pattern, rng.chance(0.5) ? 1 : -1), 'another register'); return mid ? `octave → ${mid}` : 'held'; }
      case 'REINTERPRET_THEME': { const t = b.obsession.obsessed(); if (!t) return ''; b.themeReturn({ theme: t, how: 'handover' }); return `takes up ${t.name}`; }
      case 'WITHDRAW': { const lvl = a.level; a.level = 0; b.director.schedule(b.bar + sec.phrase, { action: 'restore', agent: id, level: Math.max(1, lvl) }, `${a.name} comes back`); return `silent for ${sec.phrase} bars`; }
      case 'REASSERT_IDENTITY': {
        if (p.needsEntry && b.composer && !b.composer.requestEntry(id, 'it asked to reassert itself')) return 'no room after all';
        const best = this.mind[id].mem.slice().sort((x, y) => y.score + y.bars * 0.002 - (x.score + x.bars * 0.002))[0]; const m = best && b.memory.getMotif(best.motif);
        if (m && m.id !== a.motifId) a.setPattern(m.pattern, m.id, b, 'reasserting its identity');
        a.level = 2; if (sec.orch) sec.orch.fg = [id, ...(sec.orch.fg || []).filter((x) => x !== id)].slice(0, 2); if (b.composer && ['riff', 'bass', 'acid', 'stab', 'lead'].includes(id)) b.composer.setProtagonist(id, 'it reasserted its identity');
        if (decision.includes('DOMINANCE')) { this.mind[id].dominantUntil = b.bar + sec.phrase; for (const o of ['riff', 'acid', 'stab', 'lead']) if (o !== id && A[o].level === 2 && b.canModify(o)) A[o].level = 1; }
        return `${a.name} takes the front${m ? ` with its favourite motif ${m.id}` : ''}${decision.includes('DOMINANCE') ? ' and dominates for a phrase' : ''}`;
      }
      default: return '';
    }
  }

  state() { return { stats: this.stats, recent: this.history.slice(-6), minds: Object.fromEntries(AGENTS.map((id) => [id, { intention: this.mind[id].intention, boredom: +this.mind[id].boredom.toFixed(2), frustration: +this.mind[id].frustration.toFixed(2) }])) }; }
  serialize() { return { history: this.history.slice(-120), delayed: this.delayed, mind: this.mind, stats: this.stats }; }
  restore(o) { if (!o) return; this.history = o.history || []; this.delayed = o.delayed || []; this.stats = o.stats || this.stats; for (const id of AGENTS) if (o.mind && o.mind[id]) this.mind[id] = { ...this.mind[id], ...o.mind[id] }; }
}
