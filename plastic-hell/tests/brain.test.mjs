// Acceptance tests for the musical brain (pure JS, runs in Node): node plastic-hell/tests/brain.test.mjs
import { pitchRelation } from '../src/brain/theory.js';
import { Brain } from '../src/brain/brain.js';
import { AGENT_IDS } from '../src/brain/agents.js';
import { fingerprint, similarity, onsets } from '../src/brain/patterns.js';
import { MODES } from '../src/brain/theory.js';

let failed = 0; const results = [];
const check = (name, cond, info = '') => { results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? `  — ${info}` : ''}`); if (!cond) failed++; };
const run = (b, n) => { const plans = []; for (let i = 0; i < n; i++) plans.push(b.nextBar()); return plans; };
const barsFor = (min, bpm = 122) => Math.round((min * bpm) / 4);

// ---------------------------------------------------------------- TEST A — MUSICAL MEMORY
{
  const b = new Brain({ seed: 101 });
  run(b, barsFor(20));
  const hist = b.memory.history.map((e) => e.msg);
  const recalls = hist.filter((m) => /Recalling/.test(m));
  const lineage = [...b.memory.motifs.values()].filter((m) => m.parent && b.memory.motifs.get(m.parent));
  const themeReturns = hist.filter((m) => /theme/i.test(m));
  check('A memory: old motifs are recalled across minutes', recalls.length >= 1, `${recalls.length} recalls, e.g. "${recalls[0] || ''}"`);
  check('A memory: motifs are transformed (lineage parent→child)', lineage.length >= 10, `${lineage.length} motifs with living parents`);
  check('A memory: act themes return in drops/releases', themeReturns.length >= 2, `${themeReturns.length} theme returns`);
}

// ---------------------------------------------------------------- TEST B — AGENT INTERDEPENDENCE
{
  const b = new Brain({ seed: 202 });
  let tries = 0; do { b.nextBar(); tries++; } while (!(b.agents.bass.playing && b.agents.kick.playing && b.director.section.type !== 'BREAKDOWN') && tries < 400);
  b.agents.bass.relation = 'avoid';
  b.agents.bass.locked = true; // keep the bass pattern itself fixed: any change must come from listening
  b.nextBar();
  const before = b.lastBarNotes.bass.map((n) => n.s);
  const newKick = [0, 2, 6, 10, 14, 15];
  b.act({ type: 'pattern', agent: 'kick', pattern: { len: 16, lanes: { kick: Array.from({ length: 16 }, (_, i) => (newKick.includes(i) ? { v: 1, p: 1, r: 1 } : null)) } } });
  const r = b.rerender('kick');
  const after = r.notes.filter((n) => n.ag === 3).map((n) => n.s);
  const kickNow = r.notes.filter((n) => n.ag === 0).map((n) => n.s);
  const collisions = after.filter((s) => kickNow.includes(s)).length;
  check('B interdependence: bass re-aligns when the kick changes', JSON.stringify(before) !== JSON.stringify(after), `bass ${before.join(',')} → ${after.join(',')}`);
  check('B interdependence: AVOID bass dodges the new kick transients', collisions <= 1, `${collisions} collisions with kick ${kickNow.join(',')}`);
  b.agents.bass.relation = 'follow'; const r2 = b.rerender('kick'); const follow = r2.notes.filter((n) => n.ag === 3).map((n) => n.s);
  check('B interdependence: FOLLOW bass locks onto the kick', kickNow.filter((s) => follow.some((f) => f >= s && f - s <= 0.25)).length >= kickNow.length - 1, /* a TIGHT bass speaks a hair (≤ 1/4 step) after the kick: that is still locked onto it */ `follow ${follow.join(',')}`);
}

// ---------------------------------------------------------------- TEST C — LONG-FORM DEVELOPMENT (30 min)
{
  const b = new Brain({ seed: 303 });
  const n = barsFor(30); const plans = run(b, n);
  const secs = plans.filter((p) => p.section.barInSection === 0);
  const types = new Set(secs.map((p) => p.section.type));
  const structural = new Set(); let maxStale = 0;
  for (let i = 0; i < n; i++) { if (i % 16 === 0) structural.add(plans[i].notes.map((x) => `${x.ag}:${Math.round(x.s * 4)}:${x.n}`).join(',')); }
  for (let i = 0; i < 5; i++) b.nextBar(), (maxStale = Math.max(maxStale, b.staleBars));
  const keys = b.memory.keys.length; const acts = b.intel.acts;
  check('C long-form: many sections over 30 minutes', secs.length >= 18, `${secs.length} sections, ${types.size} types: ${[...types].join(' ')}`);
  check('C long-form: never an unchanged loop (16-bar snapshots all different)', structural.size >= Math.floor(n / 16) * 0.9, `${structural.size}/${Math.floor(n / 16)} unique`);
  check('C long-form: multiple acts and harmonic journeys', acts >= 4 && keys >= 1, `${acts} acts, ${keys} key changes`);
  const hist = b.memory.sections; const tooStatic = hist.filter((s) => s.len > 48).length;
  check('C long-form: sections stay in proportion (no endless sections)', tooStatic === 0, `${tooStatic} sections > 48 bars`);
}

// ---------------------------------------------------------------- TEST D — HUMAN CONTAMINATION
for (const policy of ['temporary', 'persistent', 'learned']) {
  const b = new Brain({ seed: 404, policy });
  run(b, 40);
  const id = 'bass'; b.agents.bass.level = 2;
  const cell = { d: 4, o: 1, c: 0, l: 1, v: 1, p: 1, a: false, s: false };
  const tBefore = { ...b.memory.identity.tendencies };
  b.act({ type: 'step', agent: id, lane: 'n', step: 1, cell }); b.act({ type: 'step', agent: id, lane: 'n', step: 5, cell }); b.act({ type: 'step', agent: id, lane: 'n', step: 9, cell });
  const userFp = fingerprint(b.agents.bass.pattern); const motif = b.memory.getMotif(b.agents.bass.motifId);
  const detected = b.memory.history.some((e) => /Human contaminated BASS/.test(e.msg));
  const until = b.agents.bass.userTouch.until; const span = until - b.bar;
  let kept = true; for (let i = 0; i < Math.min(span - 1, 24); i++) { b.nextBar(); if (fingerprint(b.agents.bass.pattern) !== userFp) kept = false; }
  check(`D contamination [${policy}]: brain detects the bass intervention`, detected && motif.origin !== 'brain', `motif ${motif.id} origin ${motif.origin}`);
  check(`D contamination [${policy}]: user material is protected during its window`, kept, `window ${span} bars`);
  if (policy === 'temporary') check('D contamination [temporary]: protection ends with the section', until === b.director.section.start + b.director.section.len || until <= b.bar + 64, `until bar ${until}`);
  if (policy !== 'temporary') check(`D contamination [${policy}]: becomes a protected motif of the composition`, motif.protected === true);
  if (policy === 'learned') check('D contamination [learned]: enters the identity vocabulary & shifts tendencies', b.memory.identity.vocabulary.includes(motif.id) && JSON.stringify(tBefore) !== JSON.stringify(b.memory.identity.tendencies));
}
{ // harmonic + drums contamination
  const b = new Brain({ seed: 405 }); run(b, 30);
  b.act({ type: 'chord', deg: 5, bars: 4 });
  const p = run(b, 3); const forced = p.every((x) => x.chord.toUpperCase().startsWith('VI'));
  check('D contamination: forced harmony is obeyed by the brain', forced, p.map((x) => x.chord).join(' '));
}

// ---------------------------------------------------------------- TEST E — PERSONALITY
{
  const stats = {};
  for (const id of ['destroyer', 'acid', 'noise', 'pop']) {
    const b = new Brain({ seed: 505, mix: { [id]: 1 } }); const plans = run(b, barsFor(20));
    const secs = plans.filter((p) => p.section.barInSection === 0);
    const acidBars = plans.filter((p) => p.notes.some((n) => n.ag === 4)).length / plans.length;
    const noiseNotes = plans.reduce((s, p) => s + p.notes.filter((n) => n.ag === 7).length, 0) / plans.length;
    const leadBars = plans.filter((p) => p.notes.some((n) => n.ag === 10)).length / plans.length;
    const burst = secs.filter((p) => p.section.type === 'BURST').length; const avgLen = plans.length / secs.length;
    stats[id] = { bpm: plans.reduce((s, p) => s + p.bpm, 0) / plans.length, acidBars, noiseNotes, leadBars, burst, avgLen, modes: b.key.mode };
  }
  const f = (x) => x.toFixed(2);
  check('E personality: ACID PSYCHOSIS foregrounds the acid engine', stats.acid.acidBars > stats.destroyer.acidBars + 0.1, `acid ${f(stats.acid.acidBars)} vs destroyer ${f(stats.destroyer.acidBars)}`);
  check('E personality: TOTAL NOISE is noisier, faster and more abrupt', stats.noise.noiseNotes > stats.destroyer.noiseNotes && stats.noise.bpm > stats.destroyer.bpm && stats.noise.avgLen < stats.acid.avgLen, `noise/bar ${f(stats.noise.noiseNotes)} vs ${f(stats.destroyer.noiseNotes)}, bpm ${f(stats.noise.bpm)} vs ${f(stats.destroyer.bpm)}, section len ${f(stats.noise.avgLen)} vs acid ${f(stats.acid.avgLen)}`);
  check('E personality: BROKEN POP leans on hooks (lead)', stats.pop.leadBars > stats.noise.leadBars, `lead ${f(stats.pop.leadBars)} vs noise ${f(stats.noise.leadBars)}`);
}

// ---------------------------------------------------------------- TEST F — MUTATION
{
  const b = new Brain({ seed: 606 }); run(b, 60);
  const riff = b.agents.riff; riff.level = 2; if (!riff.pattern) riff.ensurePattern(b.rng, b.contextForBar(), b);
  riff.locked = false; riff.frozen = false; riff.userTouch = null;
  const base = JSON.parse(JSON.stringify(riff.pattern));
  const sims = {};
  for (const I of [0.15, 0.95]) {
    let s = 0; const N = 12;
    for (let k = 0; k < N; k++) { b.agents.riff.pattern = JSON.parse(JSON.stringify(base)); b.act({ type: 'mutate', target: 'riff', mtype: 'harmonic', intensity: I }); s += similarity(base, b.agents.riff.pattern); }
    sims[I] = s / N;
  }
  check('F mutation: intensity scales the transformation', sims[0.15] > sims[0.95], `similarity low ${sims[0.15].toFixed(2)} vs high ${sims[0.95].toFixed(2)}`);
  b.agents.riff.pattern = JSON.parse(JSON.stringify(base));
  const fpBefore = fingerprint(b.agents.riff.pattern);
  b.act({ type: 'mutate', target: 'riff', mtype: 'rhythmic', intensity: 0.9 });
  const changed = fingerprint(b.agents.riff.pattern) !== fpBefore;
  b.act({ type: 'undo' });
  check('F mutation: reversible via UNDO', changed && fingerprint(b.agents.riff.pattern) === fpBefore);
  const kick = b.agents.kick; kick.locked = false; kick.userTouch = null; kick.style = 'four';
  kick.pattern = { len: 16, lanes: { kick: Array.from({ length: 16 }, (_, i) => (i % 4 === 0 ? { v: 1, p: 1, r: 1 } : null)) } };
  b.act({ type: 'mutate', target: 'kick', mtype: 'density', intensity: 0.3 });
  check('F mutation: context-aware — a light kick mutation keeps the four-on-the-floor', [0, 4, 8, 12].every((s) => kick.pattern.lanes.kick[s]));
  const scale = MODES[b.key.mode].map((x) => (x + b.key.root) % 12); let mel = [];
  for (let k = 0; k < 64 && mel.length < 16; k++) mel = mel.concat(run(b, 1).flatMap((x) => x.notes.filter((n) => [3, 5, 6, 10].includes(n.ag)))); // PH-2001: a sparse section may have no melody for a while — measure once there are notes
  const inScale = mel.filter((n) => scale.includes(((n.n % 12) + 12) % 12)).length / Math.max(1, mel.length);
  check('F mutation: mutated material stays harmonically coherent', inScale > 0.85, `${(inScale * 100).toFixed(0)}% of bass/riff/stab/lead notes in scale`);
}

// ---------------------------------------------------------------- TEST G — RECOVERY (save / close / reopen)
{
  const b = new Brain({ seed: 707 }); run(b, 300);
  b.act({ type: 'snapshot', label: 'test moment' });
  const json = JSON.parse(JSON.stringify(b.serialize()));
  const a1 = run(b, 24).map((p) => JSON.stringify(p.notes) + p.section.type);
  const r = Brain.restore(json);
  const a2 = run(r, 24).map((p) => JSON.stringify(p.notes) + p.section.type);
  const same = a1.filter((x, i) => x === a2[i]).length;
  check('G recovery: restored session continues identically (deterministic)', same === a1.length, `${same}/${a1.length} bars identical`);
  const fresh = Brain.restore(json);
  check('G recovery: identity, motifs, snapshots, arrangement survive', fresh.memory.motifs.size === json.memory.motifs.length && fresh.memory.identity.name === b.memory.identity.name && r.snapshots.length === 1 && r.memory.sections.length > 5, `${r.memory.motifs.size} motifs, ${r.memory.sections.length} sections, snapshot "${r.snapshots[0].label}"`);
}

// ---------------------------------------------------------------- TEST H — CONTINUOUS PERFORMANCE (4 hours of decisions)
{
  const b = new Brain({ seed: 808 }); const n = barsFor(240); const t0 = Date.now();
  let maxMs = 0;
  for (let i = 0; i < n; i++) { const t = performance.now(); b.nextBar(); if (i % 500 === 0) b.act({ type: 'mutate', target: 'all', mtype: 'chaos', intensity: 0.5 }); maxMs = Math.max(maxMs, performance.now() - t); }
  const ms = Date.now() - t0; const size = JSON.stringify(b.serialize()).length;
  check('H continuous: 4 h of bars, bounded memory', b.memory.motifs.size <= 160 && b.memory.history.length <= 1500 && size < 2_000_000, `${n} bars in ${ms} ms, motifs ${b.memory.motifs.size}, history ${b.memory.history.length}, state ${(size / 1024).toFixed(0)} KB`);
  check('H continuous: every bar decided far faster than real time', maxMs < 40, `worst bar ${maxMs.toFixed(1)} ms (a bar lasts ~1970 ms)`);
}

// ---------------- v3: anti-formula, conflicts, noise roles, motif evolution, human co-composition
{
  const stats = { strategies: new Set(), recipes: new Set(), b2d: 0, builds: 0, conflicts: 0, outcomes: new Set(), roles: new Set(), states: new Set(), longform: 0 };
  for (const seed of [23, 5, 777]) {
    const b = new Brain({ seed }); let last = null, prev = null;
    for (let i = 0; i < 900; i++) { const p = b.nextBar(); const s = b.director.section; if (s.id !== last) { last = s.id; if (s.anti) stats.strategies.add(s.anti); if (prev === 'BUILD') { stats.builds++; if (s.type === 'DROP') stats.b2d++; } prev = s.type; } for (const e of p.log) { if (e.kind === 'longform') stats.longform++; const m = /role ([A-Z]+)/.exec(e.msg); if (e.kind === 'noise' && m) stats.roles.add(m[1]); } }
    for (const r of b.anti.recipes) stats.recipes.add(r); stats.conflicts += b.conflicts.history.length; for (const c of b.conflicts.history) stats.outcomes.add(c.outcome.split(' ')[0]);
    for (const t of b.obsession.themes) stats.states.add(t.state || 'theme');
    for (const e of b.memory.history.filter((x) => x.kind === 'obsession')) { const m = /is now ([A-Z]+)|goes (DORMANT)|is (REBORN)|becomes a (theme)/.exec(e.msg); if (m) stats.states.add((m[1] || m[2] || m[3] || m[4]).toLowerCase()); } // states traversed during the run, not only at the end
  }
  check('I anti-formula: several distinct structural strategies in 30 min', stats.strategies.size >= 4, [...stats.strategies].join(', '));
  check('I anti-formula: releases prepared in several different ways', stats.recipes.size >= 5, [...stats.recipes].join(', '));
  check('I anti-formula: BUILD does not always lead to DROP', stats.builds > 0 && stats.b2d / stats.builds < 0.8, `${stats.b2d}/${stats.builds} builds dropped`);
  check('I long-form: the monotony monitor intervenes', stats.longform >= 3, `${stats.longform} responses over 3 × 900 bars`);
  check('J conflicts: multi-bar conflicts with different outcomes', stats.conflicts >= 6 && stats.outcomes.size >= 2, `${stats.conflicts} stories · outcomes ${[...stats.outcomes].join(', ')}`);
  check('K noise: at least four compositional roles', stats.roles.size >= 4, [...stats.roles].join(', '));
  check('L evolution: themes move through evolutionary states', stats.states.size >= 3, [...stats.states].join(', '));
}
{
  const b = new Brain({ seed: 31, policy: 'persistent' }); for (let i = 0; i < 40; i++) b.nextBar(); // PERSIST is no longer the default (TEMP is): this checks that PERSIST still keeps a human idea alive
  const before = b.agents.bass.pattern; const p = JSON.parse(JSON.stringify(before)); const lane = p.lanes.n; const s0 = lane.findIndex((c, i) => !c && i % 2 === 1); if (s0 >= 0) lane[s0] = { d: 4, o: 0, c: 0, l: 1, v: 0.9, p: 1 };
  b.act({ type: 'pattern', agent: 'bass', pattern: p });
  const hm = b.agents.bass.motifId; const snap = b.snapshots.find((x) => x.auto);
  for (let i = 0; i < 700; i++) b.nextBar();
  const rep = b.humanMotifs(); const mine = rep.find((x) => x.id === hm);
  check('M human: intervention classified and preceded by a restorable snapshot', b.humanLog[0] && b.humanLog[0].cls === 'PERSISTENT' && !!snap, `${b.humanLog[0] && b.humanLog[0].cls} · ${snap && snap.id}`);
  check('M human: the human motif survives 700 bars of autonomous evolution', !!mine && !!b.memory.getMotif(hm) && b.memory.getMotif(hm).protected, mine ? `${hm} alive · ${mine.derived.length} derived · heard ${mine.heardBars} bars` : 'lost');
  check('M human: the machine responded to it', b.humanLog[0].responses.length > 0, `${b.humanLog[0].responses.length} responses`);
}

// ---------------- v4 phase 1: sonic identity (checked on the actual notes / automation the brain emits)
{
  const acidBars = {}; const funcs = new Set(); let heldBars = 0, heldStable = 0, timbreMoves = 0, secondary = 0, answers = 0, tightOk = 0, tightN = 0, roles = new Set(), stabModes = new Set(), leadClash = 0;
  for (const [seed, mix] of [[23, { destroyer: 1 }], [5, { destroyer: 1 }], [23, { acid: 1 }], [23, { pop: 1 }]]) {
    const b = new Brain({ seed, mix }); const key = Object.keys(mix)[0]; acidBars[key] = acidBars[key] || [0, 0]; let prevFp = null;
    for (let i = 0; i < 600; i++) {
      const p = b.nextBar(); const A = b.agents; const sec = b.director.section;
      acidBars[key][1]++; if (p.notes.some((n) => n.ag === 4)) { acidBars[key][0]++; funcs.add(A.acid.func); }
      if (key !== 'destroyer') continue;
      if (b.riffHold && b.riffHold.until > p.bar && A.riff.playing) { heldBars++; const fp = JSON.stringify(A.riff.pattern.lanes.n); if (fp === prevFp) heldStable++; prevFp = fp; } else prevFp = null;
      timbreMoves += p.log.filter((e) => e.kind === 'riff' && /keeps/.test(e.msg)).length; secondary += p.log.filter((e) => /Secondary riff/.test(e.msg)).length; answers += p.log.filter((e) => /answers every fourth bar/.test(e.msg)).length;
      if (A.bass.env === 'tight') { const kicks = p.notes.filter((n) => n.ag === 0).map((n) => n.s); for (const n of p.notes.filter((x) => x.ag === 3)) { tightN++; const nk = kicks.filter((k) => k > n.s).sort((x, y) => x - y)[0]; if (!kicks.includes(n.s) && (nk === undefined || n.s + n.l <= nk)) tightOk++; } }
      for (const e of p.log) { const m = /role ([A-Z]+)/.exec(e.msg); if (e.kind === 'noise' && m) roles.add(m[1]); }
      stabModes.add(A.stab.mode); if (sec.orch && sec.orch.levels.riff === 2 && sec.orch.levels.lead === 2 && !['BREAKDOWN', 'RELEASE', 'DEVELOPMENT', 'VALLEY'].includes(sec.type)) leadClash++;
    }
  }
  const pct = (k) => acidBars[k][0] / acidBars[k][1];
  check('N acid: three distinct musical functions are used', ['groove', 'response', 'breakdown'].every((f) => funcs.has(f)), [...funcs].join(', '));
  check('N acid: presence follows personality (acid > destroyer > pop) and is real in destroyer', pct('acid') > pct('destroyer') && pct('destroyer') > pct('pop') && pct('destroyer') >= 0.08, /* PH-2001: fewer simultaneous voices — was ≥0.35; then ≥0.25; pad/bass/drums balance (user: "troppo acid"): acid is a colour in destroyer, ≥0.08 */ `acid ${Math.round(pct('acid') * 100)}% · destroyer ${Math.round(pct('destroyer') * 100)}% · pop ${Math.round(pct('pop') * 100)}% of bars`);
  check('N riff: the held main riff keeps its notes while its sound moves', heldBars > 40 && heldStable / heldBars > 0.85 && timbreMoves >= 5, `${heldStable}/${heldBars} held bars unchanged · ${timbreMoves} timbral moves`);
  check('N riff: a secondary riff answers the main riff', secondary >= 1 && answers >= 1, `${secondary} secondary riffs · ${answers} sections with answers`);
  check('N kick/bass: in tight sections the bass never starts on a kick and stops before the next one', tightN > 50 && tightOk / tightN > 0.95, `${tightOk}/${tightN} bass notes`);
  check('N noise: new roles (harmonic / feedback / contour) appear', ['HARMONIC', 'FEEDBACK', 'CONTOUR'].filter((r) => roles.has(r)).length >= 1, /* noise is now exceptional (pad/bass/drums balance): at least one of the new roles in destroyer */ [...roles].join(', '));
  check('N stabs: several articulation modes', stabModes.size >= 3, [...stabModes].join(', '));
  check('N lead: never leads against a leading riff outside breakdown/release/development/valley', leadClash === 0, `${leadClash} clashing bars`);
}

// ---------------- v4 phase 2: OBSESSION acceptance — inspects actual notes and motif relationships, not labels
{
  const riff = () => { const n = new Array(16).fill(null); const put = (st, d, o, l, ac) => { n[st] = { d, o, c: 0, l, v: 0.95, p: 1, a: ac, s: false }; }; put(0, 0, 0, 2, true); put(3, 4, 0, 1, false); put(6, 0, 1, 1, true); put(10, 6, 0, 1, false); put(11, 4, 0, 1, false); put(14, 2, 0, 2, true); return { len: 16, lanes: { n }, follow: 'chord' }; };
  const b = new Brain({ seed: 21, policy: 'persistent' }); for (let i = 0; i < 24; i++) b.nextBar(); // the obsession of a PERSISTENT human idea (TEMP is now the default)
  b.act({ type: 'pattern', agent: 'riff', pattern: riff() }); const hm = b.agents.riff.motifId; const hmMotif = b.memory.getMotif(hm);
  const IDX = { kick: 0, snare: 1, hat: 2, bass: 3, acid: 4, riff: 5, stab: 6, noise: 7, atmos: 8, fx: 9, lead: 10 };
  const secs = new Set(), adopters = new Set(); let obsessedBars = 0, influencePlayed = 0, rhythmBars = 0, sawFading = false, sawDormant = false, rebornPlayed = 0; let t = null; let afterDormant = false;
  const themeOn = new Set(riff().lanes.n.map((c, i) => (c ? i : -1)).filter((i) => i >= 0));
  for (let i = 0; i < 1500; i++) {
    const p = b.nextBar(); t = b.obsession.themes.find((x) => x.motifId === hm) || t; if (!t) continue;
    const fam = new Set([t.motifId, ...t.variations, ...(t.fam || [])]);
    for (const [ag, k] of Object.entries(IDX)) { const a = b.agents[ag]; if (!a.motifId || !fam.has(a.motifId)) continue; if (!p.notes.some((n) => n.ag === k)) continue; secs.add(b.director.section.id); if (ag !== 'riff') adopters.add(ag); if (afterDormant) rebornPlayed++; }
    if (t.state === 'obsessed') {
      obsessedBars++;
      for (const inf of t.influence.filter((x) => x.motif)) { const a = b.agents[inf.agent]; if (a && a.motifId === inf.motif && p.notes.some((n) => n.ag === IDX[inf.agent])) influencePlayed++; }
      const bassOn = p.notes.filter((n) => n.ag === 3).map((n) => Math.floor(n.s)); if (bassOn.length >= 3 && bassOn.filter((s) => themeOn.has(s)).length / bassOn.length >= 0.7) rhythmBars++;
    }
    if (t.state === 'fading') sawFading = true; if (t.state === 'dormant') { sawDormant = true; afterDormant = true; }
  }
  check('O obsession: 1 a recognisable human motif is introduced', !!hmMotif && hmMotif.origin === 'user', `${hm} (${hmMotif && hmMotif.origin})`);
  check('O obsession: 2 it becomes a theme', !!t, t ? `${t.name}` : 'never promoted');
  check('O obsession: 3 its family is heard in many sections (actual notes)', secs.size >= 3, `${secs.size} sections`);
  check('O obsession: 4 several other agents adopt it (actual notes from family motifs)', adopters.size >= 2, [...adopters].join(', '));
  check('O obsession: 5 it reaches OBSESSED', obsessedBars > 0, `${obsessedBars} obsessed bars · ${t ? t.obsessions || 0 : 0} obsession(s)`);
  check('O obsession: 6 the obsession changes other agents\' material (adopted motifs actually played)', influencePlayed >= 8, `${influencePlayed} agent-bars played adopted material · ${rhythmBars} bass bars on the theme's rhythm`);
  check('O obsession: 7 it fades and goes dormant (kept, not erased)', sawFading && sawDormant && !!b.memory.getMotif(hm), `fading ${sawFading} · dormant ${sawDormant} · motif kept ${!!b.memory.getMotif(hm)}`);
  const rebornVar = t ? (t.history || []).filter((h) => h.how === 'reborn').length : 0;
  check('O obsession: 8 after sleeping it is reborn in a transformed form, and heard', !!t && (t.reborn || 0) > 0 && rebornVar > 0 && rebornPlayed > 0, `reborn ${t ? t.reborn || 0 : 0} · ${rebornPlayed} agent-bars of its family after sleeping`);
}
{ // live-like statistics: obsession is an event, not a habit, and it appears in every long run
  let runs = 0, total = 0; for (const seed of [23, 5, 777]) { const b = new Brain({ seed }); let n = 0; for (let i = 0; i < 900; i++) { const p = b.nextBar(); n += p.log.filter((e) => /is now OBSESSED/.test(e.msg)).length; } if (n) runs++; total += n; }
  check('O obsession: occurs in every 30-minute run, a few times (not a habit)', runs === 3 && total / 3 <= 5, `${total} obsessions over 3 × 900 bars`);
}

