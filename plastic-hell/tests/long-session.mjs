// LONG SESSION: run the real app in Chromium for N minutes and sample, over time, what a listener would notice:
// CPU / heap, scheduler lateness, active voices, level and spectrum, and how much the composition still changes.
// usage: node plastic-hell/tests/long-session.mjs [minutes] [hands-off|human] [outFile] [port]
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
const minutes = Number(process.argv[2] || 30), mode = process.argv[3] || 'hands-off', outFile = process.argv[4] || '/tmp/long-session.json', port = Number(process.argv[5] || 5191);
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', String(port), '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
const metrics = async () => { const m = await cdp.send('Performance.getMetrics'); const g = (n) => (m.metrics.find((x) => x.name === n) || {}).value; return { heapMB: g('JSHeapUsedSize') / 1e6, taskS: g('TaskDuration'), scriptS: g('ScriptDuration') }; };
await page.goto(`http://localhost:${port}/plastic-hell/?seed=${process.argv[6] || 23}`);
await page.getByText('POWER ON').click();
await page.waitForFunction(() => window.__plasticHell && window.__plasticHell.s.playing, null, { timeout: 15000 });
// in-page sampler: spectrum bands + per-bar note fingerprints (to measure how much the music still changes)
await page.evaluate(() => {
  const m = window.__plasticHell; const an = m.analyser; const buf = new Float32Array(an.frequencyBinCount); const sr = m.sr;
  const B = { SUB: [20, 60], LOW: [60, 250], LOWMID: [250, 800], MID: [800, 2500], HIGH: [2500, 8000], AIR: [8000, 20000] };
  window.__ls = { acc: Object.fromEntries(Object.keys(B).map((k) => [k, 0])), n: 0, bars: [], lastBar: -1 };
  setInterval(() => {
    an.getFloatFrequencyData(buf); const L = window.__ls; L.n++;
    for (const [k, [a, b]] of Object.entries(B)) { let e = 0; for (let i = Math.floor(a / (sr / 2) * buf.length); i < Math.min(buf.length, Math.ceil(b / (sr / 2) * buf.length)); i++) e += Math.pow(10, buf[i] / 10); L.acc[k] += e; }
    const p = m.position(); if (p && p.bar !== L.lastBar && p.b.notes) { L.lastBar = p.bar; const ns = p.b.notes; L.bars.push({ bar: p.bar, sec: p.b.section, n: ns.length, fp: ns.map((x) => `${x.c}:${Math.round(x.s * 4) / 4}:${x.n}`).sort().join(',') }); if (L.bars.length > 4000) L.bars.shift(); }
  }, 100);
});
const human = [
  () => window.__plasticHell.act({ type: 'mutate', target: 'all', mtype: 'chaos', intensity: Math.random() }),
  () => window.__plasticHell.act({ type: 'macro', key: ['energy', 'chaos', 'density', 'aggression', 'harmony'][Math.floor(Math.random() * 5)], value: Math.random() }),
  () => window.__plasticHell.sound('filter', 0.2 + Math.random() * 0.6),
  () => window.__plasticHell.act({ type: 'section', sectionType: ['DROP', 'BREAKDOWN', 'TENSION'][Math.floor(Math.random() * 3)], when: 'next' }),
  () => window.__plasticHell.act({ type: 'fill' }),
  () => window.__plasticHell.act({ type: 'density', delta: Math.random() < 0.5 ? 0.15 : -0.15 }),
];
const samples = []; const t0 = Date.now(); let last = await metrics(); let lastPlayed = 0, lastLate = 0, nextAct = 30000, nextSample = 30000, lastT = Date.now();
while (Date.now() - t0 < minutes * 60000) {
  await page.waitForTimeout(5000);
  if (mode === 'human' && Date.now() - t0 > nextAct) { const k = Math.floor(Math.random() * human.length); await page.evaluate(`(${human[k].toString()})()`); nextAct += 20000 + Math.random() * 40000; }
  if (Date.now() - t0 < nextSample) continue; nextSample += 30000;
  const met = await metrics();
  const s = await page.evaluate(() => {
    const m = window.__plasticHell; const st = m.s.state; const L = window.__ls; const tot = Object.values(L.acc).reduce((a, b) => a + b, 0) || 1;
    const bands = Object.fromEntries(Object.entries(L.acc).map(([k, v]) => [k, Math.round(v / tot * 100)])); for (const k of Object.keys(L.acc)) L.acc[k] = 0; L.n = 0;
    const bars = L.bars.splice(0); return { meter: m.s.meter, bar: st.bar, bpm: st.bpm, section: st.section && st.section.type, song: st.song && st.song.genre ? `${st.song.n}:${st.song.genre}` : null, part: st.song && st.song.part, playing: st.agents.filter((a) => a.enabled && a.level > 0).map((a) => a.id), motifs: st.motifCount, logLen: st.log.length, bands, bars, audio: m.s.audio };
  });
  const dt = (met.taskS - last.taskS) / ((Date.now() - lastT) / 1000); last = met; lastT = Date.now();
  const fps = s.bars.map((b) => b.fp); const uniq = new Set(fps).size;
  const sample = { t: Math.round((Date.now() - t0) / 1000), heapMB: +met.heapMB.toFixed(1), cpuMainPct: Math.round(dt * 100), late: s.meter.late - lastLate, played: s.meter.played - lastPlayed, maxLateMs: s.meter.maxLateMs, voices: s.meter.voices, rmsDb: +(20 * Math.log10(s.meter.rms || 1e-9)).toFixed(1), nan: s.meter.nan, bar: s.bar, bpm: +s.bpm.toFixed(1), section: s.section, song: s.song, part: s.part, playing: s.playing.length, motifs: s.motifs, bands: s.bands, barsSeen: fps.length, uniqueBars: uniq, notesPerBar: fps.length ? +(s.bars.reduce((a, b) => a + b.n, 0) / fps.length).toFixed(1) : 0, audio: s.audio };
  lastPlayed = s.meter.played; lastLate = s.meter.late; samples.push(sample);
  console.log(JSON.stringify(sample));
  fs.writeFileSync(outFile, JSON.stringify({ minutes, mode, samples, errors }, null, 1));
}
const brainErr = await page.evaluate(() => (window.__plasticHell.errors || []).map((e) => e.message));
fs.writeFileSync(outFile, JSON.stringify({ minutes, mode, samples, errors, brainErr }, null, 1));
console.log('errors', errors.length, brainErr.length, errors.slice(0, 5), brainErr.slice(0, 5));
await browser.close(); process.exit(0);
