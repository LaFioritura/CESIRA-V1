// AGENT CONFLICT ENGINE — the agents are not obedient instruments. Each has its own priority (the riff wants to be
// heard, the bass wants its own rhythmic identity, the acid wants harmonic freedom, the stabs want independence, the
// noise wants to break things). Conflicts unfold over several bars; the conductor detects them, decides whether to
// PRESERVE, RESOLVE or AMPLIFY them, lets coordination slip for a moment, restores it, and keeps the interesting
// conflicts as compositional material.
import { clamp } from './rng.js';
import { genBassLine } from './patterns.js';

const STORIES = {
  riffVsBass: 'the bass supports the riff, then grows a competing rhythm of its own',
  noiseVsArrangement: 'the noise interrupts a conventional transition and forces the arrangement elsewhere',
  acidVsHarmony: 'the acid pulls against the key while the band holds the tonality',
  stabsVsRiff: 'the stabs answer the riff, drift away, and become a new motif',
  lostSync: 'coordination slips for a moment — every voice displaced — then snaps back',
};

export class ConflictEngine {
  constructor(brain) { this.brain = brain; this.active = null; this.history = []; this.dominance = {}; this.collisions = 0; this.lastStory = {}; this.fgRun = { id: null, bars: 0 }; }

  // ---- a new section may open a conflict story (tension sections invite them; releases close them)
  section(sec, rng) {
    const b = this.brain; if (b.mode === 'manual' || b.freezeAll) return;
    const t = sec.type; const A = b.agents;
    if (this.active) { this.decide(sec, rng); return; }
    const since = (k) => b.bar - (this.lastStory[k] ?? -999);
    const w = {
      riffVsBass: A.riff.playing && A.bass.playing && ['GROOVE', 'DEVELOPMENT', 'TENSION', 'DROP'].includes(t) && since('riffVsBass') > 96 ? 1 : 0,
      acidVsHarmony: A.acid.enabled && ['TENSION', 'BUILD', 'DEVELOPMENT', 'BURST'].includes(t) && since('acidVsHarmony') > 96 ? 0.9 : 0,
      stabsVsRiff: A.stab.enabled && A.riff.playing && ['GROOVE', 'DEVELOPMENT', 'RELEASE', 'VALLEY'].includes(t) && since('stabsVsRiff') > 96 ? 0.8 : 0,
      noiseVsArrangement: A.noise.enabled && sec.len >= 8 && ['GROOVE', 'DEVELOPMENT', 'BUILD'].includes(t) && since('noiseVsArrangement') > 80 ? 0.7 : 0,
      lostSync: ['TENSION', 'BURST', 'DEVELOPMENT'].includes(t) && since('lostSync') > 64 ? 0.4 + b.chaos() : 0,
    };
    const cands = Object.entries(w).filter(([, x]) => x > 0); if (!cands.length || !rng.chance(0.2 + b.chaos() * 0.2)) return; // agents now propose most conflicts themselves (negotiation.js)
    const kind = rng.weighted(cands); this.start(kind, sec, rng);
  }

  start(kind, sec, rng) {
    const b = this.brain; const A = b.agents;
    const c = { kind, start: b.bar, phase: 0, nextAt: b.bar + 4, sec: sec.id, decided: null, events: [] };
    if (kind === 'riffVsBass') { if (!b.canModify('bass')) return; b.rel.bass = { mode: 'FOLLOW', target: 'riff', conflict: true }; c.nextAt = b.bar + 8; }
    if (kind === 'acidVsHarmony') { if (!b.canModify('acid')) return; A.acid.level = Math.max(A.acid.level, 2); if (!A.acid.pattern) A.acid.ensurePattern(rng, b.contextForBar(), b); b.rel.acid = { mode: 'CONTRADICT', target: 'bass', chromatic: true, conflict: true }; c.nextAt = b.bar + 8; }
    if (kind === 'stabsVsRiff') { if (!b.canModify('stab')) return; A.stab.level = Math.max(A.stab.level, 1); if (!A.stab.pattern) A.stab.ensurePattern(rng, b.contextForBar(), b); b.rel.stab = { mode: 'ANSWER', target: 'riff', conflict: true }; c.nextAt = b.bar + 8; }
    if (kind === 'noiseVsArrangement') { if (!b.canModify('noise')) return; A.noise.level = Math.max(A.noise.level, 1); c.nextAt = sec.start + sec.len - 1; }
    if (kind === 'lostSync') { let k = 1; for (const id of ['riff', 'stab', 'acid', 'lead', 'bass']) if (A[id].playing && b.canModify(id)) b.rel[id] = { mode: 'DISPLACE', target: 'kick', k: k++, conflict: true }; c.nextAt = b.bar + 2; }
    this.active = c; this.lastStory[kind] = b.bar;
    this.say(`${kind.replace(/([A-Z])/g, ' $1').toUpperCase()} begins — ${STORIES[kind]}`);
  }

