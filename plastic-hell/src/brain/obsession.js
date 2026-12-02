// MOTIF OBSESSION 2.0 — the machine notices when an idea is good, refuses to let it go, reorganises the music around it,
// lets it fade, keeps it asleep, and later recognises it in a different form.
//
// v4 change (see validation/v4-audit-and-plan.md §1.1): importance no longer grows with play count (+ while playing,
// − always) while returns required ABSENCE — the two contradicted each other and no theme could become obsessed live.
// Importance now measures RECOGNITION: sections it lives in, agents that adopt it, meaningful transformations,
// re-entries after absence, identity strength, human adoption, influence on other agents. A theme can be important
// while being rare.
import { clamp } from './rng.js';
import { similarity, onsets } from './patterns.js';
import { OBSESSION } from '../tuning.js';

const MELODIC = ['riff', 'bass', 'acid', 'lead', 'stab'];
const WINDOW = 192; // bars (~6 min): importance measures recognition NOW, not seniority
const COOLDOWN = 128; // bars between two obsessions: an obsession is an event, not a habit

export class Obsession {
  constructor(brain) { this.brain = brain; this.themes = []; this.heard = {}; this.lastObsessionEnd = -999; }

  theme(motifId) { return this.themes.find((t) => t.motifId === motifId || t.variations.includes(motifId) || (t.fam && t.fam.includes(motifId))); }

  // a motif belongs to a theme's FAMILY when it is the theme, one of its recorded variations, or descends from them
  familyOf(motifId) {
    const direct = this.theme(motifId); if (direct) return direct;
    const mem = this.brain.memory; let m = mem.getMotif(motifId);
    const human = (x) => x && (x.origin === 'user' || x.origin === 'learned');
    if (human(m)) return null; // a human motif is a root of its own: it is never absorbed into a machine theme
    for (let i = 0; i < 8 && m && m.parent; i++) {
      const t = this.themes.find((x) => x.motifId === m.parent || x.variations.includes(m.parent) || (x.fam && x.fam.includes(m.parent)));
      if (t) { (t.fam = t.fam || []).push(motifId); if (t.fam.length > 60) t.fam.shift(); return t; }
      m = mem.getMotif(m.parent); if (human(m)) return null;
    }
    return null;
  }

  // called every bar with what actually played
  observe(byAgent) {
    const b = this.brain; const sec = b.director.section; const fg = sec && sec.orch ? sec.orch.fg : [];
    const heardNow = new Set();
    for (const id of MELODIC) {
      const a = b.agents[id]; if (!a.playing || !a.motifId || !(byAgent[id] || []).length) continue;
      const k = a.motifId; const h = (this.heard[k] = this.heard[k] || { bars: 0, fgBars: 0, drops: 0, agent: id });
      h.bars++; if (fg.includes(id)) h.fgBars++; if (sec && (sec.type === 'DROP' || sec.type === 'RELEASE')) h.drops++;
      const th = this.familyOf(k);
      if (th) {
        if (heardNow.has(th)) { if (!th.agents.includes(id)) th.agents.push(id); continue; }
        heardNow.add(th);
        // RECOGNITION: a new section, a new agent, a re-entry after absence
        if (sec && !th.sections.includes(sec.id)) { th.sections.push(sec.id); if (th.sections.length > 40) th.sections.shift(); (th.ev = th.ev || []).push({ bar: b.bar, k: 's' }); }
        if (!(th.ev || []).some((e) => e.k === 'a' && e.agent === id && b.bar - e.bar < WINDOW)) (th.ev = th.ev || []).push({ bar: b.bar, k: 'a', agent: id });
        if (!th.agents.includes(id)) { th.agents.push(id); if (th.state !== 'theme') this.log(th, 'adopted', id, `${b.agents[id].name} adopts it`); }
        if (b.bar - th.lastHeard >= 8 && th.lastSection !== (sec && sec.id)) { th.reentries++; th.ev.push({ bar: b.bar, k: 'r' }); this.log(th, 're-entry', id, `re-enters after ${b.bar - th.lastHeard} bars`); }
        th.lastHeard = b.bar; th.lastSection = sec && sec.id; th.plays++; th.recent.push(b.bar); continue;
      }
      // promotion: an idea that has carried the music for a while, in front, becomes a theme
      const m = b.memory.getMotif(k);
      const score = h.fgBars / OBSESSION.promoteBars + h.drops / 16 + (m ? m.fitness - 0.5 : 0) + (m && (m.origin === 'user' || m.origin === 'learned') ? 0.6 : 0);
      if (score >= 1 && !this.themes.some((t) => !t.retired && t.kind === kindOf(id) && m && similarity(m.pattern, (b.memory.getMotif(t.motifId) || {}).pattern) > 0.85)) this.promote(k, id, score);
    }
    for (const t of this.themes) {
      if (t.retired) continue;
      t.recent = t.recent.filter((x) => b.bar - x < 64); if (t.ev && t.ev.length > 80) t.ev = t.ev.filter((e) => b.bar - e.bar < WINDOW);
      t.importance = this.importanceOf(t);
      this.evolve(t);
    }
    // too many themes: the weakest sleeping non-human ones retire (human themes are never erased)
    const live = this.themes.filter((t) => !t.retired);
    if (live.length > OBSESSION.maxThemes) for (const t of live.filter((x) => !x.human && x.state !== 'obsessed').sort((x, y) => x.importance - y.importance).slice(0, live.length - OBSESSION.maxThemes)) this.retire(t, 'to make room');
    if (this.themes.length > OBSESSION.maxThemes * 2) this.themes = this.themes.filter((t) => !t.retired || t.human).slice(-OBSESSION.maxThemes * 2);
  }

