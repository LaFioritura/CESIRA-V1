// MOTIF OBSESSION — the machine notices when an idea is good and refuses to let it go.
// A theme is a motif with an identity, an importance, a history of variations and a schedule of returns.
import { clamp } from './rng.js';
import { similarity, onsets } from './patterns.js';
import { OBSESSION } from '../tuning.js';

const MELODIC = ['riff', 'bass', 'acid', 'lead', 'stab'];

export class Obsession {
  constructor(brain) { this.brain = brain; this.themes = []; this.heard = {}; }

  theme(motifId) { return this.themes.find((t) => t.motifId === motifId || t.variations.includes(motifId)); }

  // called every bar with what actually played
  observe(byAgent) {
    const b = this.brain; const sec = b.director.section; const fg = sec && sec.orch ? sec.orch.fg : [];
    for (const id of MELODIC) {
      const a = b.agents[id]; if (!a.playing || !a.motifId || !(byAgent[id] || []).length) continue;
      const k = a.motifId; const h = (this.heard[k] = this.heard[k] || { bars: 0, fgBars: 0, drops: 0, agent: id });
      h.bars++; if (fg.includes(id)) h.fgBars++; if (sec && (sec.type === 'DROP' || sec.type === 'RELEASE')) h.drops++;
      const th = this.theme(k);
      if (th) { th.lastHeard = b.bar; th.plays++; th.importance = clamp(th.importance + (fg.includes(id) ? 0.004 : 0.0015)); continue; }
      // promotion: an idea that has carried the music for a while, in front, becomes a theme
      const m = b.memory.getMotif(k);
      const score = h.fgBars / OBSESSION.promoteBars + h.drops / 16 + (m ? m.fitness - 0.5 : 0) + (m && (m.origin === 'user' || m.origin === 'learned') ? 0.6 : 0);
      if (score >= 1 && !this.themes.some((t) => t.kind === kindOf(id) && m && similarity(m.pattern, (b.memory.getMotif(t.motifId) || {}).pattern) > 0.85)) this.promote(k, id, score);
    }
    // importance decays slowly; old, overplayed themes retire to make room for new obsessions
    for (const t of this.themes) {
      if (t.retired) continue;
      t.importance = clamp(t.importance - OBSESSION.decay * (t.human ? 0.4 : 1));
      // EVOLUTION: theme → developing → obsessed → fading → (farewell) → retired
      const prev = t.state || 'theme';
      if (prev === 'theme' && t.returns >= 2) t.state = 'developing';
      if (prev === 'developing' && t.importance >= 0.58 && t.returns >= 3 && !this.themes.some((x) => x.state === 'obsessed')) { t.state = 'obsessed'; t.obsessedAt = b.bar; }
      if (prev === 'obsessed' && (b.bar - t.obsessedAt > 96 || t.plays > OBSESSION.retirePlays * 0.8)) t.state = 'fading';
      if (prev === 'developing' && t.plays > OBSESSION.retirePlays * 0.85) t.state = 'fading';
      if (t.state !== prev) b.say('obsession', `Theme ${t.name} is now ${t.state.toUpperCase()}${t.state === 'obsessed' ? ' — the machine cannot let it go' : t.state === 'fading' ? ' — one last statement, then it leaves' : ''}`);
      if (!t.human && (t.plays > OBSESSION.retirePlays * 1.15 || (t.importance < 0.12 && b.bar - t.born > 128))) this.retire(t, `after ${t.plays} bars`);
    }
    if (this.themes.length > OBSESSION.maxThemes) this.themes = this.themes.filter((t) => !t.retired).slice(-OBSESSION.maxThemes);
  }

  promote(motifId, agent, score) {
    const b = this.brain; const m = b.memory.getMotif(motifId); if (!m) return;
    m.protected = true; b.memory.reward(motifId, 0.15);
    const human = m.origin === 'user' || m.origin === 'learned' || m.origin === 'user-derived';
    const t = { motifId, kind: kindOf(agent), agent, importance: clamp(0.45 + score * 0.15 + (human ? 0.15 : 0)), born: b.bar, lastHeard: b.bar, plays: 0, variations: [], returns: 0, retired: false, name: m.pattern && m.pattern.lib ? `“${m.pattern.lib}”` : human ? `HUMAN ${motifId}` : motifId,
      human, state: 'theme', identity: identityOf(m.pattern), history: [{ bar: b.bar, how: 'born', agent, sim: 1 }], distortion: 0 };
    this.themes.push(t);
    b.say('obsession', `Obsession: ${b.agents[agent].name} ${motifId} ${t.name !== motifId ? t.name + ' ' : ''}becomes a theme (importance ${t.importance.toFixed(2)})`);
  }

  retire(t, why) { if (t.retired) return; if (t.human) { t.state = 'dormant'; this.brain.say('obsession', `Human theme ${t.name} goes dormant (${why}) — it is kept, never erased`); t.lastHeard = this.brain.bar; return; } t.retired = true; t.state = 'retired'; this.brain.say('obsession', `Theme ${t.motifId} retires ${why} (${t.variations.length} variations) — room for a new idea`); }

