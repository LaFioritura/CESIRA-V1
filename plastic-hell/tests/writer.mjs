// MELODY: WRITTEN — are the tunes tunes? Measured on the final notes, against the one-bar loops. node tests/writer.mjs [show]
import { Brain } from '../src/brain/brain.js';
import { chordPcs, degreeToMidi, midiToName, MODES } from '../src/brain/theory.js';
import { writeHarmony, phraseChords, voicings, lead, retune, toPattern, degreeOf } from '../src/brain/writer.js';
let failed = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failed++; };
const pc = (x) => `${(100 * x).toFixed(0)}%`; const mod = (n) => ((n % 12) + 12) % 12; const MEL = ['riff', 'stab', 'lead', 'acid'];
const mk = (seed, o = {}) => new Brain({ seed, form: 'song', gov: 'governed', ...o });
function measure(melody, form = 'song', seeds = 24, bars = 130) {
  const R = { step: 0, rep: 0, wild: 0, iv: 0, strong: 0, on: 0, same: 0, pairs: 0, unique: [], pad: 0, padN: 0, one: 0, first: 0, clash: 0, meet: 0, ends: 0, endHome: 0, out: 0, all: 0, dist: [] };
  for (let seed = 1; seed <= seeds; seed++) { const b = mk(seed, { melody, form }); let prevPad = null, sec = null, run = [];
    const close = () => { const t = run.filter((x) => x.length); if (run.length >= 8 && t.length >= 3) { R.unique.push(new Set(t.map((x) => x.map((n) => `${n.s}:${n.n}`).join())).size); const l = t[t.length - 1]; void l; } run = []; };
    for (let i = 0; i < bars; i++) { b.nextBar(); const g = b.gov.s, ctx = b.lastCtx, by = b.lastBarNotes; if (sec !== g.id) { close(); sec = g.id; prevPad = null; } const pcs = chordPcs(ctx.key, { ...ctx.chord, seventh: true }); const scale = MODES[ctx.key.mode].map((s) => mod(s + ctx.key.root));
      for (const id of [...MEL, 'bass', 'atmos']) for (const n of by[id] || []) { R.all++; if (!scale.includes(mod(n.n))) R.out++; }
      const m = (by[g.M] || []).slice().sort((x, y) => x.s - y.s); if (MEL.includes(g.M)) run.push(m);
      if (g.M === 'lead' || (g.M === 'riff' && !['techno', 'acid'].includes(g.genre))) { R.bars = (R.bars || 0) + (m.length ? 1 : 0); /* machine lines (techno, acid) are hypnotic on purpose: they are not judged as songs */ for (let k = 1; k < m.length; k++) { const d = Math.abs(m[k].n - m[k - 1].n); R.iv++; if (!d) R.rep++; else if (d <= 2) R.step++; if (d > 7 && d !== 12) R.wild++; } for (const n of m) if (n.s % 8 === 0) { R.strong++; if (pcs.includes(mod(n.n))) R.on++; } }
      const bass = (by.bass || []).slice().sort((x, y) => x.s - y.s); if (bass.length) { R.first++; if (mod(bass[0].n) === mod(degreeToMidi(ctx.key, ctx.chord.deg, 1))) R.one++; }
      const pad = (by.atmos || []).filter((n) => n.s === 0).map((n) => n.n).sort((x, y) => x - y); if (pad.length) { if (prevPad && prevPad.length === pad.length && prevPad.join() !== pad.join()) { R.pad += pad.reduce((t, x, k) => t + Math.abs(x - prevPad[k]), 0) / pad.length; R.padN++; } prevPad = pad; }
      const on = {}; for (const id of ['riff', 'lead', 'stab', 'acid']) for (const n of by[id] || []) (on[Math.floor(n.s)] = on[Math.floor(n.s)] || []).push([id, n.n]); for (const l of Object.values(on)) for (let x = 0; x < l.length; x++) for (let y = x + 1; y < l.length; y++) if (l[x][0] !== l[y][0]) { R.meet++; const d = mod(l[x][1] - l[y][1]); if (d === 1 || d === 11 || d === 6) R.clash++; } } close(); }
  const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length); return { bars: R.bars, step: R.step / R.iv, rep: R.rep / R.iv, wild: R.wild / R.iv, strong: R.on / R.strong, unique: avg(R.unique), one: R.one / R.first, pad: R.pad / Math.max(1, R.padN), clash: R.clash / Math.max(1, R.meet), meet: R.meet / seeds, out: R.out / R.all };
}
const O = measure('loops'), W = measure('written'), F = measure('written', 'flow', 10);
if (process.argv[2] === 'show') console.log({ O, W, F });
ok(W.step > O.step + 0.08, `steps between one note and the next: ${pc(O.step)} → ${pc(W.step)}`);
ok(W.wild < 0.03, `leaps nobody could sing: ${pc(O.wild)} → ${pc(W.wild)}`);
ok(W.strong > 0.95 && F.strong > 0.95, `the notes on the strong beats belong to the chord: ${pc(O.strong)} → ${pc(W.strong)} (FLOW ${pc(F.strong)})`);
ok(W.unique > 2 && W.unique < 7, `different bars inside a part: ${O.unique.toFixed(1)} → ${W.unique.toFixed(1)}`);
ok(W.one > 0.9, `the bass starts the bar on the root of the chord: ${pc(O.one)} → ${pc(W.one)}`);
ok(W.pad < O.pad * 0.75, `each voice of the pad moves by ${O.pad.toFixed(1)} → ${W.pad.toFixed(1)} semitones at a chord change`);
ok(W.clash < 0.08, `two voices rubbing on the same step: ${pc(O.clash)} → ${pc(W.clash)} of their meetings`);
ok(W.out < 0.005, `notes outside the scale: ${pc(O.out)} → ${pc(W.out)}`);
// every genre has its own tunes, and different seeds do not repeat each other
{
  const seen = new Set(); let n = 0; const forms = {};
  for (const genre of ['house', 'techno', 'disco', 'garage', 'breaks', 'acid', 'downtempo', 'electro']) for (let i = 0; i < 40; i++) { const seedKey = `${i}:s1`; const h = writeHarmony(seedKey, genre, i % 12); const chords = phraseChords(h.progs.CHORUS); const id = genre === 'acid' ? 'acid' : ['techno', 'electro'].includes(genre) ? 'riff' : 'lead'; const t = lead({ seedKey, genre, part: 'CHORUS', id, key: h.key, chords }); n++; seen.add(genre + JSON.stringify(t.map((b) => b.map((x) => [x.s, mod(x.n - h.key.root)])))); const M = MODES[h.key.mode]; for (const p of Object.values(h.progs)) for (const c of p.chords) if (mod(M[(c.deg + 4) % 7] - M[c.deg]) === 6) forms.dim = 1; if (i < 2 && process.argv[2] === 'show') console.log(genre, h.key.mode, h.progs.CHORUS.id, t.map((b) => b.map((x) => x.s + midiToName(x.n)).join(' ')).join(' | ')); }
  ok(seen.size > n * 0.9, `${seen.size} different tunes out of ${n}`); ok(!forms.dim, 'no accidental diminished chord');
  const k = { root: 2, mode: 'dorian' }; ok([40, 50, 53, 62, 72].every((m) => degreeToMidi(k, degreeOf(k, m), 0) === m), 'a note and its degree are the same thing'); const x = retune([{ s: 0, n: 62 }], k, 0, k, 3)[0].n; ok(mod(x) === 7, 'a phrase follows a chord forced by hand');
}
// the same song has the same tune: the chorus comes back
{
  let c = [], id = 0; for (const seed of [2, 4, 6, 8, 9, 10, 12, 14, 16, 18, 20]) { const b = mk(seed); const h = {}; for (let i = 0; i < 200 && (!b.song.song || b.song.song.n < 2); i++) { b.nextBar(); const g = b.gov.s; if (g.N === 's1' && g.part === 'CHORUS' && MEL.includes(g.M)) (h[g.occ] = h[g.occ] || new Set()).add((b.lastBarNotes[g.M] || []).map((n) => `${Math.floor(n.s)}:${n.n}`).join()); } c = Object.values(h).map((x) => [...x].filter(Boolean)); if (c.length > 1) { id++; if (!c[1].some((x) => c[0].includes(x))) { id = -1; break; } } } ok(id > 3, 'the chorus comes back with its own tune');
}
// the hands: what the grid shows is what sounds, an edit is obeyed, a lock keeps the phrase, manual and freeze do not lose it
{
  const find = (o) => { for (let seed = 1; seed < 60; seed++) { const b = mk(seed, o); for (let i = 0; i < 60; i++) { b.nextBar(); const id = b.gov.s.M; if (i > 8 && ['riff', 'lead', 'acid'].includes(id) && b.gov.s.part !== 'PRE' && b.lastBarNotes[id].length > 2 && b.agents[id].phrase && b.director.section.start + b.director.section.len - b.bar > 5 && (b.director.section.feel || 'straight') === 'straight') return [b, id]; } } };
  const shown = (b, id) => { const a = b.uiState().agents.find((x) => x.id === id); return a.pattern.lanes.n.flatMap((c, s) => (c ? [`${s}:${mod(degreeToMidi(b.key, b.lastCtx.chord.deg + c.d, 3))}`] : [])).join(); }; const heard = (b, id) => b.lastBarNotes[id].map((n) => `${Math.floor(n.s)}:${mod(n.n)}`).join();
  let [b, id] = find({}); let good = 0, N = 0; for (let i = 0; i < 4; i++) { if (b.lastBarNotes[id].length) { N++; const s = shown(b, id); if (heard(b, id).split(',').every((x) => s.includes(x))) good++; } b.nextBar(); } ok(good === N, `the grid shows the bar that is sounding (${good}/${N})`);
  [b, id] = find({}); const was = heard(b, id).split(','); const free = [1, 5, 7, 9, 13, 15].find((s) => !was.some((x) => x.startsWith(`${s}:`))); b.act({ type: 'step', agent: id, lane: 'n', step: free, cell: { d: 0, o: 0, c: 0, l: 1, v: 0.9, p: 1, a: false, s: false } }); b.rerender(id); const now = b.lastBarNotes[id].map((n) => Math.floor(n.s)); ok(b.agents[id].phrase === null && now.includes(free) && now.length >= was.length - 1, `a note added by hand sounds, with the others around it (${was.length} → ${now.length})`);
  [b, id] = find({}); const phrase = JSON.stringify(b.agents[id].phrase.bars); b.act({ type: 'agent', agent: id, prop: 'locked', value: true }); const L = new Set(); for (let i = 0; i < 40; i++) { b.nextBar(); L.add(heard(b, id)); } ok(JSON.stringify(b.agents[id].phrase.bars) === phrase && L.size > 1, 'LOCK keeps the whole phrase, not one bar of it');
  for (const how of [{ type: 'mode', value: 'manual' }, { type: 'freeze', value: true }]) { [b, id] = find({}); const bars = b.agents[id].phrase.bars.map((x) => x.map((n) => mod(n.n)).join()); b.act(how); let fit = 0; for (let i = 0; i < 8; i++) { b.nextBar(); if (bars.includes(b.lastBarNotes[id].map((n) => mod(n.n)).join())) fit++; } ok(fit === 8, `${how.type === 'mode' ? 'MANUAL' : 'FREEZE'}: the phrase goes on (${fit}/8)`); }
  [b, id] = find({}); const before = heard(b, id); b.act({ type: 'mutate', target: id, mtype: 'rhythmic', intensity: 1 }); b.rerender('kick'); let ch = heard(b, id) !== before; ok(ch, 'MUTATE is heard'); b.act({ type: 'undo' }); b.rerender('kick'); ok(heard(b, id) === before, 'UNDO brings the phrase back');
  [b, id] = find({}); b.act({ type: 'chord', deg: 3, bars: 4 }); b.rerender('bass'); const p3 = chordPcs(b.key, { deg: 3, seventh: true }); ok((b.lastBarNotes[id] || []).filter((n) => n.s % 8 === 0).every((n) => p3.includes(mod(n.n))), 'a chord forced by hand is followed by the tune');
  [b, id] = find({}); b.act({ type: 'melody', value: 'loops' }); b.nextBar(); ok(!b.agents[id].phrase && b.uiState().melody === 'loops', 'LOOPS is one click away'); const r = Brain.reseed(b, 77); ok(r.gov.write === false, 'NEW SEED keeps the choice'); const q = Brain.restore(JSON.parse(JSON.stringify(b.serialize()))); ok(q.gov.write === false, 'and so does a saved session'); b.act({ type: 'melody', value: 'written' }); b.nextBar(); ok(!!b.agents[id].phrase || !b.agents[id].level, 'and WRITTEN again');
}
void toPattern; void voicings;
console.log(failed ? `${failed} FAILED` : 'WRITER OK'); process.exit(failed ? 1 : 0);