// ---------------- v4 phase 3: AGENT AUTONOMY — intentions, negotiation, and their audible consequences (checked on notes)
{
  const r = { riffKeep: 0, riffKeepStable: 0, bassChange: 0, bassChangeReal: 0, acidTension: 0, acidChromatic: 0, interrupts: 0, interruptsReal: 0, stabAnswer: 0, stabAnswerReal: 0, decisions: new Set(), releaseRefusals: 0 };
  for (const [seed, drumNoise, mix] of [[23, false], [5, false], [777, false], [5, true], [5, true, { noise: 1 }]]) {
    // the noise interruption is a DRUM NOISE behaviour (optional since the clean-kit update): one extra run has the option ON,
    // with the NOISE personality (since the pad/bass/drums balance, noise is exceptional elsewhere)
    const b = new Brain({ seed, drumNoise, ...(mix ? { mix } : {}) }); const plans = []; let watch = [];
    for (let i = 0; i < 900; i++) {
      const p = b.nextBar(); plans.push(p); const A = b.agents;
      for (const e of p.log) {
        if (e.kind !== 'negotiation') continue;
        if (/interrupts the bar/.test(e.msg)) { r.interrupts++; const late = p.notes.filter((n) => [0, 1, 2].includes(n.ag) && n.s >= 12).length; const chop = p.notes.some((n) => n.ag === 7 && n.n === 65 && n.s === 12); if (late === 0 && chop) r.interruptsReal++; }
        for (const d of ['ACCEPTED · CONFLICT ALLOWED', 'COMBINED', 'DELAYED', 'REJECTED', 'ACCEPTED · TEMPORARY DOMINANCE', 'ACCEPTED']) if (e.msg.includes(`→ ${d}`)) { r.decisions.add(d); break; }
        if ((/a release wants coherence/.test(e.msg) || (/not in the plan/.test(e.msg) && ['DROP', 'RELEASE'].includes(b.director.section.type))) && /REJECTED|DELAYED/.test(e.msg)) r.releaseRefusals++; // PH-2001: release protection moved into the composition plan
        if (/^RIFF proposes PRESERVE_CURRENT_MOTIF .*→ ACCEPTED/.test(e.msg)) { r.riffKeep++; watch.push({ k: 'riff', until: p.bar + 8, fp: JSON.stringify(A.riff.pattern && A.riff.pattern.lanes.n), ok: true }); }
        if (/^BASS proposes (CREATE_COUNTER_RHYTHM|INTRODUCE_NEW_PATTERN|DEVELOP_MOTIF) .*→ (ACCEPTED|COMBINED)/.test(e.msg)) { r.bassChange++; const before = plans.slice(-3, -1).flatMap((x) => x.notes.filter((n) => n.ag === 3).map((n) => Math.floor(n.s))); watch.push({ k: 'bass', until: p.bar + 2, before: new Set(before) }); }
        if (/^ACID proposes INCREASE_TENSION .*→ (ACCEPTED|COMBINED)/.test(e.msg)) { r.acidTension++; watch.push({ k: 'acid', until: p.bar + 8, out: 0 }); }
        if (/^CHORDS proposes ANSWER_ANOTHER_AGENT .*→ (ACCEPTED|COMBINED)/.test(e.msg)) { r.stabAnswer++; watch.push({ k: 'stab', until: p.bar + 4, hits: 0, clash: 0 }); }
      }
      for (const w of watch) {
        if (w.k === 'riff' && A.riff.pattern && JSON.stringify(A.riff.pattern.lanes.n) !== w.fp && !(A.riff.motifId && b.memory.getMotif(A.riff.motifId) && b.memory.getMotif(A.riff.motifId).origin === 'user')) w.ok = false;
        if (w.k === 'acid') for (const n of p.notes.filter((x) => x.ag === 4)) if (pitchRelation(b.lastCtx.key, b.lastCtx.chord, n.n) === 'chromatic') w.out++;
        if (w.k === 'stab') { const riffOn = new Set(p.notes.filter((x) => x.ag === 5).map((x) => Math.floor(x.s))); for (const n of p.notes.filter((x) => x.ag === 6)) { w.hits++; if (riffOn.has(Math.floor(n.s))) w.clash++; } }
        if (w.k === 'bass' && p.bar === w.until) { const after = new Set(p.notes.filter((n) => n.ag === 3).map((n) => Math.floor(n.s))); if ([...after].some((s) => !w.before.has(s)) || [...w.before].some((s) => !after.has(s))) r.bassChangeReal++; }
      }
      for (const w of watch.filter((x) => x.until <= p.bar)) { if (w.k === 'riff') { r.riffKeepStable += w.ok ? 1 : 0; } if (w.k === 'acid' && w.out > 0) r.acidChromatic++; if (w.k === 'stab' && w.hits && w.clash / w.hits < 0.35) r.stabAnswerReal++; }
      watch = watch.filter((x) => x.until > p.bar);
    }
  }
  check('P autonomy: the riff negotiates to preserve its motif, and its notes really stay', r.riffKeep >= 5 && r.riffKeepStable / Math.max(1, r.riffKeep) > 0.8, `${r.riffKeepStable}/${r.riffKeep} preserved motifs unchanged for 8 bars`);
  check('P autonomy: the bass independently changes its rhythm (onsets actually change)', r.bassChange >= 3 && r.bassChangeReal >= 2, `${r.bassChangeReal}/${r.bassChange} accepted bass moves changed its onsets`);
  check('P autonomy: the acid introduces harmonic tension (chromatic notes actually played)', r.acidTension >= 2 && r.acidChromatic >= 1, `${r.acidChromatic}/${r.acidTension} accepted tension moves produced chromatic acid notes`);
  check('P autonomy: the noise interrupts the arrangement (drums really cut + chop)', r.interrupts >= 1 && r.interruptsReal === r.interrupts, /* PH-2001: noise must be exceptional (directive §6), so ≥1 instead of ≥3; every interruption must still be verified */ `${r.interruptsReal}/${r.interrupts} interruptions verified in the notes`);
  check('P autonomy: the stabs respond to the riff (mostly in its gaps)', r.stabAnswer >= 3 && r.stabAnswerReal >= 2, `${r.stabAnswerReal}/${r.stabAnswer} answers mostly outside the riff's onsets`);
  check('P autonomy: the director accepts, rejects, delays, combines / allows conflicts, and protects releases', ['ACCEPTED', 'REJECTED', 'DELAYED'].every((d) => r.decisions.has(d)) && (r.decisions.has('COMBINED') || r.decisions.has('ACCEPTED · CONFLICT ALLOWED')) && r.releaseRefusals > 0, `${[...r.decisions].join(', ')} · ${r.releaseRefusals} refusals to protect a release`);
}

