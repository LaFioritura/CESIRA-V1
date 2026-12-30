// SAFE / FAST audio in the real app: the reserve holds when the audio thread is blocked, the clock stays smooth, double click returns a knob to its rest
import { createRequire } from 'module';
import { spawn } from 'child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5181', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
let fails = 0; const ok = (c, m, x = '') => { console.log(`${c ? 'OK  ' : 'FAIL'} ${m}`, x); if (!c) fails++; };
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
async function open(mode) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const g = await c.newPage(); const errors = []; g.on('pageerror', (e) => errors.push(e.message));
  if (mode) await g.addInitScript((m) => localStorage.setItem('plastic-hell.audio.v1', m), mode);
  // a second worklet in the same audio thread can hold it for as long as we ask, like a busy device
  await g.goto('http://localhost:5181/plastic-hell/?seed=7'); await g.getByText('POWER ON').click(); await g.waitForFunction(() => window.__plasticHell && window.__plasticHell.s.playing); await g.waitForTimeout(4000);
  return { c, g, errors };
}
async function probe(g) {
  return g.evaluate(async () => {
    const m = window.__plasticHell, ctx = m.ctx; const url = URL.createObjectURL(new Blob([`registerProcessor('hold',class extends AudioWorkletProcessor{constructor(){super();this.port.onmessage=e=>{this.ms=e.data}}process(){if(this.ms){const e=Date.now()+this.ms;while(Date.now()<e);this.ms=0}return true}})`], { type: 'text/javascript' }));
    await ctx.audioWorklet.addModule(url); const n = new AudioWorkletNode(ctx, 'hold'); n.connect(ctx.destination);
    const lateAtStart = m.s.meter.late; // smoothness of the play head: it must follow the real time without jumps
    const dev = []; const f0 = m.nowFrame(), t0 = performance.now(); let back = 0, last = f0;
    while (performance.now() - t0 < 1500) { await new Promise((r) => setTimeout(r, 5)); const f = m.nowFrame(); if (f < last - 48) back++; last = f; dev.push((f - f0) / m.sr * 1000 - (performance.now() - t0)); }
    const st = ctx.playbackStats; const u0 = st ? st.underrunDuration : 0; for (let i = 0; i < 8; i++) { n.port.postMessage(60); await new Promise((r) => setTimeout(r, 300)); }
    const lost = st ? Math.round((st.underrunDuration - u0) * 1000) : null; n.disconnect(); await new Promise((r) => setTimeout(r, 300));
    return { base: Math.round(ctx.baseLatency * 1000), jitter: Math.round(Math.max(...dev) - Math.min(...dev)), back, lost, lateAtStart, played: m.s.meter.played, dropped: m.s.meter.dropped, voices: m.s.meter.voices };
  });
}
for (const mode of [null, 'fast']) {
  const { c, g, errors } = await open(mode); const name = mode || 'safe (default)'; const p = await probe(g); console.log(name, JSON.stringify(p));
  ok(mode ? p.base < 25 : p.base >= 50, `${name}: reserve of the right size`, `${p.base} ms`);
  ok(p.lateAtStart === 0 && p.dropped === 0, `${name}: no late or lost notes`);
  if (!mode) { ok(p.lost === null || p.lost === 0, 'safe: 8 blocks of 60 ms, no sound lost', `${p.lost} ms`); ok(p.jitter < 30 && p.back === 0, 'safe: the play head runs smoothly', `${p.jitter} ms`); }
  else ok(p.lost === null || p.lost > 0, 'fast: the same blocks are heard (the test really measures something)', `${p.lost} ms`);
  if (!mode) {
    const k = await g.evaluate(async () => { const m = window.__plasticHell; const wait = () => new Promise((r) => setTimeout(r, 500)); const out = {}; const svg = (l) => [...document.querySelectorAll('.master svg[role=slider], svg[role=slider]')].find((s) => s.getAttribute('aria-label') === l); if (!svg('ENERGY')) return null; for (const l of ['ENERGY', 'HARMONY', 'CHAOS', 'DENSITY']) { const key = l.toLowerCase(); m.act({ type: 'macro', key, value: 0.11 }); await wait(); svg(l).dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await wait(); out[l] = [m.s.state.macros[key], m.s.state.macroRest[key]]; } return out; });
    ok(k && Object.values(k).every(([a, r]) => Math.abs(a - r) < 0.03), 'double click: the MASTER knobs go back to their rest', JSON.stringify(k));
    const sw = await g.evaluate(async () => { const btn = [...document.querySelectorAll('.btn-row.audio button')].find((x) => x.textContent === 'FAST'); if (!btn) return null; btn.click(); await new Promise((r) => setTimeout(r, 200)); const m = window.__plasticHell; return [m.s.audioMode, localStorage.getItem('plastic-hell.audio.v1'), m.s.playing, btn.className.includes('on')]; });
    ok(sw && sw[0] === 'fast' && sw[1] === 'fast' && sw[2] && sw[3], 'the FAST button is remembered and does not stop the music', JSON.stringify(sw));
  }
  ok(!errors.length, `${name}: no errors`, errors.join(' | ')); await c.close();
}
await b.close(); server.kill(); console.log(fails ? `${fails} FAILED` : 'AUDIO OK'); process.exit(fails ? 1 : 0);