  // IMPORTANCE = recognition, not play count
  importanceOf(t) {
    const b = this.brain; const m = b.memory.getMotif(t.motifId); const id = t.identity || {};
    const rhythmId = id.rhythm ? clamp([...id.rhythm].filter((c, i) => c === 'x' && i % 2 === 1).length / Math.max(1, [...id.rhythm].filter((c) => c === 'x').length) + (id.accents || 0) * 0.08) : 0.3;
    const intervalId = id.intervals ? clamp(new Set(id.intervals.map(Math.abs)).size / 4) : 0.3;
    const asleep = b.bar - t.lastHeard > 160 ? (b.bar - t.lastHeard - 160) * 0.001 : 0; // memory blurs after a long sleep
    const ev = (t.ev || []).filter((e) => b.bar - e.bar < WINDOW); const n = (k) => ev.filter((e) => e.k === k).length;
    const agents = new Set(ev.filter((e) => e.k === 'a').map((e) => e.agent)).size;
    return clamp(0.08 + 0.08 * Math.min(n('s') - 1, 4) + 0.1 * Math.min(agents - 1, 3) + 0.07 * Math.min(n('t'), 3) + 0.07 * Math.min(n('r'), 3)
      + 0.05 * (rhythmId + intervalId) + (t.human ? 0.15 : 0) + 0.04 * Math.min(n('i'), 3) + ((m ? m.fitness : 0.5) - 0.5) * 0.2 - asleep - 0.05 * (t.obsessions || 0));
  }

  // EVOLUTION: theme → developing → obsessed → fading → (farewell) → dormant → (reborn, transformed) → developing …
  evolve(t) {
    const b = this.brain; const prev = t.state;
    if (prev === 'theme' && t.sections.length >= 2 && (t.reentries >= 1 || t.agents.length >= 2 || t.transforms >= 1)) t.state = 'developing';
    const top = this.themes.filter((x) => !x.retired).reduce((a, x) => (x.importance > a.importance ? x : a), t);
    if (prev === 'developing' && t === top && t.importance >= 0.62 && t.sections.length >= 3 && (t.agents.length >= 2 || t.transforms >= 2) && !this.themes.some((x) => x.state === 'obsessed') && b.bar - this.lastObsessionEnd >= COOLDOWN && b.bar - (t.obsessedAt ?? -9999) >= 256 && b.mode !== 'manual') {
      t.state = 'obsessed'; t.obsessedAt = b.bar; t.obsessLen = 64 + ((t.born * 7 + b.bar * 3) % 49); t.obsessions = (t.obsessions || 0) + 1; this.pendingOrchestration = t;
    }
    // overexposure ends an obsession, but only after it has had time to matter
    if (prev === 'obsessed' && (b.bar - t.obsessedAt >= t.obsessLen || (t.recent.length > 58 && b.bar - t.obsessedAt >= 48))) { t.state = 'fading'; t.fadingAt = b.bar; this.lastObsessionEnd = b.bar; }
    if (prev === 'fading' && b.bar - t.fadingAt > 48) this.sleep(t, 'faded without a farewell');
    if (t.state !== prev) {
      const why = { developing: `heard in ${t.sections.length} sections, ${t.agents.length} agent(s), ${t.reentries} re-entries, ${t.transforms} transformations`, obsessed: `importance ${t.importance.toFixed(2)} from recognition — the machine cannot let it go for ~${t.obsessLen} bars`, fading: 'it loses its dominance — one last statement, then it sleeps' }[t.state] || '';
      b.say('obsession', `Theme ${t.name} is now ${t.state.toUpperCase()} · ${why}`); this.log(t, t.state, t.agent, why);
    }
  }