  pick(kind, rng) {
    const live = this.themes.filter((t) => !t.retired && (t.kind === kind || (MELODIC.includes(kind) && MELODIC.includes(t.kind))));
    if (!live.length) return null;
    const t = live[rng.weighted(live.map((x, i) => [i, x.importance + 0.05]))];
    const m = this.brain.memory.getMotif(t.motifId); return m ? { ...t, pattern: m.pattern } : null;
  }

  // the director asks: is it time for a theme to come back, and how?
  scheduleReturn(sec, rng) {
    const b = this.brain; const live = this.themes.filter((t) => !t.retired);
    if (!live.length) return null;
    const absence = (t) => (OBSESSION.absence[0] + (1 - t.importance) * (OBSESSION.absence[1] - OBSESSION.absence[0])) * (t.state === 'obsessed' ? 0.35 : t.state === 'dormant' ? 2.5 : 1);
    const due = live.filter((t) => b.bar - t.lastHeard > absence(t));
    if (!due.length) return null;
    const t = due.sort((x, y) => (y.importance + (y.state === 'obsessed' ? 0.3 : 0)) - (x.importance + (x.state === 'obsessed' ? 0.3 : 0)))[0];
    const T_ = sec.type; const st = t.state || 'theme';
    let w;
    if (st === 'fading') w = { farewell: 1 };
    else if (st === 'obsessed') w = { handover: 1, fragmentAcross: 1, distort: T_ === 'BREAKDOWN' ? 0.4 : 1.1, register: 0.7, rhythm: 0.8, counter: 0.5, function: 0.6 };
    else if (st === 'developing') w = { invert: 0.8, contract: 0.7, augment: T_ === 'BREAKDOWN' || T_ === 'VALLEY' ? 1.2 : 0.3, reharm: 0.8, handover: 0.9, octave: 0.5, aggressive: T_ === 'DROP' ? 0.9 : 0.2 };
    else w = T_ === 'DROP' || T_ === 'RELEASE' ? { aggressive: 1.2, return: 1, octave: 0.6 } : T_ === 'BREAKDOWN' ? { fragment: 1, handover: 0.8, timbre: 0.5 } : { return: 0.8, handover: 1, counter: 0.8, octave: 0.6, timbre: 0.6 };
    // meaningful recurrence, not boring repetition: no third identical return in a row
    const lastHows = (t.history || []).slice(-2).map((h) => h.how); if (lastHows.length === 2 && lastHows.every((h) => h === 'return')) delete w.return; for (const h of lastHows) if (w[h]) w[h] *= 0.5;
    if (!Object.keys(w).length) w = { handover: 1 };
    return { theme: t, how: rng.weighted(w) };
  }

  recordVariation(t, newId, info) {
    t.variations.push(newId); if (t.variations.length > 24) t.variations.shift(); t.returns++; t.lastHeard = this.brain.bar;
    if (info) { (t.history = t.history || []).push(info); if (t.history.length > 40) t.history.shift(); }
    if (t.state === 'dormant') t.state = 'developing';
  }

  state() {
    return this.themes.slice(-12).map((t) => ({ id: t.motifId, name: t.name, agent: t.agent, importance: +t.importance.toFixed(2), plays: t.plays, returns: t.returns, variations: t.variations.length, retired: t.retired, born: t.born, lastHeard: t.lastHeard, state: t.state || 'theme', human: !!t.human, identity: t.identity, history: (t.history || []).slice(-8), agents: [...new Set((t.history || []).map((h) => h.agent))] }));
  }
  serialize() { return { themes: this.themes, heard: Object.fromEntries(Object.entries(this.heard).slice(-200)) }; }
  restore(o) { if (o) { this.themes = o.themes || []; this.heard = o.heard || {}; } }
}
function kindOf(agent) { return agent; }
// a theme's identity: rhythmic signature, interval structure, articulation — used to tell how far a variation has travelled
export function identityOf(p) {
  if (!p || !p.lanes) return null; const lane = p.lanes.n || Object.values(p.lanes)[0]; if (!lane) return null;
  const on = onsets(lane); const cells = on.map((s) => lane[s]);
  const intervals = []; for (let i = 1; i < cells.length; i++) if (cells[i].d !== undefined) intervals.push((cells[i].d + 7 * (cells[i].o || 0)) - (cells[i - 1].d + 7 * (cells[i - 1].o || 0)));
  return { rhythm: lane.map((c) => (c ? 'x' : '.')).join(''), intervals: intervals.slice(0, 12), articulation: +(cells.reduce((s, c) => s + (c.l || 1), 0) / Math.max(1, cells.length)).toFixed(2), accents: cells.filter((c) => c.a || (c.v || 0) > 0.85).length };
}
