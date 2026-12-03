// INTERVENTION EXPERIMENT: does the music keep composing after a human touches it?
// Same seed twice: one run untouched, one with a typical UI intervention at a given bar. Compare the next minutes.
// usage: node plastic-hell/tests/intervene.mjs [seed] [bar]
import { Brain } from '../src/brain/brain.js';
import { AGENT_IDS } from '../src/brain/agents.js';
const SEEDS = (process.argv[2] || '23,7,101,202,5,77').split(',').map(Number), ATS = (process.argv[3] || '100,180').split(',').map(Number), AFTER = 160; let seed, at;
const MEL = ['bass', 'acid', 'riff', 'stab', 'atmos', 'lead'];
const SCEN = {
  'none': [],
  'drum step edit': [{ type: 'step', agent: 'kick', lane: 'kick', step: 3, cell: { v: 1, p: 1, r: 1 } }],
  'agent level riff 2': [{ type: 'agent', agent: 'riff', prop: 'level', value: 2 }],
  'mute acid (mixer)': [{ type: 'mix', agent: 'acid', prop: 'mute', value: true }],
  'disable acid (agent)': [{ type: 'agent', agent: 'acid', prop: 'enabled', value: false }],
  'MUTATE all chaos': [{ type: 'mutate', target: 'all', mtype: 'chaos', intensity: 0.55 }],
  'mutate riff': [{ type: 'mutate', target: 'riff', mtype: 'rhythmic', intensity: 0.5 }],
  'energy 0.9': [{ type: 'macro', key: 'energy', value: 0.9 }],
  'force DROP next': [{ type: 'section', sectionType: 'DROP', when: 'next' }],
  'force BREAKDOWN now': [{ type: 'section', sectionType: 'BREAKDOWN', when: 'now' }],
  'tap inject snare': [{ type: 'inject', agent: 'snare', steps: [4, 12, 14] }],
  'force chord': [{ type: 'chord', deg: 5, bars: 4 }],
  'personality acid': [{ type: 'personality', mix: { acid: 1 } }],
  'density +': [{ type: 'density', delta: 0.15 }],
  'busy user (6 edits)': [{ type: 'step', agent: 'kick', lane: 'kick', step: 3, cell: { v: 1, p: 1, r: 1 } }, { type: 'agent', agent: 'riff', prop: 'level', value: 2 }, { type: 'mutate', target: 'bass', mtype: 'rhythmic', intensity: 0.5 }, { type: 'macro', key: 'energy', value: 0.85 }, { type: 'section', sectionType: 'DROP', when: 'next' }, { type: 'inject', agent: 'snare', steps: [4, 12, 14] }],
};
function measure(actions) {
  const b = new Brain({ seed, form: 'song' });
  for (let i = 0; i < at; i++) b.nextBar();
  actions.forEach((a, i) => { b.act(a); if (i < actions.length - 1) b.nextBar(); });
  const rows = []; let lastM = {}; let brainChanges = 0, held = 0, parts = new Set(), noPart = 0, secs = new Set();
  for (let i = 0; i < AFTER; i++) {
    const p = b.nextBar(); const notes = p.notes || [];
    const byAg = {}; for (const n of notes) byAg[AGENT_IDS[n.ag]] = (byAg[AGENT_IDS[n.ag]] || 0) + 1;
    const sec = b.director.section; secs.add(sec.id ?? sec.start); if (sec.part) parts.add(`${sec.songN}:${sec.partIdx}`); else noPart++;
    for (const id of AGENT_IDS) { const m = b.agents[id].motifId; if (lastM[id] !== undefined && m !== lastM[id] && b.canModify(id)) brainChanges++; lastM[id] = m; if (!b.canModify(id) && b.agents[id].enabled) held++; }
    rows.push({ mel: MEL.reduce((s, id) => s + (byAg[id] || 0), 0), voices: Object.keys(byAg).length, drums: (byAg.kick || 0) + (byAg.snare || 0) + (byAg.hat || 0), acid: byAg.acid || 0, noise: byAg.noise || 0, atmos: byAg.atmos || 0, bass: byAg.bass || 0 });
  }
  const avg = (k, a = rows) => +(a.reduce((s, r) => s + r[k], 0) / a.length).toFixed(1);
  const late = rows.slice(64);
  return { voices: avg('voices'), mel: avg('mel'), melLate: avg('mel', late), drums: avg('drums'), bass: avg('bass'), atmos: avg('atmos'), acid: avg('acid'), noise: avg('noise'), brainChanges, heldAgentBars: held, sections: secs.size, songParts: parts.size, barsOutsideSong: noPart, silentBars: rows.filter((r) => r.voices <= 1).length };
}
const runAll = (acts) => { const rs = []; for (seed of SEEDS) for (at of ATS) rs.push(measure(acts)); const o = {}; for (const k of Object.keys(rs[0])) o[k] = +(rs.reduce((a, r) => a + r[k], 0) / rs.length).toFixed(1); return o; };
const base = runAll([]);
console.log(`seeds ${SEEDS.join(',')}, intervention at bars ${ATS.join(',')}, measured over the next ${AFTER} bars (song form), averages`);
console.log('scenario'.padEnd(22), Object.keys(base).join(' '));
const only = process.argv[4] ? process.argv[4].split(',') : null;
for (const [name, acts] of Object.entries(SCEN)) { if (only && !only.includes(name) && name !== 'none') continue; const r = name === 'none' ? base : runAll(acts); console.log(name.padEnd(22), Object.values(r).join(' ')); }