// ---------------- v4 phase 4: COMPOSITIONAL INTELLIGENCE — drop entries, negative space, micro→section, openings (checked on notes)
{
  const r = { drops: 0, afterBuild: 0, entries: new Set(), silenceOk: 0, silenceN: 0, abruptOk: 0, abruptN: 0, isoBars: 0, isoOk: 0, pauseN: 0, pauseOk: 0, grown: 0, grownFg: 0, unstableN: 0, unstableChanges: 0 };
  // 10 seeds (was 6): rare drop entries (abrupt ≈ 1 in 30 drops) need a larger sample to be checked at all; thresholds unchanged
  for (const seed of [23, 5, 777, 4242, 31337, 99739281, 1, 2, 3, 4]) {
    const b = new Brain({ seed }); const plans = []; let last = null, prev = null; let pauseAt = null;
    for (let i = 0; i < 900; i++) {
      const p = b.nextBar(); plans.push(p); const s = b.director.section;
      if (s.id !== last) {
        if (s.type === 'DROP') { r.drops++; if (prev === 'BUILD') r.afterBuild++; if (s.entry) r.entries.add(s.entry); else r.entries.add('prepared');
          const before = plans[plans.length - 2];
          if (s.entry === 'afterSilence' && before) { r.silenceN++; if (before.notes.filter((n) => n.ag !== 9).every((n) => n.s < 1)) r.silenceOk++; }
          if (s.entry === 'abrupt') { r.abruptN++; const prep = plans.slice(-9, -1).some((x) => x.log.some((e) => /Preparing the/.test(e.msg))); const imp = p.notes.some((n) => n.ag === 9 && n.n === 72 && n.s === 0); if (!prep && !imp) r.abruptOk++; } }
        if (s.fgHint) { r.grown++; if (s.orch && s.orch.fg[0] === s.fgHint) r.grownFg++; }
        last = s.id; prev = s.type;
      }
      if (s.isolated && p.section.barInSection > 0) { r.isoBars++; const who = new Set(p.notes.filter((n) => n.ag !== 9).map((n) => n.ag)); if (who.size <= 1) r.isoOk++; }
      if (pauseAt !== null && p.bar === pauseAt + 1) { r.pauseN++; const quiet = plans[plans.length - 2].notes.filter((n) => n.ag !== 9).every((n) => n.s < 2); const impact = p.notes.some((n) => (n.ag === 9 && n.n === 72 && n.s === 0) || (n.ag === 2 && n.n === 49 && n.s === 0)); if (quiet && impact) r.pauseOk++; pauseAt = null; }
      if (p.log.some((e) => /An unresolved pause/.test(e.msg))) pauseAt = p.bar;
      if ((b.unstableUntil || 0) > p.bar && plans.length > 1) { r.unstableN++; if (plans[plans.length - 2].chord !== p.chord) r.unstableChanges++; }
    }
  }
  check('Q drops: entered in several ways, BUILD is no longer mandatory', r.entries.size >= 4 && r.afterBuild / r.drops < 0.75, `${[...r.entries].join(', ')} · ${r.afterBuild}/${r.drops} drops after a BUILD`);
  check('Q drops: "after silence" really has a silent bar before it', r.silenceN >= 1 && r.silenceOk === r.silenceN, `${r.silenceOk}/${r.silenceN}`);
  check('Q drops: an abrupt drop really comes with no preparation and no impact', r.abruptN >= 1 && r.abruptOk === r.abruptN, `${r.abruptOk}/${r.abruptN}`);
  check('Q negative space: isolated sections really contain one voice', r.isoBars >= 8 && r.isoOk / r.isoBars >= 0.8, `${r.isoOk}/${r.isoBars} bars with a single voice`);
  check('Q negative space: a pause is nearly silent, then the music returns with an impact', r.pauseN >= 2 && r.pauseOk / r.pauseN >= 0.75, `${r.pauseOk}/${r.pauseN}`);
  check('Q multi-timescale: micro events grow into section decisions (counter-rhythm → that agent leads)', r.grown >= 2 && r.grownFg / r.grown >= 0.7, `${r.grownFg}/${r.grown} grown sections led by the agent that started it`);
  check('Q harmony: temporary loss of stability changes the chord almost every bar', r.unstableN >= 4 /* bass-protagonist update: fewer acid-tension seeds grow into instability, so ≥4 bars instead of ≥6; the ratio is unchanged */ && r.unstableChanges / r.unstableN >= 0.6, `${r.unstableChanges}/${r.unstableN} unstable bars with a new chord`);
}
{
  const kinds = new Set(); let ok = 0, n = 0;
  for (const [seed, mix] of [[1, { destroyer: 1 }], [2, { destroyer: 1 }], [3, { destroyer: 1 }], [4, { destroyer: 1 }], [6, { industrial: 1 }], [7, { acid: 1 }], [8, { pop: 1 }], [9, { noise: 1 }], [10, { acid: 1 }], [11, { noise: 1 }], [13, { industrial: 1 }], [14, { destroyer: 1 }]]) {
    const b = new Brain({ seed, mix }); const ps = []; for (let i = 0; i < 4; i++) ps.push(b.nextBar()); const o = b.director.section.opening; kinds.add(o);
    const ags = new Set(ps.flatMap((p) => p.notes.filter((x) => x.ag !== 9).map((x) => x.ag))); const mel = [...ags].filter((a) => [3, 4, 5, 6, 10, 8].includes(a));
    const expect = { riffFirst: () => mel.every((a) => a === 5) && ags.has(5), fragment: () => mel.every((a) => a === 5), memoryFragment: () => mel.every((a) => a === 5), acidSolo: () => mel.every((a) => a === 4) && ags.has(4), percOnly: () => mel.length === 0, kickBass: () => ags.has(0) && ags.has(3) && !ags.has(5), noiseLed: () => ags.has(7) && !ags.has(5), fullAbrupt: () => ags.size >= 5, minimal: () => true }[o];
    n++; if (expect && expect()) ok++;
  }
  check('Q openings: several opening strategies, each one audible as described in its first bars', kinds.size >= 5 && ok / n >= 0.8, `${[...kinds].join(', ')} · ${ok}/${n} openings sound as announced`);
}