  promote(motifId, agent, score) {
    const b = this.brain; const m = b.memory.getMotif(motifId); if (!m) return;
    m.protected = true; b.memory.reward(motifId, 0.15);
    const human = m.origin === 'user' || m.origin === 'learned' || m.origin === 'user-derived';
    const sec = b.director.section;
    const t = { motifId, kind: kindOf(agent), agent, importance: 0, born: b.bar, lastHeard: b.bar, lastSection: sec && sec.id, plays: 0, variations: [], returns: 0, retired: false,
      name: m.pattern && m.pattern.lib ? `“${m.pattern.lib}”` : human ? `HUMAN ${motifId}` : motifId, human, state: 'theme', identity: identityOf(m.pattern),
      history: [{ bar: b.bar, how: 'born', agent, sim: 1 }], distortion: 0, sections: sec ? [sec.id] : [], agents: [agent], reentries: 0, transforms: 0, influence: [], recent: [b.bar], fam: [], ev: [{ bar: b.bar, k: 's' }, { bar: b.bar, k: 'a', agent }] };
    t.importance = this.importanceOf(t); this.themes.push(t);
    b.say('obsession', `Obsession: ${b.agents[agent].name} ${motifId} ${t.name !== motifId ? t.name + ' ' : ''}becomes a theme (importance ${t.importance.toFixed(2)})`);
  }

  log(t, how, agent, note) { (t.history = t.history || []).push({ bar: this.brain.bar, how, agent, note }); if (t.history.length > 60) t.history.shift(); }
  // a theme influenced another agent's material (obsession orchestration, adoption of rhythm / intervals / contour)
  influenced(t, agent, how, motifId) { t.influence.push({ bar: this.brain.bar, agent, how, motif: motifId || null }); (t.ev = t.ev || []).push({ bar: this.brain.bar, k: 'i' }); if (t.influence.length > 40) t.influence.shift(); if (motifId) (t.fam = t.fam || []).push(motifId); if (!t.agents.includes(agent)) t.agents.push(agent); this.log(t, how, agent); }

  // the theme goes to sleep: never erased, it can come back transformed
  sleep(t, why) { if (t.retired) return; t.state = 'dormant'; t.sleptAt = this.brain.bar; t.releasePending = true; this.lastObsessionEnd = Math.max(this.lastObsessionEnd, this.brain.bar); this.brain.say('obsession', `Theme ${t.name} goes DORMANT (${why}) — kept in memory, it may return in another form`); this.log(t, 'dormant', t.agent, why); }
  retire(t, why) {
    if (t.retired) return;
    if (t.human || why === 'farewell statement') { this.sleep(t, why); return; }
    t.retired = true; t.state = 'retired'; this.brain.say('obsession', `Theme ${t.motifId} retires ${why} (${t.variations.length} variations)`);
  }

  pick(kind, rng) {
    const live = this.themes.filter((t) => !t.retired && (t.kind === kind || (MELODIC.includes(kind) && MELODIC.includes(t.kind))));
    if (!live.length) return null;
    const t = live[rng.weighted(live.map((x, i) => [i, x.importance + 0.05]))];
    const m = this.brain.memory.getMotif(t.motifId); return m ? { ...t, pattern: m.pattern } : null;
  }
  obsessed() { return this.themes.find((t) => t.state === 'obsessed') || null; }

  // the director asks: is it time for a theme to come back, and how?
  scheduleReturn(sec, rng) {
    const b = this.brain; const live = this.themes.filter((t) => !t.retired);
    if (!live.length) return null;
    const fading = live.find((t) => t.state === 'fading'); if (fading) return { theme: fading, how: 'farewell' };
    const absence = (t) => (OBSESSION.absence[0] + (1 - t.importance) * (OBSESSION.absence[1] - OBSESSION.absence[0])) * (t.state === 'obsessed' ? 0.35 : t.state === 'dormant' ? 2.5 : 1);
    const due = live.filter((t) => b.bar - t.lastHeard > absence(t));
    if (!due.length) return null;
    const t = due.sort((x, y) => (y.importance + (y.state === 'obsessed' ? 0.3 : 0)) - (x.importance + (x.state === 'obsessed' ? 0.3 : 0)))[0];
    const T_ = sec.type; const st = t.state || 'theme';
    let w;
    if (st === 'dormant') w = { rhythm: 1, register: 1, reharm: 1, function: 0.8, augment: T_ === 'BREAKDOWN' || T_ === 'VALLEY' ? 1.2 : 0.5, invert: 0.7, distort: 0.6 }; // reborn in another form
    else if (st === 'obsessed') w = { handover: 1, fragmentAcross: 1, distort: T_ === 'BREAKDOWN' ? 0.4 : 1.1, register: 0.7, rhythm: 0.8, counter: 0.5, function: 0.6 };
    else if (st === 'developing') w = { invert: 0.8, contract: 0.7, augment: T_ === 'BREAKDOWN' || T_ === 'VALLEY' ? 1.2 : 0.3, reharm: 0.8, handover: 0.9, octave: 0.5, aggressive: T_ === 'DROP' ? 0.9 : 0.2 };
    else w = T_ === 'DROP' || T_ === 'RELEASE' ? { aggressive: 1.2, return: 1, octave: 0.6 } : T_ === 'BREAKDOWN' ? { fragment: 1, handover: 0.8, timbre: 0.5 } : { return: 0.8, handover: 1, counter: 0.8, octave: 0.6, timbre: 0.6 };
    // meaningful recurrence, not boring repetition: no third identical return in a row
    const lastHows = (t.history || []).filter((h) => h.sim !== undefined).slice(-2).map((h) => h.how); if (lastHows.length === 2 && lastHows.every((h) => h === 'return')) delete w.return; for (const h of lastHows) if (w[h]) w[h] *= 0.5;
    if (!Object.keys(w).length) w = { handover: 1 };
    return { theme: t, how: rng.weighted(w) };
  }

