// SONIC IDENTITY REPORT — real offline renders through the actual worklet (same seeds), per mix mode:
// level, crest, clipping, DC, 6-band spectrum (same definition as validation/analyze.mjs), and — from soloed stems —
// how often each agent is actually audible (not just "on").  usage: node plastic-hell/tests/sonic.mjs [seconds] [seed] [--stems] [--out file.json]
import { createRequire } from 'module';
import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
const args = process.argv.slice(2); const seconds = Number(args[0] || 150), seed = Number(args[1] || 23); const stems = args.includes('--stems'); const outI = args.indexOf('--out');
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5191', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const b = await chromium.launch(); const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto('http://localhost:5191/plastic-hell/tests/offline.html'); await p.waitForFunction(() => window.renderOffline);
const NAMES = ['sub', 'low', 'lowmid', 'mid', 'high', 'air']; const out = { seconds, seed, modes: {} };
for (const mode of ['clean', 'pushed', 'destroyed']) {
  const r = await p.evaluate((o) => window.renderOffline(o), { seconds, seed, mixMode: mode });
  const rms = r.secs.map((x) => x.rms); const avg = rms.reduce((a, c) => a + c, 0) / rms.length; const pk = 20 * Math.log10(r.maxPeak);
  const sp = NAMES.map((_, k) => +(100 * r.secs.reduce((s, x) => s + x.b6[k], 0) / r.secs.length).toFixed(1));
  const sorted = rms.slice().sort((a, c) => a - c); const range = +(sorted[Math.floor(0.9 * (sorted.length - 1))] - sorted[Math.floor(0.1 * (sorted.length - 1))]).toFixed(1);
  const m = { rmsDb: +avg.toFixed(1), peakDb: +pk.toFixed(1), crestDb: +(pk - avg).toFixed(1), clippedSamples: r.clip, dc: r.dc, nans: r.nans, range10to90Db: range, spectrum: Object.fromEntries(NAMES.map((n, k) => [n, sp[k]])) };
  if (stems) { const a = await p.evaluate((o) => window.analyzeMix(o), { seconds: Math.min(seconds, 120), seed, mixMode: mode }); m.audibleAgentsPct = Object.fromEntries(Object.entries(a.agents).map(([k, v]) => [k, v.activePct])); m.avgLayers = a.master.avgLayers; m.topMasking = a.pairs.slice(0, 4); }
  out.modes[mode] = m;
  console.log(mode.padEnd(10), `rms ${m.rmsDb} · peak ${m.peakDb} · crest ${m.crestDb} · clip ${m.clippedSamples} · DC ${m.dc} · range ${range} dB · ` + NAMES.map((n, k) => `${n} ${sp[k]}`).join(' '));
  if (m.audibleAgentsPct) console.log('           audible %', JSON.stringify(m.audibleAgentsPct), 'masking', JSON.stringify(m.topMasking));
}
if (outI >= 0) fs.writeFileSync(args[outI + 1], JSON.stringify(out, null, 1));
await b.close(); process.exit(0);
