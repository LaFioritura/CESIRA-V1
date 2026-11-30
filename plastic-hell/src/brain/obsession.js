// MOTIF OBSESSION — the machine notices when an idea is good and refuses to let it go.
// A theme is a motif with an identity, an importance, a history of variations and a schedule of returns.
import { clamp } from './rng.js';
import { similarity } from './patterns.js';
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
      t.importance = clamp(t.importance - OBSESSION.decay);
      if (t.plays > OBSESSION.retirePlays || (t.importance < 0.12 && b.bar - t.born > 128)) { t.retired = true; b.say('obsession', `Theme ${t.motifId} retires after ${t.plays} bars (${t.variations.length} variations) — room for a new idea`); }
    }
    if (this.themes.length > OBSESSION.maxThemes) this.themes = this.themes.filter((t) => !t.retired).slice(-OBSESSION.maxThemes);
  }

  promote(motifId, agent, score) {
    const b = this.brain; const m = b.memory.getMotif(motifId); if (!m) return;
    m.protected = true; b.memory.reward(motifId, 0.15);
    const t = { motifId, kind: kindOf(agent), agent, importance: clamp(0.45 + score * 0.15), born: b.bar, lastHeard: b.bar, plays: 0, variations: [], returns: 0, retired: false, name: m.pattern && m.pattern.lib ? `“${m.pattern.lib}”` : motifId };
    this.themes.push(t);
    b.say('obsession', `Obsession: ${b.agents[agent].name} ${motifId} ${t.name !== motifId ? t.name + ' ' : ''}becomes a theme (importance ${t.importance.toFixed(2)})`);
  }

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
    const due = live.filter((t) => b.bar - t.lastHeard > OBSESSION.absence[0] + (1 - t.importance) * (OBSESSION.absence[1] - OBSESSION.absence[0]));
    if (!due.length) return null;
    const t = due.sort((x, y) => y.importance - x.importance)[0];
    const how = sec.type === 'DROP' || sec.type === 'RELEASE' ? rng.weighted({ aggressive: 1.2, return: 1, octave: 0.6 })
      : sec.type === 'BREAKDOWN' ? rng.weighted({ fragment: 1, handover: 0.8, timbre: 0.5 })
        : rng.weighted({ return: 0.8, handover: 1, counter: 0.8, octave: 0.6, timbre: 0.6 });
    return { theme: t, how };
  }

  recordVariation(t, newId) { t.variations.push(newId); if (t.variations.length > 24) t.variations.shift(); t.returns++; t.lastHeard = this.brain.bar; }

  state() {
    return this.themes.slice(-12).map((t) => ({ id: t.motifId, name: t.name, agent: t.agent, importance: +t.importance.toFixed(2), plays: t.plays, returns: t.returns, variations: t.variations.length, retired: t.retired, born: t.born, lastHeard: t.lastHeard }));
  }
  serialize() { return { themes: this.themes, heard: Object.fromEntries(Object.entries(this.heard).slice(-200)) }; }
  restore(o) { if (o) { this.themes = o.themes || []; this.heard = o.heard || {}; } }
}
function kindOf(agent) { return agent; }