// ---------------- PH-2001: COMPOSITION DIRECTOR + NEGATIVE SPACE (checked on the notes actually emitted)
{
  const IDX = { kick: 0, snare: 1, hat: 2, bass: 3, acid: 4, riff: 5, stab: 6, noise: 7, atmos: 8, fx: 9, lead: 10 }; const NAME = Object.fromEntries(Object.entries(IDX).map(([k, v]) => [v, k]));
  const r = { bars: 0, inPlan: 0, multiFront: 0, sections: 0, noiseBars: 0, noiseWithRole: 0, longNoiseRest: 0, buildBars: 0, buildFew: 0, contrasts: 0, spaces: 0, spacesOk: 0, byType: {} };
  for (const seed of [23, 5, 777, 4242]) {
    const b = new Brain({ seed }); let noiseRest = 0, maxRest = 0; const secAvg = []; let cur = null, acc = [];
    for (let i = 0; i < 600; i++) {
      const p = b.nextBar(); const plan = b.composer.plan; if (!plan || plan.open) continue; r.bars++;
      const playing = new Set(p.notes.filter((n) => n.ag !== 9).map((n) => NAME[n.ag]));
      if ([...playing].every((id) => plan.allowed.has(id) || b.composer.humanHeld(id))) r.inPlan++;
      if (['riff', 'bass', 'acid', 'stab', 'lead'].filter((id) => b.agents[id].level === 2).length > 1) r.multiFront++;
      if (playing.has('noise')) { r.noiseBars++; if (plan.noise !== 'silent') r.noiseWithRole++; noiseRest = 0; } else { noiseRest++; maxRest = Math.max(maxRest, noiseRest); }
      if (plan.type === 'BUILD') { r.buildBars++; if (['riff', 'bass', 'acid', 'stab', 'lead', 'atmos', 'noise'].filter((id) => playing.has(id)).length <= 2) r.buildFew++; }
      if (cur !== plan.id) { if (acc.length) secAvg.push(acc.reduce((x, y) => x + y, 0) / acc.length); acc = []; cur = plan.id; } acc.push(playing.size);
      const sp = b.lastCtx.flags.space;
      if (sp && b.bar - 1 >= sp.bar && b.bar - 1 < sp.bar + sp.len) {
        r.spaces++; (r.byType[sp.type] = r.byType[sp.type] || [0, 0])[1]++;
        const has = (id) => p.notes.some((n) => n.ag === IDX[id]); const any = p.notes.some((n) => n.ag !== 9);
        const ok = { halfBeat: () => !p.notes.some((n) => n.ag !== 9 && n.s >= 14), oneBeat: () => !p.notes.some((n) => n.ag !== 9 && n.s >= 12), kickRest: () => !has('kick'), kickDrop: () => !p.notes.some((n) => n.ag === 0 && n.s >= 8), harmonicSubtraction: () => !has('stab') && !has('atmos') && !has('lead'), rhythmicSubtraction: () => !has('hat') && !has('snare'), tailOnly: () => !any, barSilence: () => !any, totalSilence: () => !any && p.auto.some((x) => x.key === 'fx.silence'), bassOnly: () => [...playing].every((id) => id === 'bass'), isolated: () => [...playing].every((id) => id === sp.keep), filterAway: () => true }[sp.type];
        if (ok && ok()) { r.spacesOk++; r.byType[sp.type][0]++; }
      }
    }
    if (maxRest >= 64) r.longNoiseRest++;
    for (let k = 0; k + 2 < secAvg.length; k++) if (secAvg[k] >= 4.5 && secAvg[k + 1] <= 2.5 && secAvg[k + 2] >= 4) r.contrasts++;
  }
  check('R plan: only voices in the composition plan sound (authority)', r.inPlan === r.bars, `${r.inPlan}/${r.bars} bars`);
  check('R plan: one protagonist in front at a time', r.multiFront / r.bars < 0.02, `${r.multiFront}/${r.bars} bars with two melodic voices in front`);
  check('R noise discipline (TEST E): noise sounds only when the plan gives it a role, and is absent for long stretches', r.noiseWithRole === r.noiseBars && r.longNoiseRest === 4, `${r.noiseWithRole}/${r.noiseBars} noise bars had a role · ${r.longNoiseRest}/4 runs with ≥64 bars without noise`);
  check('R controlled crescendo (TEST C): builds raise pressure with at most two voices', r.buildBars > 20 && r.buildFew / r.buildBars >= 0.9, `${r.buildFew}/${r.buildBars} build bars with ≤2 non-drum voices`);
  check('R contrast (TEST D): a dense passage, then a genuinely sparse one, then a return', r.contrasts >= 4, `${r.contrasts} dense → sparse → return sequences over 4 × 600 bars`);
  check('S negative space (TEST B): planned silences really happen, type by type', r.spaces >= 40 && r.spacesOk / r.spaces >= 0.95, `${r.spacesOk}/${r.spaces} · ${Object.entries(r.byType).map(([k, [o, n]]) => `${k} ${o}/${n}`).join(', ')}`);
}