  recordVariation(t, newId, info) {
    const b = this.brain;
    t.variations.push(newId); if (t.variations.length > 24) t.variations.shift(); t.returns++; t.lastHeard = b.bar;
    if (info && info.sim !== undefined && info.sim >= 0.25 && info.sim <= 0.92) { t.transforms++; (t.ev = t.ev || []).push({ bar: b.bar, k: 't' }); } // meaningful: changed, but still recognisable
    if (info) this.log(t, info.how, info.agent, info.sim !== undefined ? `${Math.round(info.sim * 100)}% of the original` : '');
    if (info && !t.agents.includes(info.agent)) t.agents.push(info.agent);
    if (t.state === 'dormant') { t.state = 'developing'; t.reborn = (t.reborn || 0) + 1; b.say('obsession', `Theme ${t.name} is REBORN after ${b.bar - (t.sleptAt || b.bar)} bars asleep — as ${info ? info.how : 'a variation'}${info && info.sim !== undefined ? `, ${Math.round(info.sim * 100)}% of the original` : ''}`); this.log(t, 'reborn', info ? info.agent : t.agent); }
  }

  state() {
    return this.themes.filter((t) => !t.retired || t.human).slice(-12).map((t) => ({ id: t.motifId, name: t.name, agent: t.agent, importance: +t.importance.toFixed(2), plays: t.plays, returns: t.returns, variations: t.variations.length, retired: t.retired, born: t.born, lastHeard: t.lastHeard,
      state: t.state || 'theme', human: !!t.human, identity: t.identity, history: (t.history || []).slice(-10), agents: t.agents.slice(), sections: t.sections.length, reentries: t.reentries, transforms: t.transforms, influence: t.influence.slice(-8), obsessedAt: t.obsessedAt ?? null, obsessions: t.obsessions || 0, reborn: t.reborn || 0 }));
  }
  serialize() { return { themes: this.themes, heard: Object.fromEntries(Object.entries(this.heard).slice(-200)), lastObsessionEnd: this.lastObsessionEnd, pending: this.pendingOrchestration ? this.pendingOrchestration.motifId : null }; }
  restore(o) {
    if (!o) return; this.themes = (o.themes || []).map((t) => ({ sections: [], agents: [t.agent], reentries: 0, transforms: 0, influence: [], recent: [], fam: [], ev: [], ...t }));
    this.heard = o.heard || {}; this.lastObsessionEnd = o.lastObsessionEnd ?? -999; this.pendingOrchestration = o.pending ? this.themes.find((t) => t.motifId === o.pending) || null : null;
  }
}
function kindOf(agent) { return agent; }
// a theme's identity: rhythmic signature, interval structure, articulation — used to tell how far a variation has travelled
export function identityOf(p) {
  if (!p || !p.lanes) return null; const lane = p.lanes.n || Object.values(p.lanes)[0]; if (!lane) return null;
  const on = onsets(lane); const cells = on.map((s) => lane[s]);
  const intervals = []; for (let i = 1; i < cells.length; i++) if (cells[i].d !== undefined) intervals.push((cells[i].d + 7 * (cells[i].o || 0)) - (cells[i - 1].d + 7 * (cells[i - 1].o || 0)));
  return { rhythm: lane.map((c) => (c ? 'x' : '.')).join(''), intervals: intervals.slice(0, 12), articulation: +(cells.reduce((s, c) => s + (c.l || 1), 0) / Math.max(1, cells.length)).toFixed(2), accents: cells.filter((c) => c.a || (c.v || 0) > 0.85).length };
}
