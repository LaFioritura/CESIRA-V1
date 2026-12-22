// FINE distortion against CLASSIC, measured on the real engine (in Node, no browser). usage: node plastic-hell/tests/distortion.mjs [wavDir]
import fs from 'fs';
import { render, spectrum } from './engine-node.mjs';
import { Brain } from '../src/brain/brain.js';
import { renderBrain } from '../src/brain/performance.js';
const W = new URL('../src/audio/plastic-worklet.js', import.meta.url).pathname; let failed = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) failed++; };
const db = (x) => 10 * Math.log10(x + 1e-20), list = (o) => Object.entries(o).map(([key, value]) => ({ key, value }));
const DRY = { 'm.noise': 0, 'm.chaos': 0, 'm.crush': 0, 'auto.wet': 0, 'm.formant': 0, 'm.pressure': 0 };

// 1. out-of-tune energy (what folds back from above the audible range) of one held high note, relative to the note
{
  const dirt = (ag, c, n, extra, fine) => { const P = { ...DRY, 'm.distortion': 0.5, 'm.saturation': 0.5, 'm.fine': fine }; for (const k in extra) P[`${ag}.${k}`] = extra[k];
    const r = render(W, { events: [{ f: 0, c, n, v: 0.9, d: 96000, a: 0, sl: 0 }], autos: [], params: list(P), seed: 5 }, 1.6), N = 32768, p = spectrum(r.L, 40000, N), f0 = 440 * 2 ** ((n - 69) / 12); let h = 0, a = 0;
    for (let k = 8; k < N / 2; k++) { const f = k * 48000 / N; if (f < f0 / 2 || f > 13000) continue; if (Math.abs(f / f0 - Math.round(f / f0)) * f0 < 16 + f * 0.013) h += p[k]; else a += p[k]; } return db(a / h); };
  for (const [name, need, ...a] of [['acid saw', 12, 'acid', 4, 76, { drive: 1, cutoff: 0.9, wave: 0, res: 0 }], ['acid square', 12, 'acid', 4, 76, { drive: 1, cutoff: 0.9, wave: 1, res: 0 }], ['riff', 3, 'riff', 5, 81, { drive: 1, cutoff: 0.95, detune: 0, res: 0 }], ['square stab', 12, 'stab', 6, 81, { drive: 1, cutoff: 0.95, res: 0, wave: 1, decay: 1 }], ['classic lead', 12, 'lead', 10, 81, { drive: 0.4, cutoff: 1, fm: 0.1, dark: 0, wave: 1, res: 0 }]]) {
    const c = dirt(...a, 0), f = dirt(...a, 1); ok(c - f >= need, `${name}: out-of-tune dirt ${c.toFixed(0)} → ${f.toFixed(0)} dB`); }
}
// 2. a bass enters under a held riff note: sidebands around the riff
{
  const grind = (v) => { const P = { ...DRY, 'm.fine': v, 'm.distortion': 0.8, 'm.saturation': 0.6, 'm.midMix': 0, 'riff.vol': 0.2, 'riff.cutoff': 1, 'riff.res': 0, 'riff.detune': 0, 'riff.drive': 0, 'bass.vol': 1, 'bass.drive': 0, 'bass.cutoff': 0.15, 'bass.env': 0, 'bass.sub': 1, 'm.lowThr': 9, 'm.bassHarm': 0 };
    const x = render(W, { events: [{ f: 0, c: 5, n: 84, v: 0.9, d: 150000, a: 0, sl: 0 }, { f: 2400, c: 3, n: 33, v: 0.9, d: 150000, a: 0, sl: 0 }], autos: [], params: list(P), seed: 5 }, 1.6).L; const n = 36000;
    const at = (f) => { let re = 0, im = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), t = 2 * Math.PI * f * i / 48000; re += x[36000 + i] * w * Math.cos(t); im += x[36000 + i] * w * Math.sin(t); } return re * re + im * im; };
    let s = 0; for (let k = 1; k < 7; k++) s += at(1046.5 + k * 27.5) + at(1046.5 - k * 27.5); return db(s / at(1046.5)); };
  const c = grind(0), f = grind(1); ok(c - f > 2.5, `the low end grinds the rest less: ${c.toFixed(1)} → ${f.toFixed(1)} dB`);
}
// 3. the lead's DIRT really bites; the highs survive a half-clean section (no phase cancelling)
{
  const lead = (drive, fine) => render(W, { events: [{ f: 0, c: 10, n: 57, v: 0.9, d: 60000, a: 0, sl: 0 }], autos: [], params: list({ ...DRY, 'm.fine': fine, 'lead.drive': drive }), seed: 5 }, 1.4).L;
  const diff = (a, b) => { let e = 0, t = 0; for (let i = 0; i < a.length; i++) { e += (a[i] - b[i]) ** 2; t += a[i] ** 2 + b[i] ** 2; } return Math.sqrt(e / t) * 100; }; const c = diff(lead(0.1, 0), lead(0.9, 0)), f = diff(lead(0.1, 1), lead(0.9, 1));
  ok(f > c * 1.4, `lead DIRT 10 → 90 changes the sound: ${c.toFixed(0)} → ${f.toFixed(0)}`);
  const hat = (fine, clean) => { const p = spectrum(render(W, { events: Array.from({ length: 12 }, (_, i) => ({ f: i * 6000, c: 2, n: 42, v: 0.8, d: 3000, a: 0, sl: 0 })), autos: [], params: list({ ...DRY, 'm.fine': fine, 'auto.clean': clean, 'hat.vol': 0.5 }), seed: 5 }, 1.5).L, 0, 65536); let e = 0; for (let k = 4096; k < 21845; k++) e += p[k]; return db(e); };
  const gaps = [0, 0.25, 0.5, 0.75, 1].map((x) => hat(1, x) - hat(0, x)); ok(gaps.every((g) => Math.abs(g) < 1), `hats from RAW to CLEAN keep their highs: ${gaps.map((g) => g.toFixed(1)).join(' / ')} dB`);
}
// 4. real music: same level, no clipping, and it is not heavy
{
  const o = 60 * 48000, sec = 12; for (const [seed, mode] of [[23, 'pushed'], [101, 'clean'], [77, 'destroyed']]) {
    const go = (v) => { const b = new Brain({ seed, form: 'song' }); if (mode !== 'pushed') b.act({ type: 'mixMode', value: mode }); if (!v) b.act({ type: 'grit', value: 'classic' }); const params = b.allParams(), r = renderBrain(b, 60 + sec, 48000);
      return render(W, { events: r.events.filter((e) => e.f >= o).map((e) => ({ ...e, f: e.f - o })), autos: r.autos.map((a) => ({ ...a, f: Math.max(0, a.f - o) })), params, bpm: r.plans[0].bpm, seed }, sec); };
    const c = go(0), f = go(1); const lev = (r) => { let e = 0, pk = 0; for (let i = 0; i < r.L.length; i++) { e += r.L[i] ** 2 + r.R[i] ** 2; pk = Math.max(pk, Math.abs(r.L[i]), Math.abs(r.R[i])); } return [db(e / (2 * r.L.length)), pk]; }; const [lc] = lev(c), [lf, pf] = lev(f);
    ok(Math.abs(lf - lc) < 1 && pf < 0.98 && !f.errors.length && !c.errors.length, `${mode} (seed ${seed}): level ${lc.toFixed(1)} → ${lf.toFixed(1)} dB · peak ${pf.toFixed(2)} · engine load ${(c.ms / sec / 10).toFixed(0)} → ${(f.ms / sec / 10).toFixed(0)} % of one core here`);
    if (process.argv[2]) for (const [n, r] of [['classic', c], ['fine', f]]) { const b = Buffer.alloc(44 + r.L.length * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + r.L.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(48000, 24); b.writeUInt32LE(192000, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(r.L.length * 4, 40); for (let i = 0; i < r.L.length; i++) { b.writeInt16LE(Math.round(r.L[i] * 32767), 44 + i * 4); b.writeInt16LE(Math.round(r.R[i] * 32767), 46 + i * 4); } fs.writeFileSync(`${process.argv[2]}/${mode}-${n}.wav`, b); }
  }
}
// 5. switching while it plays: no click (largest jump between samples no bigger than with either sound alone)
{
  const go = (autos, v) => { const x = render(W, { events: [{ f: 0, c: 10, n: 57, v: 0.8, d: 90000, a: 0, sl: 0 }, { f: 0, c: 8, n: 45, v: 0.8, d: 90000, a: 0, sl: 0 }], autos, params: list({ ...DRY, 'm.fine': v }), seed: 5 }, 1.8).L; let m = 0; for (let i = 40000; i < x.length - 8000; i++) m = Math.max(m, Math.abs(x[i] - x[i - 1])); return m; };
  const steady = Math.max(go([], 0), go([], 1)), sw = go([{ f: 48000, key: 'm.fine', to: 0, dur: 1200 }, { f: 60000, key: 'm.fine', to: 1, dur: 1200 }], 1); ok(sw < steady * 1.15, `switching FINE ↔ CLASSIC makes no click (${sw.toFixed(4)} against ${steady.toFixed(4)})`);
}
console.log(failed ? `${failed} FAILED` : 'DISTORTION OK'); process.exit(failed ? 1 : 0);
