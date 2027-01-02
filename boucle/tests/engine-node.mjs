// The real audio engine, run directly in Node (no browser): fast, deterministic renders for measurements.
import fs from 'fs';
export function loadEngine(file, sr = 48000) {
  const g = { frame: 0 }; let Proc = null; const src = fs.readFileSync(file, 'utf8');
  class Base { constructor() { this.port = { postMessage: (m) => { if (m.type === 'nan' || m.type === 'voiceError') (g.errors = g.errors || []).push(m); }, onmessage: null }; } }
  new Function('sampleRate', 'AudioWorkletProcessor', 'registerProcessor', 'G', `'use strict'; ${src.replace(/\bcurrentFrame\b/g, 'G.frame')}`)(sr, Base, (_, C) => { Proc = C; }, g);
  return { g, make: (o) => new Proc({ processorOptions: o }) };
}
export function render(file, opts, seconds, sr = 48000) {
  const e = loadEngine(file, sr); const p = e.make(opts); const N = 128, n = Math.ceil(seconds * sr / N) * N; const L = new Float32Array(n), R = new Float32Array(n); const l = new Float32Array(N), r = new Float32Array(N);
  const t0 = performance.now(); for (let f = 0; f < n; f += N) { e.g.frame = f; p.process([], [[l, r]]); L.set(l, f); R.set(r, f); }
  return { L, R, ms: performance.now() - t0, errors: e.g.errors || [] };
}
export function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len; for (let i = 0; i < n; i += len) for (let j = 0; j < len / 2; j++) { const wr = Math.cos(a * j), wi = Math.sin(a * j); const x = i + j, y = x + len / 2; const vr = re[y] * wr - im[y] * wi, vi = re[y] * wi + im[y] * wr; re[y] = re[x] - vr; im[y] = im[x] - vi; re[x] += vr; im[x] += vi; } } }
export function spectrum(x, at, N) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) { const t = 2 * Math.PI * i / N; re[i] = x[at + i] * (0.35875 - 0.48829 * Math.cos(t) + 0.14128 * Math.cos(2 * t) - 0.01168 * Math.cos(3 * t)); } fft(re, im); const p = new Float64Array(N / 2); for (let k = 0; k < N / 2; k++) p[k] = re[k] * re[k] + im[k] * im[k]; return p; }
