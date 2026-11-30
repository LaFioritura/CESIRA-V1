// Builds the v3 aggregate files from the per-run analysis files (measured data only).
import fs from 'fs';
const dir = new URL('./', import.meta.url).pathname;
const TAGS = ['v3-test-A-french-destroyer', 'v3-test-B-autonomous-evolution', 'v3-test-C-human-co-composition', 'v3-mode-clean', 'v3-mode-pushed', 'v3-mode-destroyed'];
const R = TAGS.map((t) => JSON.parse(fs.readFileSync(`${dir}${t}-analysis.json`)));
const v2 = { 'test-01-french-destroyer': 'v2 Test 1 (same seed as v3 Test A)', 'test-02-endless-jam': 'v2 Test 2 (30 min)', 'test-03-human-contamination': 'v2 Test 3' };
const V2 = Object.keys(v2).map((t) => JSON.parse(fs.readFileSync(`${dir}${t}-analysis.json`)));
fs.writeFileSync(`${dir}v3-audio-analysis.json`, JSON.stringify({ generatedBy: 'validation/analyze.mjs (streams each WAV) + aggregate-v3.mjs', v3: R.map((r) => ({ tag: r.tag, ...r.audio })), v2Baseline: V2.map((r) => ({ tag: r.tag, note: v2[r.tag], ...r.audio })) }, null, 1));
fs.writeFileSync(`${dir}v3-agent-interaction.json`, JSON.stringify({ definition: 'activity = % of 5 s live polls where the agent was on, level > 0 and had notes', runs: R.map((r) => ({ tag: r.tag, agentActivityPct: r.performance.agentActivityPct, avgMelodicLayers: r.performance.avgMelodicLayers, maxMelodicLayers: r.performance.maxMelodicLayers, noise: r.v3.noise, conflicts: r.v3.conflicts, decisionKinds: r.performance.decisionKinds })) }, null, 1));
fs.writeFileSync(`${dir}v3-motif-evolution.json`, JSON.stringify({ runs: R.map((r) => ({ tag: r.tag, themes: r.v3.evolution.themes, stateChanges: r.v3.evolution.stateChanges, themeEvents: r.motifs.themeEvents })) }, null, 1));
const tri = (types) => { const t = types.slice(2).map((x, i) => types[i] + '>' + types[i + 1] + '>' + x); const s = new Set(); let r = 0; for (const x of t) { if (s.has(x)) r++; s.add(x); } return +(r / Math.max(1, t.length)).toFixed(2); };
const v2b = V2[1]; const ty = v2b.sections.map((s) => s.type); const tr = ty.slice(1).map((x, i) => ty[i] + '>' + x);
fs.writeFileSync(`${dir}v3-structural-repetition.json`, JSON.stringify({
  live: { v3TestB: R[1].v3.structure, v3StrategiesUsed: R[1].v3.antiFormula.strategies, recipes: R[1].v3.antiFormula.recipes, longform: R[1].v3.antiFormula.longform,
    v2Test2: { sections: ty.length, drops: ty.filter((x) => x === 'DROP').length, buildToDrop: `${tr.filter((x) => x === 'BUILD>DROP').length}/${ty.filter((x) => x === 'BUILD').length}`, distinctTransitions: new Set(tr).size, trigramRepetition: tri(ty) } },
  brainOnly6Seeds: { baseline: JSON.parse(fs.readFileSync(`${dir}v3-baseline-structure.json`)).summary, v3: fs.existsSync(`${dir}v3-final-structure.json`) ? JSON.parse(fs.readFileSync(`${dir}v3-final-structure.json`)).summary : null },
}, null, 1));
fs.writeFileSync(`${dir}v3-resource-usage.json`, JSON.stringify(R.map((r) => ({ tag: r.tag, seconds: r.audio.durationSec, scheduler: r.performance.scheduler, memory: r.performance.memory, pageErrors: r.performance.pageErrors, recorder: { mode: r.performance.recorderMode, warnings: r.performance.recorderWarnings } })), null, 1));
const C = R[2];
fs.writeFileSync(`${dir}v3-human-co-composition.json`, JSON.stringify({ interventions: C.interventions, classifiedLog: C.v3.human && C.v3.human.log, humanMotifs: C.v3.human && C.v3.human.motifs, snapshots: C.v3.snapshots, humanThemes: C.v3.evolution.themes.filter((t) => t.human), note: 'freeze (type agent) and the return to AUTONOMOUS (type mode) were NOT classified during this run; fixed afterwards in brain.classifyHuman (verified by unit check), not re-run live.' }, null, 1));
console.log('ok');
