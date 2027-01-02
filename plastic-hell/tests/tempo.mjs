// One seed, one genre, one tempo. In PIECE the tempo may climb slowly inside a piece, never fall.
import { Brain } from '../src/brain/brain.js';
let fail = 0; const ok = (c, m, x = '') => { if (!c) fail++; console.log(`${c ? 'OK  ' : 'FAIL'} ${m} ${x}`); };
const base = { gov: 'governed', style: 'electro', crew: 'on', pen: 'on', touch: 'live', mood: 'mixed' };
const genre = (b) => b.form === 'song' ? b.director.section.genre : b.gov.s && b.gov.s.genre;
for (const [form, o] of [['song', {}], ['song', { mood: 'dark' }], ['song', { style: 'auto' }], ['song', { gov: 'free' }], ['flow', {}], ['flow', { style: 'auto' }], ['flow', { gov: 'free' }]]) {
  let moves = 0, genres = 0; const starts = new Set();
  for (let s = 1; s <= 12; s++) { const b = new Brain({ seed: s * 37, form, ...base, ...o }); const t = new Set(), g = new Set(); for (let i = 0; i < 260; i++) { t.add(b.nextBar().bpm); if (genre(b)) g.add(genre(b)); } if (t.size > 1) moves++; if (g.size > 1) genres++; starts.add([...t][0]); }
  ok(!moves && !genres, `${form} ${JSON.stringify(o)}: tempo and genre hold for 260 bars`, `${moves} seeds move, ${genres} change genre, ${starts.size} tempos`);
}
{ let fall = 0, home = 0; for (let s = 1; s <= 12; s++) { const b = new Brain({ seed: s * 37, form: 'piece', ...base }); let n = null, t = 0, first = null; for (let i = 0; i < 260; i++) { const p = b.nextBar(); if (b.piece.n === n && p.bpm < t - 0.01) fall++; if (b.piece.n !== n) { first ??= p.bpm; if (Math.abs(p.bpm - first) > 1) home++; } n = b.piece.n; t = p.bpm; } } ok(!fall, 'piece: never slows down inside a piece', fall); ok(!home, 'piece: the next piece starts from the same tempo', home); }
{ const b = new Brain({ seed: 5, form: 'song', ...base }); for (let i = 0; i < 20; i++) b.nextBar(); b.act({ type: 'tempo', value: 112 }); for (let i = 0; i < 40; i++) b.nextBar(); const c = Brain.restore ? Brain.restore(JSON.parse(JSON.stringify(b.serialize()))) : b; let bad = 0; for (let i = 0; i < 200; i++) if (b.nextBar().bpm !== 112) bad++; for (let i = 0; i < 200; i++) if (c.nextBar().bpm !== 112) bad++; ok(!bad, 'your BPM is kept by the next songs, also after a save', bad); }
console.log(fail ? 'TEMPO FAILED' : 'TEMPO OK'); process.exit(fail ? 1 : 0);
