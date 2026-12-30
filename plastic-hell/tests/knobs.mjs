// KNOBS: every macro knob is heard soon, does nothing at rest, and never breaks the music at its extremes.
import { Brain } from '../src/brain/brain.js'; import { AGENT_IDS } from '../src/brain/agents.js'; import { MODES } from '../src/brain/theory.js';
import { bend } from '../src/brain/knobs.js';
let bad = 0; const check = (n, ok, x = '') => { console.log(ok ? 'PASS' : 'FAIL', n, x); if (!ok) bad++; }; const J = JSON.stringify; const ID = (n) => AGENT_IDS[n.ag];
const starts = [[3, 20], [7, 33], [11, 46], [19, 61]]; const mk = (seed) => new Brain({ seed, form: 'song', gov: 'governed', style: 'electro', touch: 'live', crew: 'on' });
const pair = (seed, at) => { const b = mk(seed); for (let i = 0; i < at; i++) b.nextBar(); const s = J(b.serialize()); return [Brain.restore(JSON.parse(s)), Brain.restore(JSON.parse(s))]; };
// at rest: the function hands back the very same list
{ const b = mk(5); let same = true; for (let i = 0; i < 60; i++) { b.nextBar(); for (const id of AGENT_IDS) { const l = b.lastBarNotes[id]; if (bend(b, id, l, b.lastCtx) !== l) same = false; } } check('at rest nothing is touched', same); }
const LATE = { density: 8, harmony: 40, evolution: 20, repetition: 4, chaos: 14 }; let kicks = true, inKey = 0, total = 0, more = 0, range = true, finite = true, empty = 0;
for (const k of ['energy', 'chaos', 'density', 'aggression', 'harmony', 'evolution', 'repetition']) for (const v of k === 'repetition' ? [0.95] : [0.05, 0.95]) {
  let changed = 0, first = 0; for (const [seed, at] of starts) { const [x, y] = pair(seed, at); y.act({ type: 'macro', key: k, value: v }); let f = 0;
    for (let i = 1; i <= 48; i++) { const p = x.nextBar(), q = y.nextBar(); if (J(p.notes) !== J(q.notes)) { changed++; f = f || i; } if (k === 'density') continue;
      const scale = MODES[y.key.mode].map((s) => (s + y.key.root) % 12); const mel = (z) => z.notes.filter((n) => ['bass', 'riff', 'lead', 'acid', 'stab', 'atmos'].includes(ID(n))); const pos = (z) => J(z.notes.filter((n) => ID(n) === 'kick').map((n) => n.s));
      if (['energy', 'chaos', 'aggression'].includes(k) && i < 8 && pos(p) !== pos(q)) kicks = false; if (['chaos', 'energy', 'aggression'].includes(k) && i < 8 && J(x.director.section.type) === J(y.director.section.type)) for (const id of ['bass', 'riff', 'lead', 'acid', 'stab', 'atmos']) { const l = y.lastBarNotes[id] || []; if ((bend(y, id, l, y.lastCtx) || []).length > l.length) more++; }
      for (const id of AGENT_IDS) { const l = y.lastBarNotes[id] || []; if (l.length && !bend(y, id, l, y.lastCtx).length) empty++; } for (const n of q.notes) { if (!Number.isFinite(n.n + n.s + n.v + (n.l || 1))) finite = false; if (n.v > 1 || n.v <= 0 || n.s < -0.5 || n.s >= 16) range = false; }
      for (const n of mel(q)) { total++; if (scale.includes(((n.n % 12) + 12) % 12)) inKey++; } } first = Math.max(first, f || 99); }
  check(`${k} ${v} is heard`, changed > 8 && first <= (LATE[k] || 3), `${Math.round(changed / 1.92)}% of the bars, after ${first} at the latest`); }
check('the kick keeps its place', kicks); check('no melodic voices added', more === 0, more); check('notes in key', inKey / total > 0.97, `${(100 * inKey / total).toFixed(1)}%`); check('no broken notes', finite && range); check('no knob silences a voice', empty === 0, empty);
{ const [x, y] = pair(7, 33); y.act({ type: 'macro', key: 'aggression', value: 0.1 }); y.act({ type: 'macro', key: 'aggression', value: x.macros.aggression }); let ok = true; for (let i = 0; i < 40; i++) if (J(x.nextBar().notes) !== J(y.nextBar().notes)) ok = false; check('back to the start = as before', ok); }
{ // what works only after YOU play: how long, and how much, the machine follows your idea
  const until = (acts) => { const [, y] = pair(7, 33); for (const a of acts) y.act(a); y.act({ type: 'step', agent: 'riff', step: 5 }); return y.agents.riff.userTouch ? y.agents.riff.userTouch.until - y.bar : -1; }; const base = until([]);
  check('CONTAMINATION up: your idea stays longer', until([{ type: 'macro', key: 'contamination', value: 1 }]) > base && until([{ type: 'macro', key: 'contamination', value: 0 }]) < base, base); check('COLLAB: your idea stays longer', until([{ type: 'mode', value: 'collaborative' }]) > base);
  const [, y] = pair(7, 33); y.act({ type: 'step', agent: 'riff', step: 5 }); y.act({ type: 'macro', key: 'chaos', value: 1 }); y.nextBar(); const l = y.lastBarNotes.riff; check('your own pattern is not bent', !l.length || bend(y, 'riff', l, y.lastCtx) === l); }
{ const [x, y] = pair(7, 33); y.act({ type: 'policy', value: 'temporary' }); x.act({ type: 'policy', value: 'permanent' }); for (const z of [x, y]) z.act({ type: 'step', agent: 'riff', step: 5 }); check('INTERVENTIONS changes what happens to your edits', J(x.agents.riff.userTouch) !== J(y.agents.riff.userTouch)); }
console.log(bad ? 'KNOBS: FAILED' : 'KNOBS OK'); process.exit(bad ? 1 : 0);
