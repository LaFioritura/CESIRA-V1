// STRUCTURAL REPETITION ANALYSIS — runs the real brain (no audio) for N bars over several seeds and measures how
// formulaic the form is: section-type trigram repetition, BUILD→DROP share, drops per 30 min, transition diversity,
// release-preparation recipes, anti-formula strategies, long-form responses, theme evolution, noise roles.
// usage: node plastic-hell/tests/structure.mjs [bars=900] [seeds=6] [--json out.json] [--brain path/to/brain.js]
import fs from 'fs';
const args = process.argv.slice(2); const bars = Number(args[0] || 900), nSeeds = Number(args[1] || 6);
const bi = args.indexOf('--brain'); const brainPath = bi >= 0 ? args[bi + 1] : new URL('../src/brain/brain.js', import.meta.url).pathname;
const { Brain } = await import(brainPath);
const seeds = [23, 99739281, 5, 777, 4242, 31337, 8, 1234].slice(0, nSeeds); const runs = [];
for (const seed of seeds) {
  const b = new Brain({ seed }); const secs = []; const logs = {}; let last = null; let barSec = 0;
  for (let i = 0; i < bars; i++) { const p = b.nextBar(); barSec = 240 / p.bpm; const s = b.director.section; if (s.id !== last) { last = s.id; secs.push({ type: s.type, len: s.len, anti: s.anti || null }); } for (const e of p.log) { const k = e.kind || 'x'; (logs[k] = logs[k] || []).push(e.msg); } }
  const types = secs.map((s) => s.type); const trans = types.slice(1).map((t, i) => `${types[i]}>${t}`);
  const tri = types.slice(2).map((t, i) => `${types[i]}>${types[i + 1]}>${t}`); const seen = new Set(); let rep = 0; for (const t of tri) { if (seen.has(t)) rep++; seen.add(t); }
  const minutes = bars * barSec / 60; const count = (re, k) => (logs[k] || []).filter((m) => re.test(m)).length;
  const recipes = {}; for (const m of logs.tension || []) { const r = /· ([A-Z]+[A-Za-z]*):/.exec(m); if (r) recipes[r[1]] = (recipes[r[1]] || 0) + 1; }
  const strategies = {}; for (const s of secs) if (s.anti) strategies[s.anti] = (strategies[s.anti] || 0) + 1;
  const roles = {}; for (const m of logs.noise || []) { const r = /role ([A-Z]+)/.exec(m); if (r) roles[r[1]] = (roles[r[1]] || 0) + 1; }
  const th = b.obsession.state ? b.obsession.themes : [];
  const travelled = th.map((t) => ({ name: t.name, state: t.state, returns: t.returns, agents: [...new Set((t.history || []).map((h) => h.agent))].length, minSim: (t.history || []).length ? Math.min(...t.history.map((h) => h.sim ?? 1)) : null }));
  runs.push({ seed, minutes: +minutes.toFixed(1), sections: secs.length, distinctTypes: new Set(types).size, drops: types.filter((t) => t === 'DROP').length, dropsPer30min: +(types.filter((t) => t === 'DROP').length * 30 / minutes).toFixed(1),
    buildToDropShare: +(trans.filter((t) => t === 'BUILD>DROP').length / Math.max(1, types.filter((t) => t === 'BUILD').length)).toFixed(2), distinctTransitions: new Set(trans).size, trigramRepetition: +(rep / Math.max(1, tri.length)).toFixed(2),
    oddLengths: secs.filter((s) => ![4, 8, 16, 32].includes(s.len)).length, recipes, strategies, longformResponses: (logs.longform || []).length, noiseRoles: roles,
    themeStates: th.reduce((o, t) => { o[t.state || 'theme'] = (o[t.state || 'theme'] || 0) + 1; return o; }, {}), themeReturns: count(/returns/, 'obsession'), crossAgentThemes: travelled.filter((t) => t.agents >= 3).length, deepestTransformation: Math.min(1, ...travelled.map((t) => t.minSim ?? 1)) });
}
const avg = (k) => +(runs.reduce((s, r) => s + r[k], 0) / runs.length).toFixed(2);
const summary = { bars, seeds, avg: Object.fromEntries(['sections', 'distinctTypes', 'dropsPer30min', 'buildToDropShare', 'distinctTransitions', 'trigramRepetition', 'oddLengths', 'longformResponses', 'themeReturns', 'crossAgentThemes', 'deepestTransformation'].map((k) => [k, avg(k)])) };
console.log(JSON.stringify(summary.avg));
for (const r of runs) console.log(r.seed, JSON.stringify({ min: r.minutes, drops: r.drops, b2d: r.buildToDropShare, tri: r.trigramRepetition, recipes: r.recipes, strategies: r.strategies, roles: r.noiseRoles, themes: r.themeStates, lf: r.longformResponses }));
const ji = args.indexOf('--json'); if (ji >= 0) fs.writeFileSync(args[ji + 1], JSON.stringify({ summary, runs }, null, 1));