  // ---- every bar: measure, advance the story, watch for dominance
  bar(byAgent, ctx) {
    const b = this.brain; const A = b.agents; const rng = b.rng; if (b.mode === 'manual' || b.freezeAll) return;
    // collisions between foreground melodic voices on the same step (spectral/rhythmic conflict)
    const mel = ['riff', 'stab', 'acid', 'lead', 'bass'].filter((id) => (byAgent[id] || []).length);
    const steps = {}; for (const id of mel) for (const n of byAgent[id]) { const s = Math.floor(n.s); (steps[s] = steps[s] || new Set()).add(id); }
    this.collisions = Object.values(steps).filter((x) => x.size >= 3).length;
    // dominance: who has carried the foreground for too long?
    const sec = b.director.section; const fg = sec.orch && sec.orch.fg[0];
    if (fg === this.fgRun.id) this.fgRun.bars++; else this.fgRun = { id: fg, bars: 1 };
    const total = mel.reduce((s, id) => s + byAgent[id].length, 0);
    for (const id of mel) this.dominance[id] = (this.dominance[id] || 0) * 0.94 + (total ? byAgent[id].length / total : 0) * 0.06;
    const dom = Object.entries(this.dominance).sort((x, y) => y[1] - x[1])[0];
    if (dom && dom[1] > 0.5 && this.fgRun.bars > 40 && b.canModify(dom[0]) && ctx.barInPhrase === 0 && dom[0] !== 'bass' && !(b.negotiation && b.negotiation.mind[dom[0]] && b.negotiation.mind[dom[0]].dominantUntil > b.bar)) {
      const bars = this.fgRun.bars; A[dom[0]].level = 1; b.execute({ action: 'rotateFocus', why: 'dominance' }); this.dominance[dom[0]] = 0.3; this.fgRun.bars = 0;
      this.say(`${A[dom[0]].name} is dominating the arrangement (${Math.round(dom[1] * 100)}% of the melodic notes, in front for ${bars} bars) — it is pushed back`);
    }
    const c = this.active; if (!c || b.bar < c.nextAt) return;
    c.phase++;
    if (c.kind === 'riffVsBass') {
      if (c.phase === 1 && b.canModify('bass')) { // the bass grows its own rhythm against the riff
        const avoid = new Array(16).fill(false); for (const s of (ctx.bus.riff && ctx.bus.riff.onsets) || []) avoid[s] = true; const p = genBassLine(rng, b.P, rng.weighted(b.P.bassStyles), avoid);
        const m = b.memory.addMotif({ kind: 'bass', agent: 'bass', pattern: p, bar: b.bar, origin: 'conflict', transform: 'competing bass rhythm' });
        A.bass.setPattern(p, m.id, b, 'competing rhythm'); A.bass.level = 2; b.rel.bass = { mode: 'COMPETE', target: 'riff', conflict: true };
        c.events.push('bass competes'); c.material = m.id; this.say(`BASS stops supporting the RIFF and develops a competing rhythm (${m.id})`); c.nextAt = b.bar + 8;
      } else this.decide(sec, rng, true);
    } else if (c.kind === 'acidVsHarmony') {
      if (c.phase === 1) { // does the harmony give in?
        const clash = ['DROP', 'RELEASE'].includes(sec.type) ? 'resolve' : rng.weighted({ amplify: 1, preserve: 0.8 });
        if (clash === 'amplify') { const cur = b.chordAt(0).deg; b.forcedChord = { deg: (cur + 1) % 7, seventh: true, from: b.bar, until: b.bar + 4 }; c.events.push('harmony yields'); this.say('The band gives in: the HARMONY moves toward the ACID\'s note for four bars'); c.nextAt = b.bar + 4; }
        else { c.events.push('harmony holds'); this.say('The band holds the key — the ACID keeps pulling, the conflict stays open'); c.nextAt = b.bar + 8; }
      } else this.decide(sec, rng, true);
    } else if (c.kind === 'stabsVsRiff') {
      if (c.phase === 1 && b.canModify('stab')) { b.rel.stab = { mode: 'DISPLACE', target: 'riff', k: 3, conflict: true }; c.events.push('stabs drift'); this.say('STABS drift away from the RIFF (displaced by three steps)'); c.nextAt = b.bar + 8; }
      else if (c.phase === 2 && b.canModify('stab')) { // independence: the drifted stab becomes its own motif
        const p = A.stab.generate(rng, b.contextForBar(), 'push') || A.stab.pattern; const m = b.memory.addMotif({ kind: 'stab', agent: 'stab', pattern: p, bar: b.bar, origin: 'conflict', transform: 'stabs became independent' });
        A.stab.setPattern(p, m.id, b, 'independent motif'); A.stab.level = 2; b.rel.stab = { mode: 'REINFORCE', target: 'snare' }; b.obsession.promote(m.id, 'stab', 1.1); c.material = m.id;
        c.events.push('new motif'); this.say(`CHORDS are independent now — their own motif ${m.id} is born from the conflict`); c.nextAt = b.bar + 4;
      } else this.decide(sec, rng, true);
    } else if (c.kind === 'noiseVsArrangement') { // last bar of the section: the noise breaks the transition and redirects the next section
      const next = b.director.queue[0];
      if (next && b.form !== 'song') { // in SONG form the song's parts are not redirected
        const alt = { DROP: 'TENSION', BUILD: 'BREAKDOWN', GROOVE: 'DEVELOPMENT', DEVELOPMENT: 'BURST', BREAKDOWN: 'TENSION', TENSION: 'VALLEY', RELEASE: 'BREAKDOWN', VALLEY: 'BURST' }[next.type] || 'TENSION';
        const was = next.type; next.type = alt; next.why = `NOISE broke the ${was.toLowerCase()} transition`; next.noiseRole = 'replace';
        ctx.flags.gap = 8; c.events.push(`${was} → ${alt}`); this.say(`NOISE interrupts the transition: the planned ${was} becomes ${alt}, and the noise keeps the drums`);
      }
      this.end('consequence: the arrangement changed course');
    } else if (c.kind === 'lostSync') { // restore coherence with an impact
      for (const [id, r] of Object.entries(b.rel)) if (r.mode === 'DISPLACE' && r.conflict) b.rel[id] = { mode: id === 'bass' ? 'AVOID' : 'REINFORCE', target: id === 'bass' ? 'kick' : 'snare' };
      b.forceImpact = true; this.end('coherence restored with an impact');
    }
  }

