// Builds audio-analysis.json, agent-activity.json and motif-history.json from the per-test analysis files.
// usage: node validation/aggregate.mjs
import fs from 'fs';
const dir = new URL('./', import.meta.url).pathname;
const TAGS = ['test-01-french-destroyer', 'test-02-endless-jam', 'test-03-human-contamination', 'test-02-run1'];
const runs = TAGS.filter((t) => fs.existsSync(`${dir}${t}-analysis.json`)).map((t) => JSON.parse(fs.readFileSync(`${dir}${t}-analysis.json`)));
const note = { 'test-02-run1': 'first 30-min run, BEFORE the silent-breakdown fix (kept as evidence of the bug)' };
fs.writeFileSync(`${dir}audio-analysis.json`, JSON.stringify({ generatedBy: 'validation/analyze.mjs + aggregate.mjs (measured from the WAV files)', runs: runs.map((r) => ({ tag: r.tag, note: note[r.tag], ...r.audio })) }, null, 1));
fs.writeFileSync(`${dir}agent-activity.json`, JSON.stringify({ definition: '% of 5 s live polls where the agent was on, level > 0 and had notes in its current pattern', runs: runs.map((r) => ({ tag: r.tag, note: note[r.tag], agentActivityPct: r.performance.agentActivityPct, avgMelodicLayers: r.performance.avgMelodicLayers, maxMelodicLayers: r.performance.maxMelodicLayers, decisionKinds: r.performance.decisionKinds, scheduler: r.performance.scheduler, memory: r.performance.memory, sections: r.sections })) }, null, 1));
fs.writeFileSync(`${dir}motif-history.json`, JSON.stringify({ runs: runs.map((r) => ({ tag: r.tag, note: note[r.tag], ...r.motifs })) }, null, 1));
for (const r of runs) console.log(r.tag, r.audio.durationSec, 's', r.audio.rmsDb, 'dB', 'themes', r.motifs.themes.length, 'returns', r.motifs.themeEvents.filter((e) => /returns/.test(e.msg)).length);
