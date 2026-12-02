// LIVE VALIDATION RUNNER — real application, real-time audio, streaming recorder, no mocks.
// usage: node validation/run-live.mjs <test 1|2|3|A|B|C|mode:clean|mode:pushed|mode:destroyed> <minutes> <outdir> [seed]
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
import fs from 'fs';
const testArg = String(process.argv[2] || '1'); const minutes = Number(process.argv[3] || 5); const out = process.argv[4] || 'validation'; const seedArg = process.argv[5];
const mode = testArg.startsWith('mode:') ? testArg.slice(5) : null;
const test = { 1: 1, 2: 2, 3: 3, A: 1, A4: 1, O4: 2, N4: 2, C4: 2, P5: 2, B: 2, C: 3 }[testArg] || (mode ? 4 : 1);
const tag = { 1: 'test-01-french-destroyer', 2: 'test-02-endless-jam', 3: 'test-03-human-contamination', A: 'v3-test-A-french-destroyer', A4: 'v4p1-test-A-french-destroyer', O4: 'v4p2-obsession', N4: 'v4p3-negotiation', C4: 'v4p4-composition', P5: 'ph2001-p23-live', B: 'v3-test-B-autonomous-evolution', C: 'v3-test-C-human-co-composition' }[testArg] || `v3-mode-${mode}`;
const root = new URL('../', import.meta.url).pathname;
const port = 5180 + test + (mode ? ['clean', 'pushed', 'destroyed'].indexOf(mode) : 0);
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }); // fresh profile: no saved session
const page = await ctx.newPage(); const pageErrors = []; page.on('pageerror', (e) => pageErrors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(m.text()); });
const cdp = await ctx.newCDPSession(page); await cdp.send('Performance.enable');
const metric = async (n) => (await cdp.send('Performance.getMetrics')).metrics.find((x) => x.name === n)?.value;
const M = (fn, a) => page.evaluate(fn, a);
await page.goto(`http://localhost:${port}/plastic-hell/${seedArg ? `?seed=${seedArg}` : ''}`);
const t0 = Date.now(); await page.getByText('POWER ON').click();
await page.waitForFunction(() => window.__plasticHell && window.__plasticHell.s.playing, null, { timeout: 20000 });
if (mode) await M((v) => window.__plasticHell.act({ type: 'mixMode', value: v, auto: true }), mode);
await M(() => window.__plasticHell.startRecording());
const recStart = Date.now();
const polls = []; const log = []; let lastN = -1; const interventions = [];
const sec = () => +((Date.now() - recStart) / 1000).toFixed(1);
async function poll() {
  const s = await M(() => { const m = window.__plasticHell; const st = m.s.state; return { st: { seed: st.seed, bar: st.bar, bpm: st.bpm, key: st.key, chord: st.chord, prog: st.progText, personality: st.personality, mixMode: st.mixMode, mode: st.mode, section: st.section && { type: st.section.type, len: st.section.len, start: st.section.start, fg: st.section.fg }, energy: st.energy, target: st.targetEnergy, tension: st.tension, agents: st.agents.map((a) => ({ id: a.id, on: a.enabled, level: a.level, motif: a.motifId, lib: a.lib || null, preset: a.preset, notes: a.notes.length, frozen: a.frozen, touched: !!a.touched })), themes: st.themes, relations: st.relations, sources: st.sources, anti: st.anti, conflicts: st.conflicts, negotiation: st.negotiation, plan: st.plan, human: st.human, noiseRole: st.noiseRole, snapshots: st.snapshots, plan: st.tensionPlan, motifCount: st.motifCount, log: st.log }, meter: m.s.meter && { late: m.s.meter.late, played: m.s.meter.played, dropped: m.s.meter.dropped, maxLateMs: m.s.meter.maxLateMs, voices: m.s.meter.voices, rms: m.s.meter.rms, nan: m.s.meter.nan }, rec: m.s.recSeconds, audio: m.s.audio }; });
  const heap = (await metric('JSHeapUsedSize')) / 1e6;
  for (const e of s.st.log) if (e.n > lastN) { log.push({ t: sec(), ...e }); lastN = e.n; }
  delete s.st.log; polls.push({ t: sec(), heapMB: +heap.toFixed(1), ...s });
}
async function intervene(label, fn, arg) {
  const before = (await M(() => window.__plasticHell.s.state.bar));
  await M(fn, arg); interventions.push({ t: sec(), bar: before, action: label });
  console.log(`[${sec()}s] intervention: ${label}`);
}
const end = recStart + minutes * 60000;
const script = test === 3 ? [
  [60, '1 change the bass pattern while it plays', () => { const m = window.__plasticHell; const cell = (d, o) => ({ d, o, c: 0, l: 1, v: 0.95, p: 1, a: false, s: false }); return Promise.all([m.act({ type: 'step', agent: 'bass', lane: 'n', step: 3, cell: cell(0, 1) }), m.act({ type: 'step', agent: 'bass', lane: 'n', step: 7, cell: cell(4, 0) }), m.act({ type: 'step', agent: 'bass', lane: 'n', step: 11, cell: cell(6, 0) }), m.act({ type: 'step', agent: 'bass', lane: 'n', step: 14, cell: cell(0, 1) })]); }],
  [52, '0 save the current riff in the pattern bank (for step 9)', () => window.__plasticHell.savePattern('riff', 'established riff')],
  [80, '2 introduce a new riff (hand-written phrase)', () => { const lane = new Array(32).fill(null); const put = (s, d, o, l) => { lane[s] = { d, o, c: 0, l, v: 0.95, p: 1, a: s % 8 === 0, s: false }; }; [[0, 0, 0, 2], [3, 0, 1, 1], [4, 6, 0, 2], [8, 0, 0, 2], [11, 4, 0, 1], [12, 0, 1, 2], [16, 0, 0, 2], [19, 0, 1, 1], [20, 6, 0, 2], [24, 2, 1, 2], [27, 0, 1, 1], [28, 6, 0, 2]].forEach(([s, d, o, l]) => put(s, d, o, l)); return window.__plasticHell.act({ type: 'pattern', agent: 'riff', pattern: { len: 32, lanes: { n: lane }, follow: 'chord' } }); }],
  [105, '3 change the harmonic direction (progression VI–VII–i–i)', () => window.__plasticHell.act({ type: 'progression', degs: [5, 6, 0, 0], barsPer: 2 })],
  [125, '4 increase distortion during a phrase', () => window.__plasticHell.sound('distortion', 0.9)],
  [141, '4b distortion back', () => window.__plasticHell.sound('distortion', 0.42)],
  [150, '5 freeze an autonomous agent (STABS)', () => window.__plasticHell.act({ type: 'agent', agent: 'stab', prop: 'frozen', value: true })],
  [170, '6 mutate the drum pattern', () => window.__plasticHell.act({ type: 'mutate', target: 'kick', mtype: 'rhythmic', intensity: 0.8 }).then(() => window.__plasticHell.act({ type: 'mutate', target: 'hat', mtype: 'rhythmic', intensity: 0.8 }))],
  [190, '7 interrupt the arrangement', () => window.__plasticHell.act({ type: 'interrupt', step: 8 })],
  [205, '8 trigger a breakdown now', () => window.__plasticHell.act({ type: 'section', sectionType: 'BREAKDOWN', when: 'now' })],
  [245, '9 reintroduce the established riff from the pattern bank', () => { const m = window.__plasticHell; const p = (m.s.daw.patterns || []).find((x) => x.name === 'established riff'); return p ? m.act({ type: 'pattern', agent: 'riff', pattern: p.pattern }) : null; }],
  [265, '10 release control: unfreeze, back to AUTONOMOUS', () => window.__plasticHell.act({ type: 'agent', agent: 'stab', prop: 'frozen', value: false }).then(() => window.__plasticHell.act({ type: 'mode', value: 'autonomous' }))],
].sort((a, b) => a[0] - b[0]) : [];
let si = 0; let lastPoll = 0;
while (Date.now() < end) {
  const now = sec();
  if (si < script.length && now >= script[si][0]) { await intervene(script[si][1], script[si][2]); si++; }
  if (now - lastPoll >= 5) { await poll(); lastPoll = now; if (polls.length % 24 === 0) console.log(`[${now}s] bar ${polls.at(-1).st.bar} ${polls.at(-1).st.section?.type} heap ${polls.at(-1).heapMB}MB late ${polls.at(-1).meter?.late}/${polls.at(-1).meter?.played}`); }
  await page.waitForTimeout(500);
}
await poll();
const dl = page.waitForEvent('download', { timeout: 300000 }); await M(() => window.__plasticHell.stopRecording()); const d = await dl; await d.saveAs(`${out}/${tag}.wav`);
const rec = await M(() => window.__plasticHell.s.lastRecording);
if (test === 3) { const session = await M(async () => ({ type: 'plastic-hell-project', version: 1, saved: new Date().toISOString(), brain: await window.__plasticHell.serialize(), daw: window.__plasticHell.s.daw })); fs.writeFileSync(`${out}/test-03-session-snapshot.json`, JSON.stringify(session)); }
fs.writeFileSync(`${out}/${tag}-timeline.json`, JSON.stringify({ test, minutes, startedAt: new Date(t0).toISOString(), recording: rec, interventions, polls, log, pageErrors }, null, 0));
console.log(`done: ${tag}.wav ${rec.seconds.toFixed(1)} s (${rec.mode}), ${polls.length} polls, ${log.length} decisions, ${interventions.length} interventions, page errors ${pageErrors.length}`);
await browser.close(); process.exit(0);
