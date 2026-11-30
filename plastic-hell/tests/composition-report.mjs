// COMPOSITION REPORT — how the brain writes (no audio needed).
// usage: node plastic-hell/tests/composition-report.mjs [minutes=10] [seed=23] [personality=destroyer]
import { Brain } from '../src/brain/brain.js';
import { onsets } from '../src/brain/patterns.js';
const minutes = Number(process.argv[2] || 10), seed = Number(process.argv[3] || 23), pers = process.argv[4] || 'destroyer';
const b = new Brain({ seed, mix: { [pers]: 1 } });
const bars = Math.round(minutes * b.bpm / 4);
const runs = { riff: [], bass: [], acid: [], lead: [] }; const cur = {}; let structural = 0; let prevFp = ''; const secs = [];
const pitchSets = []; const selfRep = []; const active = {}; const firstEntry = {};
for (let i = 0; i < bars; i++) {
  const p = b.nextBar();
  if (p.section.barInSection === 0) secs.push(p.section);
  const ags = new Set(p.notes.map((n) => n.ag)); for (const a of ags) { const id = Object.keys(b.agents)[a]; active[id] = (active[id] || 0) + 1; if (firstEntry[id] === undefined) firstEntry[id] = i; }
  for (const id of Object.keys(runs)) {
    const a = b.agents[id]; const playing = a.playing && a.lastNotes.length > 0;
    const key = playing ? a.motifId : null;
    if (cur[id] && cur[id].m === key) cur[id].n++; else { if (cur[id] && cur[id].m) runs[id].push(cur[id].n); cur[id] = { m: key, n: 1 }; }
  }
  const fp = p.notes.filter((n) => [3, 4, 5, 6, 10].includes(n.ag)).map((n) => `${n.ag}${Math.round(n.s * 4)}${n.n}`).join();
  if (fp !== prevFp) structural++; prevFp = fp;
  const riff = b.agents.riff; if (riff.playing && riff.lastNotes.length) {
    pitchSets.push(new Set(riff.lastNotes.map((n) => n.n % 12)).size);
    const lane = riff.pattern.lanes.n.slice(0, 16); const h = (a) => a.map((c) => (c ? `${c.d}` : '-')).join('');
    selfRep.push(h(lane.slice(0, 8)) === h(lane.slice(8, 16)) ? 1 : lane.slice(0, 8).filter((c, k) => !!c === !!lane[k + 8]).length / 8);
  }
}
const avg = (a) => (a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '-');
console.log(`COMPOSITION ${pers} seed ${seed}, ${minutes} min (${bars} bars)`);
for (const id of Object.keys(runs)) console.log(`${id.padEnd(5)} motif runs: ${runs[id].length} different stretches, avg ${avg(runs[id])} bars each, longest ${Math.max(0, ...runs[id])}`);
console.log(`melodic bar-to-bar change rate: ${(100 * structural / bars).toFixed(0)}% of bars differ from the previous one`);
console.log(`riff pitch classes per bar: ${avg(pitchSets)} · riff internal repetition (half-bar rhythm match): ${(100 * selfRep.reduce((a, c) => a + c, 0) / Math.max(1, selfRep.length)).toFixed(0)}%`);
console.log('agent activity (% of bars):', Object.keys(b.agents).map((id) => `${id} ${Math.round(100 * (active[id] || 0) / bars)}%`).join(' · '));
console.log('first entry (bar):', Object.keys(b.agents).map((id) => `${id} ${firstEntry[id] ?? '-'}`).join(' · '));
console.log(`sections: ${secs.length}, avg length ${(bars / secs.length).toFixed(1)} bars · motifs created: ${b.memory.nextMotif - 1}`);
const kinds = {}; for (const e of b.memory.history) kinds[e.kind] = (kinds[e.kind] || 0) + 1; console.log('decisions logged:', JSON.stringify(kinds));
console.log('creative sources:', JSON.stringify(b.sources.stats));
console.log('themes:', b.obsession.state().map((t) => `${t.name}[${t.agent}] imp ${t.importance} plays ${t.plays} returns ${t.returns}${t.retired ? ' retired' : ''}`).join(' | '));
console.log('tension plans:', b.tension.history.length, b.tension.history.slice(-2).map((h) => `bar ${h.bar} → ${h.target}: ${h.steps.join(' > ')}`).join(' || '));
console.log('relations (notes changed):', JSON.stringify(b.relStats), 'current:', Object.entries(b.rel).map(([k, r]) => `${k} ${r.mode} ${r.target}`).join(', '));