// ---------------------------------------------------------------- TEST T — SONG FORM (phases, not a continuous flow; checked on notes)
{
  const r = { songs: 0, partsOk: 0, partsN: 0, hookN: 0, hookOk: 0, halfN: 0, halfOk: 0, stopN: 0, stopOk: 0, ansN: 0, ansOk: 0, genreBridges: 0, bridges: 0, endN: 0, endOk: 0, bpms: new Set(), genres: new Set(), feels: new Set(), verseN: 0, verseOk: 0 };
  for (const seed of [23, 5, 777, 4242]) {
    const b = new Brain({ seed, form: 'song' }); let last = null; const seen = {};
    for (let i = 0; i < 900; i++) {
      const p = b.nextBar(); const sec = b.director.section; const S = b.song.of(sec) || b.song.song; const bis = p.section.barInSection;
      if (sec.id !== last) {
        last = sec.id; r.partsN++; if (sec.part && S && S.parts[sec.partIdx] && S.parts[sec.partIdx].part === sec.part) r.partsOk++;
        if (sec.partIdx === 0) { r.songs++; r.bpms.add(S.bpm); r.genres.add(S.genre); }
        if (sec.part === 'BRIDGE') { r.bridges++; if (sec.genre !== S.genre) r.genreBridges++; }
        if (sec.feel) r.feels.add(sec.feel);
      }
      const k = sec.songN + ':' + sec.part;
      if (bis === 1 && ['CHORUS', 'VERSE'].includes(sec.part) && S.motifs[sec.part]) { const m = S.motifs[sec.part]; if (seen[k]) { const ok = b.agents[m.agent].motifId === m.motifId && p.notes.some((n) => n.ag === AGENT_IDS.indexOf(m.agent)); if (sec.part === 'CHORUS') { r.hookN++; if (ok) r.hookOk++; } else { r.verseN++; if (ok) r.verseOk++; } } seen[k] = true; }
      if (sec.feel === 'half' && b.mode !== 'manual') { const kick = p.notes.filter((n) => n.ag === 0), sn = p.notes.filter((n) => n.ag === 1); if (kick.length || sn.length) { r.halfN++; if (kick.every((n) => n.s < 1 || (n.s >= 10 && n.s < 11)) && sn.every((n) => n.s === 8)) r.halfOk++; } }
      if (sec.feel === 'stop' && bis < sec.len - 1) { const H = new Set(sec.stopHits); const kick = p.notes.filter((n) => n.ag === 0); if (bis % 2 === 0) { if (kick.length) { r.stopN++; if (kick.every((n) => H.has(Math.floor(n.s)))) r.stopOk++; } } else { r.ansN++; if (!kick.length && !p.notes.some((n) => n.ag === 1)) r.ansOk++; } }
      if (sec.songEnd && bis === sec.len - 1) { r.endN++; if (p.notes.filter((n) => n.ag !== 8 && n.ag !== 9).every((n) => n.s < 1)) r.endOk++; }
    }
  }
  check('T song: the machine plays SONGS, part after part, in the planned order', r.songs >= 8 && r.partsOk / r.partsN > 0.95, `${r.songs} songs · ${r.partsOk}/${r.partsN} sections are the planned part`);
  check('T song: the chorus hook comes back every time (same motif, played)', r.hookN >= 8 && r.hookOk / r.hookN >= 0.9, `${r.hookOk}/${r.hookN} repeated choruses with their hook`);
  check('T song: the verse idea comes back in the next verse', r.verseN >= 5 && r.verseOk / r.verseN >= 0.8, `${r.verseOk}/${r.verseN} repeated verses with their idea`);
  check('T song: TEMPO DISTESO — half-time bars really have kick on 1 and the "and" of 2, snare on 3', r.halfN >= 16 && r.halfOk / r.halfN >= 0.95, `${r.halfOk}/${r.halfN} half-time bars`);
  check('T song: TEMPO INTERROTTO — stop-time hits only on the planned hits, the answer bars without drums', r.stopN >= 4 && r.stopOk / r.stopN >= 0.95 && r.ansOk / Math.max(1, r.ansN) >= 0.95, `${r.stopOk}/${r.stopN} hit bars · ${r.ansOk}/${r.ansN} answer bars`);
  check('T song: a seed keeps its genre and its tempo', r.genreBridges === 0 && r.genres.size <= 4 && r.bpms.size <= 4, /* four seeds */ `genres ${[...r.genres].join(', ')} · ${r.genreBridges}/${r.bridges} bridges change genre · ${r.bpms.size} tempos`);
  check('T song: every song really ends (last bar: one downbeat, then nothing)', r.endN >= 6 && r.endOk === r.endN, `${r.endOk}/${r.endN}`);
  // recovery mid-song
  const b = new Brain({ seed: 31, form: 'song' }); run(b, 150); const json = JSON.parse(JSON.stringify(b.serialize()));
  const a1 = run(b, 60).map((p) => JSON.stringify(p.notes) + p.section.type); const r2 = Brain.restore(json); const a2 = run(r2, 60).map((p) => JSON.stringify(p.notes) + p.section.type);
  check('T song: a saved song session continues identically', a1.every((x, i) => x === a2[i]) && r2.form === 'song', `${a1.filter((x, i) => x === a2[i]).length}/60 bars identical`);
}

