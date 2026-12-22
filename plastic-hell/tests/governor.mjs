// BOTS: GOVERNED — who plays, who rests, what changes with the seed, and what the human holds. node tests/governor.mjs
import { Brain } from '../src/brain/brain.js';
import { PROFILES } from '../src/brain/governor.js';
let failed = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failed++; };
const AG = ['kick', 'snare', 'hat', 'bass', 'acid', 'riff', 'stab', 'noise', 'atmos', 'fx', 'lead']; const pc = (x) => `${(100 * x).toFixed(0)}%`;
const mk = (seed, o = {}) => new Brain({ seed, form: 'song', gov: 'governed', ...o });
function measure(gov, form, seeds = 12, bars = 260) {
  let N = 0, low = 0, many = 0, sound = 0; const part = {}, genre = {}; const loop = [0, 0]; let run = 0, longest = 0;
  for (let seed = 1; seed <= seeds; seed++) { const b = mk(seed, { gov, form }); let ring = 0; const h = [];
    for (let i = 0; i < bars; i++) { const p = b.nextBar(); N++; const ns = p.notes.filter((n) => n.ag !== 9); const v = new Set(ns.map((n) => AG[n.ag])); if (v.size <= 2) low++; if (v.size >= 6) many++; sound += ns.length;
      const quiet = !ns.length && ring <= i * 16 + 2; run = quiet ? run + 1 : 0; longest = Math.max(longest, run); for (const n of ns) ring = Math.max(ring, i * 16 + n.s + (n.l || 1));
      const t = b.director.section.part || p.section.type; (part[t] = part[t] || []).push(v.size); const g = b.director.section.genre; if (g) { const G = genre[g] = genre[g] || { n: 0, v: {}, notes: 0 }; G.n++; G.notes += ns.length; for (const x of v) G.v[x] = (G.v[x] || 0) + 1; }
      const hat = ns.filter((n) => n.ag === 2 && n.n !== 49).map((n) => n.s).join(); h.push([p.section.id, p.chord, hat]); const o = h[i - 4]; if (o && o[0] === p.section.id && o[1] === p.chord && hat && o[2]) { loop[1]++; if (o[2] === hat) loop[0]++; } } }
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length; return { low: low / N, many: many / N, notes: sound / N, part: Object.fromEntries(Object.entries(part).map(([k, v]) => [k, avg(v)])), genre, longest, loop: loop[0] / loop[1] };
}
// 1. taking away
const F = measure('free', 'song'), G = measure('governed', 'song'), L = measure('governed', 'flow');
ok(G.many < 0.01 && F.many > 0.2, `six or more voices at once: ${pc(F.many)} → ${pc(G.many)} of the bars`);
ok(G.low > 0.28 && G.low < 0.5, `two voices or fewer: ${pc(F.low)} → ${pc(G.low)}`);
ok(G.notes < F.notes * 0.75, `notes per bar: ${F.notes.toFixed(1)} → ${G.notes.toFixed(1)}`);
ok(G.part.CHORUS - G.part.VERSE > 1 && G.part.VERSE > G.part.BRIDGE, `voices: verse ${G.part.VERSE.toFixed(1)}, chorus ${G.part.CHORUS.toFixed(1)}, bridge ${G.part.BRIDGE.toFixed(1)} (before: ${F.part.VERSE.toFixed(1)}, ${F.part.CHORUS.toFixed(1)}, ${F.part.BRIDGE.toFixed(1)})`);
ok(G.longest <= 1 && L.longest <= 2, `silence is written, never an accident: at most ${G.longest} empty bar in a row (FLOW ${L.longest})`);
ok(G.loop > 0.55 && G.loop > F.loop + 0.2, `the hi-hat groove repeats: ${pc(F.loop)} → ${pc(G.loop)}`);
ok(L.many < 0.01 && L.low < 0.6, `FLOW form too: six voices ${pc(L.many)}, two or fewer ${pc(L.low)}`);
// 2. genre logic, enough songs to see them all
{
  const g = {}; for (let seed = 100; seed < 150; seed++) { const b = mk(seed, seed % 5 ? {} : { mix: { acid: 1 } }); for (let i = 0; i < 96; i++) { const p = b.nextBar(); const s = b.gov.s; if (s.part === 'INTRO') continue; const x = g[s.genre] = g[s.genre] || { n: 0, v: {}, c: 0, bpm: b.song.song.bpm }; const v = new Set(p.notes.map((n) => AG[n.ag])); x.n++; for (const k of v) x.v[k] = (x.v[k] || 0) + 1; if (s.M === 'acid' && v.has('acid') && v.has('bass') && s.genre === 'acid') x.c++; } }
  const at = (k, a) => (g[k] ? (g[k].v[a] || 0) / g[k].n : 0);
  ok(Object.keys(g).length >= 7, `genres heard in 50 seeds: ${Object.keys(g).join(', ')}`);
  ok(at('techno', 'snare') < 0.2 && at('disco', 'snare') > 0.6, `the snare is rare in techno (${pc(at('techno', 'snare'))}) and essential in disco (${pc(at('disco', 'snare'))})`);
  ok(at('downtempo', 'atmos') > at('techno', 'atmos') && at('downtempo', 'hat') < at('house', 'hat'), `downtempo has more pad and fewer hats than the club genres`);
  ok(Object.values(g).every((x) => x.c === 0), 'in an acid track the acid line and the bass never talk over each other');
  for (const [k, p] of Object.entries(PROFILES)) for (const [part, table] of Object.entries(p)) if (Array.isArray(table) && Array.isArray(table[0]) && part !== 'forms') for (const row of table) if (!row.every((x) => /^[KkHhSsBbMmCP]+$/.test(x))) ok(false, `score ${k} ${part} has a bad block: ${row}`);
}
// 3. a new seed changes the machine, not only the notes; it starts clean and the knobs move
{
  const vals = {}, moved = new Set(); const start = [];
  for (let seed = 1; seed <= 10; seed++) { const b = mk(seed); b.nextBar(); const p0 = Object.fromEntries(b.allParams().map((p) => [p.key, p.value])); for (const k in p0) (vals[k] = vals[k] || new Set()).add(p0[k]); start.push(p0); for (let i = 0; i < 90; i++) { b.nextBar(); for (const p of b.allParams()) if (p.key.startsWith('m.') && Math.abs(p.value - p0[p.key]) > 0.03) moved.add(p.key); } }
  const fixed = Object.keys(vals).filter((k) => vals[k].size === 1); ok(fixed.length < 40, `parameters equal for every seed: ${fixed.length} (it was 97)`);
  ok(start.every((p) => p['m.distortion'] <= 0.02 && p['m.masterDrive'] < 0.2), 'every seed starts with the distortion at zero');
  ok(['m.distortion', 'm.saturation', 'm.width', 'm.feedback', 'm.filter', 'm.resonance'].every((k) => moved.has(k)), `the bots turn the big knobs: ${[...moved].join(' ')}`);
}
// 4. the human comes first
{
  const b = mk(4); for (let i = 0; i < 20; i++) b.nextBar();
  b.act({ type: 'sound', key: 'width', value: 0.9 }); b.act({ type: 'mix', agent: 'stab', prop: 'vol', value: 0.2 }); b.act({ type: 'agent', agent: 'lead', prop: 'locked', value: true }); b.agents.lead.level = 2; let lead = 0, w = true;
  for (let i = 0; i < 60; i++) { const p = b.nextBar(); if (p.notes.some((n) => n.ag === 10)) lead++; if (b.sound.width !== 0.9) w = false; }
  ok(w, 'a knob you moved stays where you put it'); ok(lead > 20, `a voice you locked keeps playing (${lead} bars of 60)`); for (let i = 0; i < 160; i++) b.nextBar(); ok(b.mixer.stab.vol === 0.2, 'a fader you moved is yours, also in the next song');
  b.act({ type: 'sound', key: 'width', value: 0.9 }); for (let i = 0; i < 5; i++) b.nextBar(); const r = Brain.reseed(b, 99); for (let i = 0; i < 3; i++) r.nextBar(); ok(r.gov.on && r.sound.width === 0.9 && r.mixer.stab.vol === 0.2 && r.mixer.riff.dly !== b.mixer.riff.dly, 'NEW SEED keeps what you touched and changes the rest');
  const c = mk(4); c.nextBar(); c.act({ type: 'macro', key: 'density', value: 0 }); const d = mk(4); d.nextBar(); d.act({ type: 'macro', key: 'density', value: 1 }); let x = 0, y = 0; for (let i = 0; i < 80; i++) { x += new Set(c.nextBar().notes.map((n) => n.ag)).size; y += new Set(d.nextBar().notes.map((n) => n.ag)).size; } ok(y > x * 1.5, `the DENSITY knob is obeyed: ${(x / 80).toFixed(1)} voices at 0, ${(y / 80).toFixed(1)} at 100`);
}
// 5. saved, restored, switched
{
  const a = mk(7); for (let i = 0; i < 37; i++) a.nextBar(); const o = JSON.parse(JSON.stringify(a.serialize())); const b = Brain.restore(o); let same = 0; for (let i = 0; i < 60; i++) if (JSON.stringify(a.nextBar().notes) === JSON.stringify(b.nextBar().notes)) same++; ok(same === 60, `a restored session goes on with the same notes (${same}/60)`);
  delete o.gov; const old = Brain.restore(o); let good = true; try { for (let i = 0; i < 40; i++) old.nextBar(); } catch (e) { good = false; console.log(e); } ok(good && old.gov.on && old.gov.s, 'a session saved before the governor opens, and is governed from the next bar');
  const f = mk(9); for (let i = 0; i < 30; i++) f.nextBar(); f.act({ type: 'gov', value: 'free' }); const p = Object.fromEntries(f.allParams().map((q) => [q.key, q.value])); const z = Object.fromEntries(new Brain({ seed: 9, form: 'song' }).allParams().map((q) => [q.key, q.value]));
  const diff = Object.keys(z).filter((k) => /^m\.|\.(vol|pan|dsend|rsend|hp|lp)$/.test(k) && p[k] !== z[k]); ok(!f.gov.on && !diff.length, `FREE brings the fixed rig back ${diff.join(' ')}`); for (let i = 0; i < 20; i++) f.nextBar(); f.act({ type: 'gov', value: 'governed' }); for (let i = 0; i < 20; i++) f.nextBar(); ok(f.gov.on && f.gov.s, 'and GOVERNED again');
  for (const mode of ['autonomous', 'collaborative', 'manual', 'chaos']) for (const mix of [{ noise: 1 }, { acid: 1 }, { pop: 1 }, { industrial: 1 }]) { const q = mk(11, { mode, mix, drumNoise: true }); for (let i = 0; i < 60; i++) q.nextBar(); } ok(true, 'every mode and personality runs');
}
console.log(failed ? `${failed} FAILED` : 'GOVERNOR OK'); process.exit(failed ? 1 : 0);