  // ---- the conductor's decision: preserve, resolve or amplify
  decide(sec, rng, timeUp = false) {
    const b = this.brain; const c = this.active; if (!c) return; const A = b.agents;
    const release = ['DROP', 'RELEASE'].includes(sec.type); const tense = ['TENSION', 'BUILD', 'BURST'].includes(sec.type);
    const interesting = b.bar - c.start >= 8 && c.events.length >= 1;
    const d = release ? (interesting && rng.chance(0.3) ? 'preserve' : 'resolve') : tense ? rng.weighted({ amplify: 1, preserve: 0.8 }) : rng.weighted({ preserve: 0.9, resolve: timeUp ? 1 : 0.4 });
    const ids = c.kind === 'riffVsBass' ? ['bass'] : c.kind === 'acidVsHarmony' ? ['acid'] : c.kind === 'stabsVsRiff' ? ['stab'] : [];
    if (d === 'resolve') { for (const id of ids) if (b.canModify(id)) b.rel[id] = { mode: id === 'bass' ? 'AVOID' : id === 'acid' ? 'FOLLOW' : 'REINFORCE', target: id === 'bass' ? 'kick' : id === 'acid' ? 'bass' : 'riff' }; this.end(`RESOLVED for the ${sec.type.toLowerCase()}`); }
    else if (d === 'amplify') { for (const id of ids) if (b.canModify(id)) { A[id].level = 2; b.setTimbre(id, 'drive', clamp((A[id].timbre.drive ?? 0.5) + 0.2)); } c.events.push('amplified'); this.say(`Conflict AMPLIFIED: ${ids.map((id) => A[id].name).join(', ') || 'everyone'} pushed harder`); if (timeUp) this.end('amplified, then released'); else c.nextAt = b.bar + 8; }
    else { if (c.material) { const m = b.memory.getMotif(c.material); if (m) { m.protected = true; b.memory.reward(m.id, 0.1); } } this.end(`PRESERVED — ${c.material ? `${c.material} kept as material` : 'left open'}`); }
  }

  end(how) {
    const b = this.brain; const c = this.active; if (!c) return;
    c.end = b.bar; c.outcome = how; this.history.push(c); if (this.history.length > 40) this.history.shift(); this.active = null;
    this.say(`${c.kind.replace(/([A-Z])/g, ' $1').toUpperCase()} ends (${c.end - c.start} bars): ${how}`);
  }
  say(msg) { this.brain.say('conflict', msg); }
  state() { return { active: this.active ? { kind: this.active.kind, phase: this.active.phase, since: this.active.start, events: this.active.events } : null, recent: this.history.slice(-5).map((c) => ({ kind: c.kind, bars: c.end - c.start, outcome: c.outcome, events: c.events })), collisions: this.collisions, dominance: Object.fromEntries(Object.entries(this.dominance).map(([k, v]) => [k, +v.toFixed(2)])) }; }
  serialize() { return { active: this.active, history: this.history, dominance: this.dominance, lastStory: this.lastStory, fgRun: this.fgRun }; }
  restore(o) { if (o) Object.assign(this, o); }
}
