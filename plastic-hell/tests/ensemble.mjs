// ENSEMBLE REPORT — measures orchestration on the notes the brain actually emits (no audio):
// active instruments per bar, sparse bars, noise activity, motif replacements, foreground collisions, section contrast,
// and how many different systems change the arrangement. usage: node plastic-hell/tests/ensemble.mjs [bars=600] [--json out] [--brain path]
import fs from 'fs';
const args = process.argv.slice(2); const bars = Number(args[0] || 600);
const bi = args.indexOf('--brain'); const { Brain } = await import(bi >= 0 ? args[bi + 1] : new URL('../src/brain/brain.js', import.meta.url).pathname);
const RUNS = [[23, 'destroyer'], [5, 'destroyer'], [777, 'destroyer'], [4242, 'destroyer'], [31, 'industrial'], [32, 'acid'], [33, 'pop'], [34, 'noise']];
const AG = ['kick', 'snare', 'hat', 'bass', 'acid', 'riff', 'stab', 'noise', 'atmos', 'fx', 'lead']; const MEL = [3, 4, 5, 6, 10, 8]; const FG = [4, 5, 6, 10];
const out = [];
for (const [seed, pers] of RUNS) {
  const b = new Brain({ seed, mix: { [pers]: 1 } }); const per = []; const motifs = {}; let repl = 0, replMid = 0; const secAvg = []; let cur = null; const kinds = {};
  for (let i = 0; i < bars; i++) {
    const p = b.nextBar(); const on = new Set(p.notes.filter((n) => n.ag !== 9).map((n) => n.ag));
    const fgBusy = FG.filter((a) => new Set(p.notes.filter((n) => n.ag === a).map((n) => Math.floor(n.s))).size >= 3).length; // onsets, not chord notes
    per.push({ n: on.size, mel: MEL.filter((a) => on.has(a)).length, noise: on.has(7), fx: p.notes.some((n) => n.ag === 9), fgBusy, empty: p.notes.length === 0, sec: p.section.id, bis: p.section.barInSection });
    for (const id of ['bass', 'acid', 'riff', 'stab', 'lead']) { const m = b.agents[id].motifId; if (motifs[id] && m && m !== motifs[id]) { repl++; if (p.section.barInSection !== 0) replMid++; } motifs[id] = m; }
    if (cur !== p.section.id) { if (cur !== null) secAvg.push(per.filter((x) => x.sec === cur).reduce((s, x) => s + x.n, 0) / Math.max(1, per.filter((x) => x.sec === cur).length)); cur = p.section.id; }
    for (const e of p.log) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
  }
  const avg = (f) => per.reduce((s, x) => s + f(x), 0) / per.length;
  const contrast = secAvg.slice(1).reduce((s, x, i) => s + Math.abs(x - secAvg[i]), 0) / Math.max(1, secAvg.length - 1);
  out.push({ seed, pers, avgActive: +avg((x) => x.n).toFixed(2), maxActive: Math.max(...per.map((x) => x.n)), avgMelodic: +avg((x) => x.mel).toFixed(2), pctEmpty: +(100 * avg((x) => (x.empty ? 1 : 0))).toFixed(1), pctSparse: +(100 * avg((x) => (x.n <= 2 ? 1 : 0))).toFixed(1), pctNoise: +(100 * avg((x) => (x.noise ? 1 : 0))).toFixed(1), pctFx: +(100 * avg((x) => (x.fx ? 1 : 0))).toFixed(1), pctFgCollision: +(100 * avg((x) => (x.fgBusy >= 2 ? 1 : 0))).toFixed(1), motifReplPer100: +(repl * 100 / bars).toFixed(1), midSectionReplPer100: +(replMid * 100 / bars).toFixed(1), sectionContrast: +contrast.toFixed(2), decisionsPer100: Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, +(v * 100 / bars).toFixed(1)]).sort((x, y) => y[1] - x[1]).slice(0, 12)) });
}
const keys = ['avgActive', 'maxActive', 'avgMelodic', 'pctEmpty', 'pctSparse', 'pctNoise', 'pctFx', 'pctFgCollision', 'motifReplPer100', 'midSectionReplPer100', 'sectionContrast'];
const mean = Object.fromEntries(keys.map((k) => [k, +(out.reduce((s, r) => s + r[k], 0) / out.length).toFixed(2)]));
console.log('MEAN', JSON.stringify(mean)); for (const r of out) console.log(r.seed, r.pers.padEnd(10), JSON.stringify(Object.fromEntries(keys.map((k) => [k, r[k]]))));
console.log('decisions/100 bars (seed 23):', JSON.stringify(out[0].decisionsPer100));
const ji = args.indexOf('--json'); if (ji >= 0) fs.writeFileSync(args[ji + 1], JSON.stringify({ bars, mean, runs: out }, null, 1));