// ---------------------------------------------------------------- TEST U — THE HUMAN IS ACCOMPANIED, NOT FOUGHT · pad / bass / drums balance
{
  const AG = AGENT_IDS; const MELO = ['bass', 'acid', 'riff', 'stab', 'atmos', 'lead'];
  // U1 a forced section becomes a part of the song (never outside it) and a NOW request lands on the phrase
  let outside = 0, landed = 0, landedOk = 0, asked = 0, partHit = 0;
  for (const seed of [23, 7, 101]) for (const [type, when] of [['DROP', 'next'], ['BREAKDOWN', 'now'], ['BUILD', 'now']]) {
    const b = new Brain({ seed, form: 'song' }); for (let i = 0; i < 70; i++) b.nextBar();
    const cur = b.director.section; b.act({ type: 'section', sectionType: type, when }); asked++;
    const end = cur.start + cur.len; if (when === 'now') { landed++; if ((end - cur.start) % 2 === 0 || end - cur.start === cur.len) landedOk++; }
    const want = { DROP: 'CHORUS', BREAKDOWN: 'BRIDGE', BUILD: 'PRE' }[type]; let hit = false;
    for (let i = 0; i < 64; i++) { b.nextBar(); const sec = b.director.section; if (!sec.part) outside++; if (sec.start === end && sec.part === want) hit = true; }
    if (hit) partHit++;
  }
  check('U human: a forced section becomes a part of the SONG (never outside it)', outside === 0 && partHit === asked, `${partHit}/${asked} requests landed on the asked part · ${outside} bars outside the song`);
  check('U human: "now" lands on the phrase (even bar), not in the middle of it', landedOk === landed, `${landedOk}/${landed}`);
  // U2 a human idea played in a chorus becomes the chorus idea and comes back with the next chorus
  let adopted = 0, back = 0, tries = 0;
  for (const seed of [23, 7, 101, 202]) {
    const b = new Brain({ seed, form: 'song' }); let guard = 0; b.nextBar(); while (b.director.section.part !== 'CHORUS' && guard++ < 400) b.nextBar();
    const s = b.song.of(b.director.section); const c = s && s.parts.filter((p) => p.part === 'CHORUS').length; if (!s || c < 2) continue; tries++;
    const agent = b.composer.plan.protagonist && MELO.includes(b.composer.plan.protagonist) && b.composer.plan.protagonist !== 'atmos' ? b.composer.plan.protagonist : 'riff';
    const p0 = b.agents[agent].pattern || b.agents[agent].generate(b.rng, b.contextForBar(), b.agents[agent].style); const p = JSON.parse(JSON.stringify(p0)); const lane = p.lanes[Object.keys(p.lanes)[0]]; const k = lane.findIndex((x) => !x); if (k >= 0) lane[k] = { ...(lane.find(Boolean) || { d: 0, o: 0, c: 0, v: 0.9, p: 1 }), l: 1 };
    b.act({ type: 'pattern', agent, pattern: p }); const mine = b.agents[agent].motifId; if (s.motifs.CHORUS && s.motifs.CHORUS.motifId === mine) adopted++;
    const first = b.director.section.start; let ok = false;
    for (let i = 0; i < 260 && !ok; i++) { b.nextBar(); const sec = b.director.section; if (sec.part === 'CHORUS' && sec.start !== first && b.song.of(sec) === s) ok = b.agents[agent].motifId === mine && b.lastBarNotes[agent] && b.lastBarNotes[agent].length > 0; if (b.song.of(sec) !== s && sec.songN > s.n) break; }
    if (ok) back++;
  }
  check('U human: your idea in a chorus becomes the hook and comes back in the next chorus', tries >= 2 && adopted === tries && back >= tries - 1, `${adopted}/${tries} adopted · ${back}/${tries} heard again in the next chorus`);
  // U3 a busy human does not lock the brain out (TEMP default): the voices are free again after the part
  { const b = new Brain({ seed: 23, form: 'song' }); for (let i = 0; i < 100; i++) b.nextBar();
    for (const a of [{ type: 'step', agent: 'kick', lane: 'kick', step: 3, cell: { v: 1, p: 1, r: 1 } }, { type: 'agent', agent: 'riff', prop: 'level', value: 2 }, { type: 'inject', agent: 'snare', steps: [4, 12, 14] }, { type: 'mutate', target: 'bass', mtype: 'rhythmic', intensity: 0.5 }]) { b.act(a); b.nextBar(); }
    let held = 0, changes = 0; const last = {}; for (let i = 0; i < 128; i++) { b.nextBar(); for (const id of AG) { if (b.agents[id].enabled && !b.canModify(id)) held++; if (last[id] !== undefined && last[id] !== b.agents[id].motifId) changes++; last[id] = b.agents[id].motifId; } }
    check('U human: after a burst of edits the brain keeps composing (voices not locked)', held <= 40 && changes >= 10, `${held} locked agent-bars · ${changes} brain changes in the next 128 bars`); }
  // U4 balance: pad, bass and drums carry the songs; acid is a colour; no noise with the clean kit
  { const cnt = {}; let bars = 0; /* a seed is one genre now: many seeds, fewer bars each */ for (let k = 1; k <= 24; k++) { const b = new Brain({ seed: k * 13, form: 'song' }); for (let i = 0; i < 120; i++) { const p = b.nextBar(); bars++; for (const id of new Set(p.notes.map((n) => AG[n.ag]))) cnt[id] = (cnt[id] || 0) + 1; } }
    const pc = (id) => Math.round(100 * (cnt[id] || 0) / bars);
    check('U balance: drums and bass almost always, acid rare, no noise (clean kit), pads present', pc('kick') >= 70 && pc('bass') >= 75 && pc('acid') <= 20 && pc('noise') === 0 && pc('atmos') >= 15, `kick ${pc('kick')}% · bass ${pc('bass')}% · pad ${pc('atmos')}% · acid ${pc('acid')}% · noise ${pc('noise')}% of bars`); }
  // U5 a stored identity that drifted toward acid / noise is brought back on restore, and playing acid no longer feeds itself
  { const b = new Brain({ seed: 5 }); b.memory.identity.tendencies.acidity = 1; b.memory.identity.tendencies.noiseLove = 1; const r = Brain.restore(JSON.parse(JSON.stringify(b.serialize())));
    const t0 = r.memory.identity.tendencies.acidity; for (let i = 0; i < 400; i++) r.nextBar();
    check('U identity: a drifted identity is tamed on restore and acid no longer reinforces itself', t0 <= 0.4 && r.memory.identity.tendencies.noiseLove <= 0.4 && r.memory.identity.tendencies.acidity <= t0 + 1e-9, `acidity 1 → ${t0} → after 400 bars ${r.memory.identity.tendencies.acidity.toFixed(2)}`); }
}

