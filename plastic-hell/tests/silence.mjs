// TEST I — SILENCE AND EFFECTS: a deliberate complete silence must be actually silent, effect tails included.
// Real worklet, offline. A chord with heavy reverb + delay stops at 1.0 s.
//   notes-only silence → the tails keep ringing (that is the point of 'tailOnly')
//   total silence (fx.silence, flush) → true digital silence for its duration, and no tail comes back afterwards
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5188', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const b = await chromium.launch(); const p = await b.newPage(); let failed = 0;
await p.goto('http://localhost:5188/plastic-hell/tests/offline.html'); await p.waitForFunction(() => window.testWindows);
const sr = 48000; const chord = [60, 64, 67, 71].map((n, i) => ({ f: 4800 + i * 10, c: 6, n, v: 1, d: Math.round(sr * 0.9), a: 0, sl: 0 }));
const params = [{ key: 'stab.vol', value: 0.9 }, { key: 'stab.rsend', value: 1 }, { key: 'stab.dsend', value: 1 }, { key: 'auto.reverb', value: 0.9 }, { key: 'auto.delay', value: 0.8 }, { key: 'm.feedback', value: 0.7 }];
const W = [[0.3, 0.8], [1.05, 1.45], [1.55, 1.95]];
const tail = await p.evaluate(({ l, pa, w }) => window.testWindows(l, pa, [], 2, w), { l: chord, pa: params, w: W });
const total = await p.evaluate(({ l, pa, w, sr }) => window.testWindows(l, pa, [{ f: Math.round(sr * 1.0), key: 'fx.silence', to: 2, dur: Math.round(sr * 0.5) }], 2, w), { l: chord, pa: params, w: W, sr });
const check = (name, ok, info) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  — ${info}`); if (!ok) failed++; };
check('I silence: the chord is audible before the silence', tail[0].rmsDb > -40 && total[0].rmsDb > -40, `${tail[0].rmsDb} / ${total[0].rmsDb} dB`);
check('I silence: notes-only silence keeps the effect tails ringing', tail[1].rmsDb > -60, `tail window ${tail[1].rmsDb} dB`);
check('I silence: TOTAL silence is digital silence, tails included', total[1].peak === 0, `peak ${total[1].peak} · rms ${total[1].rmsDb} dB`);
check('I silence: after the total silence, no flushed tail comes back', total[2].rmsDb < -90, `after: ${total[2].rmsDb} dB (notes-only case: ${tail[2].rmsDb} dB)`);
console.log(failed ? `\n${failed} FAILED` : '\nALL SILENCE TESTS PASSED');
await b.close(); process.exit(failed ? 1 : 0);