// ---------------------------------------------------------------- TEST V — SHADES: clean really is clean, noise off really is off
{
  const AG = AGENT_IDS; const NZ = AG.indexOf('noise');
  const colours = (b) => b.memory.history.filter((e) => /^Colour →/.test(e.msg)).map((e) => e.msg.split(':')[0].replace('Colour → ', ''));
  // V1 NOISE OFF: with the clean kit and CLEAN mode not a single noise note (also through interruptions and openings); the NOISE personality keeps it
  { let nz = 0; for (const seed of [23, 7, 101, 202, 5]) { const b = new Brain({ seed, form: 'song' }); b.act({ type: 'mixMode', value: 'clean' }); for (let i = 0; i < 400; i++) nz += (b.nextBar().notes || []).filter((n) => n.ag === NZ).length; }
    const bn = new Brain({ seed: 23, mix: { noise: 1 } }); let nzP = 0; for (let i = 0; i < 300; i++) nzP += (bn.nextBar().notes || []).filter((n) => n.ag === NZ).length;
    check('V noise off: no noise note with the clean kit (5 seeds × 400 bars); the NOISE personality still plays it', nz === 0 && nzP > 50, `${nz} noise notes clean kit · ${nzP} with NOISE personality`); }
  // V2 colours follow the mix mode: CLEAN is mostly dry / clear, DESTROYED mostly raw, PUSHED has every shade
  { const dist = (mode) => { const c = {}; let n = 0; for (const seed of [23, 7, 101, 202]) { const b = new Brain({ seed, form: 'song' }); if (mode) b.act({ type: 'mixMode', value: mode }); for (let i = 0; i < 400; i++) { b.nextBar(); if (b.director.section.start === b.bar - 1 || i === 0) { c[b.colour] = (c[b.colour] || 0) + 1; n++; } } } return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Math.round(100 * v / n)])); };
    const cl = dist('clean'), de = dist('destroyed'), pu = dist('pushed');
    check('V colour: CLEAN mostly dry/clear, DESTROYED mostly raw, PUSHED mixes shades', (cl.dry || 0) + (cl.clear || 0) >= 60 && !cl.raw && (de.raw || 0) >= 50 && Object.keys(pu).length >= 4, `clean ${JSON.stringify(cl)} · destroyed ${JSON.stringify(de)} · pushed ${JSON.stringify(pu)}`); }
  // V3 in SONG form the same part of the same song keeps its colour (the chorus sounds like the chorus)
  { let same = 0, pairs = 0; for (const seed of [23, 7, 101]) { const b = new Brain({ seed, form: 'song' }); const seen = {}; for (let i = 0; i < 500; i++) { b.nextBar(); const s = b.director.section; if (s.start !== b.bar - 1 || !s.part) continue; const k = `${s.songN}:${s.part}`; if (seen[k]) { pairs++; if (seen[k] === b.colour) same++; } else seen[k] = b.colour; } }
    check('V colour: a song part keeps its colour when it returns', pairs >= 5 && same === pairs, `${same}/${pairs} returning parts kept their colour`); }
  // V4 the colour never changes the composition: same seed, colour locked DRY vs AUTO → identical notes
  { const a = new Brain({ seed: 23, form: 'song' }), d = new Brain({ seed: 23, form: 'song' }); d.act({ type: 'colour', value: 'dry' }); let diff = 0;
    for (let i = 0; i < 300; i++) { const x = JSON.stringify((a.nextBar().notes || []).map((n) => [n.ag, n.s, n.n])), y = JSON.stringify((d.nextBar().notes || []).map((n) => [n.ag, n.s, n.n])); if (x !== y) diff++; }
    const p = d.act({ type: 'colour', value: 'dry' }); const pr = (p && p.params) || []; const cleanP = pr.find((q) => q.key === 'auto.clean'), wetP = pr.find((q) => q.key === 'auto.wet');
    check('V colour: locking DRY changes the sound, not the notes; it sends clean 1 and almost no reverb/delay', diff === 0 && colours(d).every((c) => c === 'DRY') && cleanP && cleanP.value === 1 && wetP && wetP.value <= 0.15, `${diff} different bars · colours ${[...new Set(colours(d))].join(',')} · clean ${cleanP && cleanP.value} wet ${wetP && wetP.value}`); }
  // V5 the human's drive is respected: touching DISTORTION keeps drive in the next sections even in CLEAN
  { const b = new Brain({ seed: 7, form: 'song' }); b.act({ type: 'mixMode', value: 'clean' }); b.act({ type: 'colour', value: 'dry' }); for (let i = 0; i < 20; i++) b.nextBar(); b.act({ type: 'sound', key: 'distortion', value: 0.8 }); const p = b.act({ type: 'colour', value: 'dry' }); const c = ((p && p.params) || []).find((q) => q.key === 'auto.clean');
    check('V colour: after the human turns DISTORTION up, the colour keeps some drive', c && c.value <= 0.3, `auto.clean ${c && c.value}`); }
  // V6 the colour survives save / restore
  { const b = new Brain({ seed: 7 }); b.act({ type: 'colour', value: 'wide' }); const r = Brain.restore(JSON.parse(JSON.stringify(b.serialize()))); check('V colour: a locked colour survives save/restore', r.colourLock === 'wide', `${r.colourLock}`); }
}

// ---------------------------------------------------------------- TEST W — DARK LEAD: dragged, polyphonic, darker — and the composition is untouched
{
  const LD = AGENT_IDS.indexOf('lead'); let diffOther = 0, chordT = 0, mel = 0, lenD = 0, lenC = 0, nC = 0, high = 0, onTop = 0, bars = 0;
  for (const seed of [23, 101, 5, 7, 42, 64, 88, 202]) { const a = new Brain({ seed, form: 'song' }), c = new Brain({ seed, form: 'song' }); c.act({ type: 'leadStyle', value: 'classic' });
    for (let i = 0; i < 200; i++) { const pa = a.nextBar().notes, pc = c.nextBar().notes; if (JSON.stringify(pa.filter((n) => n.ag !== LD)) !== JSON.stringify(pc.filter((n) => n.ag !== LD))) diffOther++;
      const la = pa.filter((n) => n.ag === LD), lc = pc.filter((n) => n.ag === LD); if (la.length) bars++;
      for (const n of la) { if (n.h) chordT++; else { mel++; lenD += n.l; if (n.n > 70 || n.n < 48) high++; } }
      for (const n of lc) { lenC += n.l; nC++; }
      for (const h of la.filter((n) => n.h)) if (la.some((m) => !m.h && m.s === h.s && m.n > h.n)) onTop++; } }
  check('W dark lead: other voices identical, notes dragged, chord tones under the melody, lower register (C3…A#4)', diffOther === 0 && lenD / mel >= 1.4 * (lenC / nC) && chordT >= mel * 0.5 && onTop === chordT && high === 0,
    `${diffOther} bars changed · length ${(lenC / nC).toFixed(1)} → ${(lenD / mel).toFixed(1)} steps · ${chordT} chord tones for ${mel} melody notes (all under the melody: ${onTop === chordT}) · ${high} melody notes outside C3…A#4`);
  // W2 rhythmic hooks keep their articulation: a fast note (next note within 2 steps) is never stretched; the pad makes room while the dark lead plays
  { let fast = 0, kept = 0, carveOn = 0, carveOk = 0; for (const seed of [23, 101, 77]) { const a = new Brain({ seed, form: 'song' }), c = new Brain({ seed, form: 'song' }); c.act({ type: 'leadStyle', value: 'classic' });
      for (let i = 0; i < 400; i++) { const pa = a.nextBar(), pc = c.nextBar(); const lc = pc.notes.filter((n) => n.ag === LD).sort((x, y) => x.s - y.s); const la = pa.notes.filter((n) => n.ag === LD && !n.h);
        lc.forEach((n, k) => { const nx = lc.find((m) => m.s > n.s); if (nx && nx.s - n.s <= 2) { fast++; const d = la.find((m) => m.s === n.s); if (d && d.l === n.l) kept++; } });
        const cv = pa.auto.filter((x) => x.key === 'm.leadCarve').pop(); if (cv) { carveOn++; if ((cv.to === 1) === (la.length > 0)) carveOk++; } } }
    check('W dark lead: fast hook notes keep their articulation; the pad makes room exactly when the lead plays', fast > 50 && kept === fast && carveOn >= 4 && carveOk === carveOn, `${kept}/${fast} fast notes unchanged · carve switched ${carveOn} times, ${carveOk} on time`); }
  const b = new Brain({ seed: 7 }); b.act({ type: 'leadStyle', value: 'classic' }); const r = Brain.restore(JSON.parse(JSON.stringify(b.serialize())));
  const pr = r.allParams().find((p) => p.key === 'lead.dark');
  check('W dark lead: CLASSIC brings back the original lead and survives save/restore', r.leadStyle === 'classic' && pr && pr.value === 0, `${r.leadStyle} · lead.dark ${pr && pr.value}`);
}

// ---------------------------------------------------------------- TEST X — NEW SEED: a new piece at once, every setting kept
{
  const b = new Brain({ seed: 23, form: 'song' }); b.act({ type: 'mixMode', value: 'clean' }); b.act({ type: 'colour', value: 'wide' }); b.act({ type: 'leadStyle', value: 'classic' }); b.act({ type: 'drumNoise', value: true }); b.act({ type: 'policy', value: 'persistent' });
  b.act({ type: 'sound', key: 'distortion', value: 0.77 }); b.act({ type: 'mix', agent: 'bass', prop: 'vol', value: 0.33 }); b.act({ type: 'macro', key: 'energy', value: 0.99 }); b.act({ type: 'mix', agent: 'hat', prop: 'mute', value: true });
  const before = []; for (let i = 0; i < 40; i++) before.push(JSON.stringify(b.nextBar().notes.map((n) => [n.ag, n.s, n.n])));
  const r = Brain.reseed(b, 4242); const after = []; for (let i = 0; i < 40; i++) after.push(JSON.stringify(r.nextBar().notes.map((n) => [n.ag, n.s, n.n])));
  const same = before.filter((x, i) => x === after[i]).length;
  const kept = r.seed === 4242 && r.form === 'song' && r.mixMode === 'clean' && r.colourLock === 'wide' && r.leadStyle === 'classic' && r.drumNoise === true && r.policy === 'persistent' && r.mixer.hat.mute === true && r.sound.distortion !== 0.77 && r.mixer.bass.vol > 0.33 && r.macros.energy < 0.9 && r.bar === 40;
  const pr = r.allParams(); const p = (k) => (pr.find((x) => x.key === k) || {}).value;
  check('X new seed: a different piece, the switches and mutes kept, every knob turned by the seed', same <= 4 && kept && p('m.distortion') === r.sound.distortion && p('lead.dark') === 0 && p('m.cleanKit') === 0, `${same}/40 identical bars · seed ${r.seed} · ${r.mixMode} ${r.colourLock} ${r.leadStyle} noise ${r.drumNoise} ${r.policy} dist ${r.sound.distortion} bass ${r.mixer.bass.vol} energy ${r.macros.energy}`);
}

// ---------------------------------------------------------------- TEST Y — MY SOUND: the human's sounds are used while composing, never change the notes, survive everything
{
  const { mineBase } = await import('../src/brain/mysounds.js');
  const design = (b) => { for (const [ag, k, v] of [['kick', 'decay', 0.91], ['bass', 'cutoff', 0.83], ['lead', 'release', 0.95]]) { b.act({ type: 'design', agent: ag }); b.act({ type: 'timbre', agent: ag, key: k, value: v }); b.act({ type: 'mySave', agent: ag, name: ` my  ${ag} ` }); } b.act({ type: 'design', agent: null }); };
  { const b = new Brain({ seed: 3 }); const v = (x) => x.allParams().find((p) => p.key === 'm.fine').value; const d = v(b); b.act({ type: 'grit', value: 'classic' }); const r = Brain.restore(JSON.parse(JSON.stringify(b.serialize()))), n = Brain.reseed(b, 4);
    check('Z distortion: FINE by default, CLASSIC survives save, restore and NEW SEED', d === 1 && v(b) === 0 && v(r) === 0 && v(n) === 0, `${d} → ${v(b)} · ${v(r)} · ${v(n)}`); }
  const lib = (() => { const b = new Brain({ seed: 5 }); design(b); return b.mySounds; })();
  let diff = 0, bars = 0, used = 0, mixUsed = 0, mixN = 0, off = 0, far = 0; const N = (p) => JSON.stringify(p.notes.map((n) => [n.ag, n.s, n.n, n.v, n.l]));
  for (const seed of [23, 77, 101]) { const o = { seed, form: 'song', mySounds: lib }; const plain = new Brain({ seed, form: 'song' }), only = new Brain({ ...o, mineMode: 'only' }), mix = new Brain({ ...o, mineMode: 'mix' }), no = new Brain({ ...o, mineMode: 'off' });
    for (let i = 0; i < 300; i++) { const p = N(plain.nextBar()); for (const b of [only, mix, no]) { bars++; if (N(b.nextBar()) !== p) diff++; }
      for (const id of ['kick', 'bass', 'lead']) { if (only.agents[id].preset.startsWith('my:')) used++; mixN++; if (mix.agents[id].preset.startsWith('my:')) mixUsed++; if (no.agents[id].preset.startsWith('my:')) off++; }
      if (Math.abs(only.agents.bass.timbre.cutoff - mineBase(only, 'bass').cutoff) > 0.25) far++; } }
  check('Y my sound: the machine composes with your sounds and not one note changes', diff === 0 && used === 2700 && off === 0 && mixUsed > mixN * 0.2 && mixUsed < mixN * 0.8, `${diff}/${bars} bars different · ONLY MINE ${used}/2700 · BOTH ${Math.round(100 * mixUsed / mixN)} % · ITS OWN ${off}`);
  check('Y my sound: the DJ plays around your sound, it does not drag it away', far === 0, `${far}/900 bars with the bass brightness more than 25 points from yours`);
  const b = new Brain({ seed: 9, form: 'song' }); b.act({ type: 'design', agent: 'bass' }); b.act({ type: 'timbre', agent: 'bass', key: 'cutoff', value: 0.66 }); const t0 = JSON.stringify(b.agents.bass.timbre); for (let i = 0; i < 200; i++) b.nextBar();
  check('Y my sound: while you sculpt, nobody else moves that instrument', JSON.stringify(b.agents.bass.timbre) === t0, '200 bars');
  design(b); b.act({ type: 'mineMode', value: 'only' }); const r = Brain.restore(JSON.parse(JSON.stringify(b.serialize()))), n = Brain.reseed(b, 99);
  b.act({ type: 'mySave', agent: 'kick', name: 'my kick' }); b.act({ type: 'mySave', agent: 'kick', name: '   ' }); b.act({ type: 'myDelete', id: 'my:lead:MY LEAD' }); b.act({ type: 'presetStep', agent: 'lead', dir: 1 });
  check('Y my sound: survives save, restore and NEW SEED; same name overwrites; delete works; a bank sound after yours is clean', r.mySounds.length === 3 && r.mineMode === 'only' && n.agents.kick.preset === 'my:kick:MY KICK' && n.agents.kick.timbre.decay === 0.91 && b.mySounds.length === 2 && b.agents.lead.timbre.release === 0.5, `${r.mySounds.map((s) => s.name).join(' · ')}`);
  const bad = new Brain({ seed: 1, mySounds: [null, { agent: 'zzz', name: 'x', params: {} }, { agent: 'kick', name: 'ok', params: { decay: 9, evil: 1, tune: 'a' } }] });
  check('Y my sound: a broken or foreign library cannot harm the engine', bad.mySounds.length === 1 && bad.mySounds[0].params.decay === 1 && bad.mySounds[0].params.evil === undefined && bad.mySounds[0].params.tune === 0.45, JSON.stringify(bad.mySounds[0].params));
}

console.log(results.join('\n'));
console.log(failed ? `\n${failed} FAILED` : '\nALL BRAIN ACCEPTANCE TESTS PASSED');
process.exit(failed ? 1 : 0);
