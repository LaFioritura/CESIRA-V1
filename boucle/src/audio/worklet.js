/* PLASTIC HELL — ENGINE A: AUDIO ENGINE (AudioWorklet, self-contained, no imports)
 * Every oscillator, filter, distortion, delay, reverb, compressor and limiter is written here.
 * Events arrive with absolute frame timestamps (sample-accurate start), parameters are smoothed.
 */
const SR = sampleRate;
const TAU = Math.PI * 2;
const AG = ['kick', 'snare', 'hat', 'bass', 'acid', 'riff', 'stab', 'keys', 'atmos', 'fx', 'lead'];
const NCH = AG.length;
const AGI = Object.fromEntries(AG.map((a, i) => [a, i]));

// ---------------------------------------------------------------- math
function tanh(x) { if (x > 3) return 1; if (x < -3) return -1; const x2 = x * x; return x * (27 + x2) / (27 + 9 * x2); }
function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function decayCoef(sec) { return Math.exp(-1 / (Math.max(0.0005, sec) * SR)); }
// Seeded, independent random streams (reproducible renders): noise signal / voice initialisation / modulation
let seed = 22222, seedInit = 777, seedMod = 4242;
function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; }
function rinit() { seedInit ^= seedInit << 13; seedInit ^= seedInit >>> 17; seedInit ^= seedInit << 5; return (seedInit >>> 0) / 4294967296; }
function rmod() { seedMod ^= seedMod << 13; seedMod ^= seedMod >>> 17; seedMod ^= seedMod << 5; return ((seedMod >>> 0) / 4294967296) * 2 - 1; }
function setSeed(x) { x = (x >>> 0) || 1; seed = x ^ 0x9e3779b9 || 1; seedInit = (x * 2654435761) >>> 0 || 7; seedMod = (x ^ 0x85ebca6b) >>> 0 || 9; }
// the machine's own recent sound (for chop / granular resampling by the NOISE engine)
const CAP = { n: 0, L: null, R: null, w: 0 };
function capInit() { CAP.n = Math.floor(SR * 4); CAP.L = new Float32Array(CAP.n); CAP.R = new Float32Array(CAP.n); CAP.w = 0; }
function capRead(buf, pos) { const n = CAP.n; let i = Math.floor(pos); const f = pos - i; i = ((i % n) + n) % n; const j = (i + 1) % n; return buf[i] + (buf[j] - buf[i]) * f; }
function blep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

// ---------------------------------------------------------------- FINE distortion: every shaper runs at 4x the sample rate
// The harmonics a distortion creates above the audible range are filtered out instead of folding back as out-of-tune dirt.
// Two polyphase half-band stages (allpass pairs) up, the curve, the same two down. Latency: a few samples.
const HB = [0.06029739095712437, 0.21597144456092948, 0.4125907203610563, 0.6043586264658363, 0.7727156537429234, 0.9238861386532906]; // 48k <-> 96k: steep
const HC = [0.07986642623635751, 0.28382934487410993, 0.5453536510711322, 0.8344118914807379]; // 96k <-> 192k: relaxed
class Os4 {
  constructor() { this.u = new Float64Array(8); this.v = new Float64Array(6); this.d = new Float64Array(6); this.e = new Float64Array(8); this.o = new Float64Array(4); }
  // chains keep [x1, y1 = next x1, ...]: even slots path A, odd slots path B
  up(x) {
    const u = this.u; let a = u[0] + (x - u[2]) * HB[0]; u[0] = x; let b = u[2] + (a - u[4]) * HB[2]; u[2] = a; a = u[4] + (b - u[6]) * HB[4]; u[4] = b; u[6] = a;
    let c = u[1] + (x - u[3]) * HB[1]; u[1] = x; let d = u[3] + (c - u[5]) * HB[3]; u[3] = c; c = u[5] + (d - u[7]) * HB[5]; u[5] = d; u[7] = c;
    this.up2(a, 0); this.up2(c, 2);
  }
  up2(x, i) {
    const v = this.v; const a = v[0] + (x - v[2]) * HC[0]; v[0] = x; const b = v[2] + (a - v[4]) * HC[2]; v[2] = a; v[4] = b;
    const c = v[1] + (x - v[3]) * HC[1]; v[1] = x; const d = v[3] + (c - v[5]) * HC[3]; v[3] = c; v[5] = d; this.o[i] = b; this.o[i + 1] = d;
  }
  dn2(x0, x1) {
    const v = this.d; const a = v[0] + (x1 - v[2]) * HC[0]; v[0] = x1; const b = v[2] + (a - v[4]) * HC[2]; v[2] = a; v[4] = b;
    const c = v[1] + (x0 - v[3]) * HC[1]; v[1] = x0; const d = v[3] + (c - v[5]) * HC[3]; v[3] = c; v[5] = d; return (b + d) * 0.5;
  }
  down() {
    const o = this.o; const x0 = this.dn2(o[0], o[1]), x1 = this.dn2(o[2], o[3]); const u = this.e;
    let a = u[0] + (x1 - u[2]) * HB[0]; u[0] = x1; let b = u[2] + (a - u[4]) * HB[2]; u[2] = a; a = u[4] + (b - u[6]) * HB[4]; u[4] = b; u[6] = a;
    let c = u[1] + (x0 - u[3]) * HB[1]; u[1] = x0; let d = u[3] + (c - u[5]) * HB[3]; u[3] = c; c = u[5] + (d - u[7]) * HB[5]; u[5] = d; u[7] = c;
    return (a + c) * 0.5;
  }
  tanh(x, g, k) { this.up(x); const o = this.o; o[0] = tanh(o[0] * g) * k; o[1] = tanh(o[1] * g) * k; o[2] = tanh(o[2] * g) * k; o[3] = tanh(o[3] * g) * k; return this.down(); }
  // the dry part is mixed INSIDE the trip: outside, the few samples of latency would cancel the highs
  drive(x, g, k, w) { this.up(x); const o = this.o, d = 1 - w; k *= w; o[0] = tanh(o[0] * g) * k + o[0] * d; o[1] = tanh(o[1] * g) * k + o[1] * d; o[2] = tanh(o[2] * g) * k + o[2] * d; o[3] = tanh(o[3] * g) * k + o[3] * d; return this.down(); }
  fold(x, g, k) { this.up(x); const o = this.o; o[0] = Math.sin(o[0] * g) * k; o[1] = Math.sin(o[1] * g) * k; o[2] = Math.sin(o[2] * g) * k; o[3] = Math.sin(o[3] * g) * k; return this.down(); }
  // master: distortion, then asymmetric tape saturation (s = 0: none), in one trip
  tape(x, dg, dn, s, dry, w) {
    this.up(x); const o = this.o; const k = 1 / (1 + s * 0.35);
    for (let i = 0; i < 4; i++) { let y = tanh(o[i] * dg) * dn; if (s > 0) y = tanh(y * (1 + s) + s * 0.12 * y * y) * k; o[i] = w < 1 ? y * w + o[i] * dry * (1 - w) : y; } return this.down();
  }
  reset() { this.u.fill(0); this.v.fill(0); this.d.fill(0); this.e.fill(0); }
}

class SVF { // Simper/Cytomic trapezoidal SVF — stable under modulation
  constructor() { this.ic1 = 0; this.ic2 = 0; this.a1 = 1; this.a2 = 0; this.a3 = 0; this.k = 1; this.lp = 0; this.bp = 0; this.hp = 0; }
  set(fc, res) {
    const g = Math.tan(Math.PI * clamp(fc, 10, SR * 0.45) / SR);
    const k = 2 - 2 * clamp(res, 0, 0.985);
    this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  run(v0) {
    const v3 = v0 - this.ic2; const v1 = this.a1 * this.ic1 + this.a2 * v3; const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2;
    this.lp = v2; this.bp = v1; this.hp = v0 - this.k * v1 - v2; return v2;
  }
  reset() { this.ic1 = this.ic2 = 0; }
}

class Ladder { // 4-pole transistor-ladder style lowpass with tanh feedback (acid / bass)
  constructor() { this.s1 = this.s2 = this.s3 = this.s4 = this.y4 = 0; this.G = 0.1; this.k = 0; }
  set(fc, res) { const g = Math.tan(Math.PI * clamp(fc, 20, 14000) / SR); this.G = g / (1 + g); this.k = clamp(res, 0, 1) * 3.9; }
  run(x) {
    const G = this.G; const u = tanh(x - this.k * this.y4);
    let v = (u - this.s1) * G; const y1 = v + this.s1; this.s1 = y1 + v;
    v = (y1 - this.s2) * G; const y2 = v + this.s2; this.s2 = y2 + v;
    v = (y2 - this.s3) * G; const y3 = v + this.s3; this.s3 = y3 + v;
    v = (y3 - this.s4) * G; const y4 = v + this.s4; this.s4 = y4 + v;
    this.y4 = y4; return y4 * (1 + this.k * 0.45);
  }
  reset() { this.s1 = this.s2 = this.s3 = this.s4 = this.y4 = 0; }
}

// ---------------------------------------------------------------- parameters
class Params {
  constructor() { this.p = new Map(); }
  get(key, def = 0) { let x = this.p.get(key); if (!x) { x = { v: def, t: def, ramp: null }; this.p.set(key, x); } return x.v; }
  set(key, value, def = 0) { let x = this.p.get(key); if (!x) { x = { v: value, t: value, ramp: null }; this.p.set(key, x); } x.t = value; x.ramp = null; }
  jump(key, value) { this.set(key, value); this.p.get(key).v = value; }
  ramp(key, to, startF, durF) { let x = this.p.get(key); if (!x) { x = { v: to, t: to, ramp: null }; this.p.set(key, x); } x.ramp = { from: x.v, to, s: startF, d: Math.max(1, durF) }; }
  tick(frame) { // per block
    for (const x of this.p.values()) {
      if (x.ramp) { const r = x.ramp; const p = clamp((frame - r.s) / r.d, 0, 1); x.t = r.from + (r.to - r.from) * p; if (p >= 1) x.ramp = null; }
      x.v += (x.t - x.v) * 0.18;
    }
  }
}

// ---------------------------------------------------------------- voices
class Voice {
  constructor(ch) { this.ch = ch; this.active = false; this.age = 0; }
  start(ev, delay) { this.root = ev.r || 0; this.active = true; this.delay = delay; this.t = 0; this.note = ev.n; this.vel = ev.v; this.gate = Math.max(1, ev.d | 0); this.acc = ev.a; this.slide = ev.sl; this.x = ev.x | 0; this.age = 0; this.rel = false; this.init(ev); }
  init() {}
}

class KickVoice extends Voice { // models: 0 → 808 (long, soft) · 0.5 → 909 (punch) · 1 → FRENCH (layered, saturated)
  init() { this.ph = 0; this.ph2 = 0; this.amp = 1; this.hx = 0; this.hy = 0; }
  render(L, R, n, P) {
    const tp = P.t[0]; const model = tp.model ?? 0.5; const m808 = model < 0.34, mFr = model > 0.66;
    const tune = tp.tune ?? 0.45, dec = tp.decay ?? 0.4, drive = tp.drive ?? 0.3, clk = tp.click ?? 0.5, pitch = tp.pitch ?? 0.4;
    const f0 = (m808 ? 33 : 40) + tune * 30; const sweep = f0 * (2 + pitch * 10);
    const ta = decayCoef((m808 ? 0.32 : 0.13) + dec * (m808 ? 0.95 : 0.5)); const tpc = (m808 ? 0.026 : 0.007) + (1 - clk) * 0.012;
    const g = 1 + drive * (mFr ? 11 : m808 ? 2.5 : 5); const norm = 1 / tanh(g * 0.8); const hold = SR * (m808 ? 0.012 : 0.008);
    for (let i = this.delay; i < n; i++) {
      const tt = this.t / SR;
      const f = f0 + sweep * Math.exp(-tt / tpc) + f0 * 0.8 * Math.exp(-tt / 0.05);
      this.ph += f / SR; if (this.ph > 1) this.ph -= 1;
      let s = Math.sin(this.ph * TAU) * this.amp;
      if (mFr) { this.ph2 += 2 * f / SR; if (this.ph2 > 1) this.ph2 -= 1; s += Math.sin(this.ph2 * TAU) * 0.28 * Math.exp(-tt / 0.07); }
      if (this.t < SR * 0.0035) { const k = 1 - this.t / (SR * 0.0035); const nz = rnd(); this.hy = 0.6 * (this.hy + nz - this.hx); this.hx = nz; s += (this.hy * 0.8 + Math.sin(TAU * 3100 * tt) * 0.45) * clk * k * (m808 ? 0.4 : 1); }
      if (this.t > hold) this.amp *= ta;
      let y = tanh(s * g * this.vel) * norm * 0.8;
      if (mFr) y = tanh(y * 1.5) * 0.85;
      L[i] += y; R[i] += y; this.t++;
      if (this.amp < 0.0005) { this.active = false; break; }
    }
    this.delay = 0;
  }
}

class SnareVoice extends Voice {
  init() {
    this.bp = new SVF(); this.hp = new SVF(); this.ph1 = 0; this.ph2 = 0; this.ph3 = 0; this.ph4 = 0; this.env = 1; this.nenv = 1; this.kind = this.note;
    this.f1 = 0; this.f2 = 0;
  }
  render(L, R, n, P) {
    const tp = P.t[1]; const drum = this.kind === 38 && P.snr; /* SNARE: DRUM = a skin that is hit, not a clap: more body, less rattle, no bursts */ const tune = 0.7 + tp.tune * 0.7; const dec = tp.decay; const g = 1 + tp.drive * 6; const norm = 1 / tanh(g * 0.7);
    if (this.t === 0 || this.cr === undefined) {
      if (this.kind === 39) this.bp.set(1100 * tune, 0.55); else if (this.kind === 37) this.bp.set(2400 * tune, 0.75); else this.bp.set(1800 + tp.tone * 4000, 0.35);
      this.hp.set(this.kind === 37 ? 600 : 300, 0.1); this.cr = 1;
      this.bodyC = decayCoef(0.06 + dec * 0.06); this.noiseC = decayCoef(this.kind === 39 ? 0.12 + dec * 0.35 : this.kind === 37 ? 0.05 + dec * 0.15 : 0.08 + dec * 0.25); if (drum) { this.bodyC = decayCoef(0.1 + dec * 0.1); this.noiseC = decayCoef(0.05 + dec * 0.13); }
    }
    if (this.kind !== 38 && this.nenv < 1e-5) { for (let i = this.delay; i < n; i++) rnd(); this.t += n - this.delay; this.delay = 0; return; } // a clap / perc that has faded out (-100 dB) costs nothing; it keeps its place and its random numbers, so everything else plays exactly as before
    for (let i = this.delay; i < n; i++) {
      const tt = this.t / SR; let s = 0;
      if (this.kind === 38) { // snare: two pitched body oscillators + filtered noise (+ clap bursts & metal ring by LAYER)
        this.ph1 += 182 * tune * (1 + 0.6 * Math.exp(-tt / 0.008)) / SR; this.ph2 += 182 * tune * 1.74 * (1 + 0.4 * Math.exp(-tt / 0.006)) / SR;
        const tri = (p) => { const x = p % 1; return 4 * Math.abs(x - 0.5) - 1; };
        const body = (tri(this.ph1) * 0.75 + Math.sin(this.ph2 * TAU) * 0.35) * this.env;
        const ck = P.cleanKit || 0; // CLEAN KIT: less hiss, more body
        this.hp.run(rnd()); let nz = this.bp.run(rnd()) * 1.6 + this.hp.hp * (0.3 - ck * 0.18); // the bright noise is the HIGH-pass output (run() returns the low-pass)
        const layer = drum ? 0 : tp.layer ?? 0; if (drum) nz *= 0.7;
        if (layer > 0.01) { const ms = tt * 1000; const burst = ms < 26 ? Math.exp(-(ms % 9) / 1.8) : 0; nz += this.bp.bp * burst * layer * 2.2; this.ph3 = (this.ph3 || 0) + 540 * tune / SR; this.ph4 = (this.ph4 || 0) + 805 * tune / SR; nz += Math.sin(this.ph3 * TAU) * Math.sin(this.ph4 * TAU) * Math.exp(-tt / 0.05) * layer * 0.7; }
        const snap = tp.snap ?? 0.5; s = body * (1.2 - snap * 0.7 + ck * 0.3) * (drum ? 1.45 : 1) + nz * this.nenv * (0.6 + snap * 1.3) * (1 - ck * 0.42) + (this.t < SR * 0.003 ? rnd() * 0.8 * snap * (1 - ck * 0.5) : 0); this.env *= this.bodyC; this.nenv *= this.noiseC;
      } else if (this.kind === 39) { // clap: 4 bursts then tail
        const ms = tt * 1000; let e;
        if (ms < 33) { const k = ms % 11; e = Math.exp(-k / 2.2) * 1.1; } else { e = this.nenv; this.nenv *= this.noiseC; }
        s = this.bp.run(rnd()) * e * 2.2;
      } else { // metallic perc: ring mod + click
        this.ph1 += 317 * tune / SR; this.ph2 += 317 * tune * 1.483 / SR;
        const rm = Math.sin(this.ph1 * TAU) * Math.sign(Math.sin(this.ph2 * TAU));
        s = (this.bp.run(rm + rnd() * 0.3) * 1.5 + rm * 0.3) * this.nenv; this.nenv *= this.noiseC;
      }
      const y = tanh(s * g * this.vel) * norm * 0.95;
      L[i] += y; R[i] += y; this.t++;
      if (this.t > SR * 0.02 && this.nenv < 0.0007 && this.env < 0.001) { this.active = false; break; }
    }
    this.delay = 0;
  }
}

const HAT_RATIOS = [1, 1.4828, 1.8003, 2.5464, 2.6301, 3.8968];
class HatVoice extends Voice { // closed 42 · open 46 · ride/tin 51 · crash 49
  init() { this.ph = new Float64Array(6); this.bp = new SVF(); this.hp = new SVF(); this.bpR = new SVF(); this.hpR = new SVF(); this.env = 1; this.set = false; }
  render(L, R, n, P) {
    const tp = P.t[2]; const crash = this.note === 49, ride = this.note === 51;
    if (!this.set) {
      const base = (ride ? 310 : crash ? 260 : 205) * (0.75 + tp.tune * 0.6);
      this.inc = HAT_RATIOS.map((r) => base * r / SR);
      const ckH = P.cleanKit || 0; const bpf = (crash ? 6000 : ride ? 6500 : 8500) * (1 - ckH * 0.16); const hpf = crash ? 2600 : ride ? 3500 : 4800;
      this.bp.set(bpf, 0.12); this.hp.set(hpf, 0.1); this.bpR.set(bpf * 1.07, 0.12); this.hpR.set(hpf, 0.1);
      const d = this.note === 42 ? 0.035 + tp.decay * 0.08 : this.note === 46 ? 0.22 + tp.decay * 0.45 : ride ? 0.5 + tp.decay * 0.6 : 0.9 + tp.decay * 1.2;
      this.c = decayCoef(d); this.set = true;
      this.mixN = (crash ? 0.75 : Math.min(0.85, 0.35 + tp.tone * 0.6)) * (1 - ckH * 0.45); /* clean kit: more metal, less hiss */ this.pan = ride ? 0.35 : this.note === 46 ? -0.15 : crash ? 0 : 0.12;
      this.gain = crash ? 0.9 : ride ? 0.55 : this.note === 46 ? 0.85 : 1;
    }
    const g = 1 + tp.drive * 3; const lg = Math.sqrt(0.5 - this.pan * 0.5), rg = Math.sqrt(0.5 + this.pan * 0.5);
    for (let i = this.delay; i < n; i++) {
      let m = 0; for (let k = 0; k < 6; k++) { this.ph[k] += this.inc[k]; if (this.ph[k] > 1) this.ph[k] -= 1; m += this.ph[k] < 0.5 ? 1 : -1; }
      const metal = m * 0.17 * (1 - this.mixN);
      this.bp.run(metal + rnd() * this.mixN * 0.7); this.hp.run(this.bp.bp * 2.2 + this.bp.hp * 0.35);
      let yl = this.hp.hp, yr = yl;
      if (crash) { this.bpR.run(metal + rnd() * this.mixN * 0.7); this.hpR.run(this.bpR.bp * 2.2 + this.bpR.hp * 0.35); yr = this.hpR.hp; }
      const a = this.t < 24 ? this.t / 24 : 1; const e = this.env * a * this.vel * this.gain;
      const ol = tanh(yl * e * g * 2.6) * 1.1, or = tanh(yr * e * g * 2.6) * 1.1;
      L[i] += ol * lg * 1.2; R[i] += or * rg * 1.2; this.env *= this.c; this.t++;
      if (this.env < 0.0008) { this.active = false; break; }
    }
    this.delay = 0;
  }
}

// ---------------------------------------------------------------- DRUMS: NEW — layered hits, drawn from nothing (no samples)
// Each classic voice owns one of these, built once; a hit only resets it. With DRUMS: CLASSIC none of this runs.
const SINT = new Float64Array(4098); for (let i = 0; i < 4098; i++) SINT[i] = Math.sin(TAU * i / 4096);
function sn(x) { const y = (x + 8) * 4096, i = y | 0, j = i & 4095; return SINT[j] + (SINT[j + 1] - SINT[j]) * (y - i); } // a sine of x turns (x > -8)
const fall = (s) => Math.exp(-1 / (s * SR)); // one sample of a decay with this time constant
class Ring { // one ringing mode of a skin or a stick
  constructor() { this.a = this.b = this.g = this.y1 = this.y2 = 0; }
  set(f, t60, g) { const r = Math.pow(0.001, 1 / (t60 * SR)), w = TAU * Math.min(f, SR * 0.42) / SR; this.a = 2 * r * Math.cos(w); this.b = -r * r; this.g = g * Math.sin(w); this.y1 = this.y2 = 0; }
  run(x) { const y = x * this.g + this.a * this.y1 + this.b * this.y2; this.y2 = this.y1; this.y1 = y; return y; }
}
class NewKick { // the beater, a skin that drops in two stages, the weight under it — then one saturation for all three
  constructor() { this.os = new Os4(); this.lp = new SVF(); this.bp = new SVF(); this.e = new Float64Array(6); this.c = new Float64Array([0.011, 0.042, 0.0016, 0.05, 0.075, 0.0034].map(fall)); }
  hit(ev, P) {
    const tp = P.t[0], dec = tp.decay ?? 0.4, drive = tp.drive ?? 0.3; this.clk = tp.click ?? 0.5; this.f0 = 43 + (tp.tune ?? 0.45) * 16; this.drop = 2.2 + (tp.pitch ?? 0.4) * 2.4;
    this.hold = (0.045 + dec * 0.06) * SR; this.tail = fall(0.045 + dec * 0.11); this.g = 1.5 + drive * 4.5; this.k = 1 / tanh(this.g); this.v = ev.v; this.t = 0; this.ph = 0; this.amp = 1; this.e.fill(1);
    this.os.reset(); this.lp.reset(); this.bp.reset(); this.lp.set(5200 + this.clk * 5200, 0.05); this.bp.set(3400, 0.5);
  }
  run(L, R, from, n) {
    const e = this.e, c = this.c;
    for (let i = from; i < n; i++) {
      const t = this.t; this.ph += (this.f0 * (1 + this.drop * e[0] + 0.95 * e[1]) + 900 * e[2]) / SR; if (this.ph > 1) this.ph -= 1;
      if (t < this.hold) this.amp = 1 - 0.18 * t / this.hold; else this.amp = (t - this.hold < 1 ? 0.82 : this.amp) * this.tail; // the body stays up, then lets go: that is the weight
      let s = sn(this.ph) * this.amp; if (t < SR * 0.02) { this.bp.run(rnd()); s += this.bp.bp * 4.2 * this.clk * e[5]; } // the beater is filtered: a knock, not a hiss
      s += sn(this.ph * 3 + 0.0955) * 0.3 * e[3] + sn(this.ph * 2 + 0.0477) * 0.28 * e[4];
      s = this.lp.run(this.os.drive(s * this.v + 0.1 * this.amp, this.g, this.k, 0.86) - 0.1 * this.amp) * 0.86; if (t < 20) s *= t / 20;
      L[i] += s; R[i] += s; for (let k = 0; k < 6; k++) e[k] *= c[k]; this.t++; if (this.amp < 0.0006) return false;
    }
    return true;
  }
}
const SHELL = [[0.0071, 0.5, 0.2], [0.0113, 0.2, 0.46], [0.0172, 0.4, 0.14], [0.0239, 0.14, 0.36], [0.0317, 0.28, 0.1], [0.0403, 0.09, 0.24], [0.0521, 0.17, 0.15], [0.0673, 0.1, 0.13]];
const TOMS = { 41: 82, 43: 104, 45: 132, 47: 168 }, SKIN = [[188, 0.15, 1], [299, 0.12, 0.75], [402, 0.09, 0.6], [563, 0.07, 0.5], [811, 0.05, 0.4]], STICK = [[520, 0.05, 0.8], [1180, 0.045, 1], [1710, 0.04, 0.9], [2890, 0.022, 0.5]];
class NewSnare { // 38 snare · 37 rim · 41 43 45 47 toms: a skin, its wires a moment later, a small hard room shut at once
  constructor() { this.m = [0, 1, 2, 3, 4].map(() => new Ring()); this.w = new SVF(); this.w2 = new SVF(); this.ck = new SVF(); this.os = new Os4(); this.e = new Float64Array(6); this.c = new Float64Array(6); let z = 1024; while (z < SR * 0.075) z *= 2; this.rb = new Float32Array(z); this.z = z - 1; this.dl = SHELL.map((q) => Math.round(q[0] * SR)); }
  hit(ev, P) {
    const tp = P.t[1], k = ev.n, dec = tp.decay ?? 0.3, tone = tp.tone ?? 0.5, v = ev.v, c = this.c; this.tune = 0.8 + (tp.tune ?? 0.5) * 0.4; this.v = v; this.t = 0; this.ph = 0; this.rim = k === 37; this.tom = TOMS[k] || 0;
    const set = this.tom ? [] : this.rim ? STICK : SKIN; this.nm = set.length; for (let j = 0; j < set.length; j++) this.m[j].set(set[j][0] * this.tune, (set[j][1] + (!j && !this.rim ? dec * 0.1 : 0)) * (this.rim ? tp.len || 1 : 1), set[j][2]);
    for (const f of [this.w, this.w2, this.ck, this.os]) f.reset(); this.w.set(1150 + tone * 800 + v * 350, 0.15); this.w2.set(3600 + v * 1500, 0.1); this.ck.set(1500, 0.1); const wire = 0.034 + dec * 0.05 + v * 0.016;
    this.e.fill(1); if (this.tom) { c[0] = fall(0.03); c[1] = fall(0.1 + dec * 0.1); c[2] = fall(0.05); c[3] = fall(0.006); } else { c[0] = fall(0.0012); c[1] = fall(wire * 0.42); c[2] = fall(wire); c[3] = 1; }
    this.wl = 1 + (tp.snap ?? 0.5) * 1.1; this.g = 1.1 + (tp.drive ?? 0.3) * 2.6; this.k = 0.86 / tanh(this.g); this.end = Math.round(SR * (this.rim ? 0.2 * Math.max(1, tp.len || 1) : this.tom ? 0.55 : 0.34));
  }
  run(L, R, from, n) {
    const e = this.e, c = this.c, rim = this.rim, tom = this.tom, stop = SR * 0.0022;
    for (let i = from; i < n; i++) {
      const t = this.t, nz = t < SR * 0.3 ? rnd() : 0; let s = 0;
      if (tom) { this.ph += tom * this.tune * (1 + 0.55 * e[0]) / SR; this.ck.run(nz); s = sn(this.ph) * e[1] * 1.05 + sn(this.ph * 1.59) * 0.3 * e[2] + this.ck.bp * 0.9 * e[3]; }
      else {
        const hit = t < stop ? sn(t / stop * 0.5) * (rim ? 0.3 : 0.05) + nz * (rim ? 0.05 : 0.035) : 0; for (let j = 0; j < this.nm; j++) s += this.m[j].run(hit); if (rim) s *= 1.5;
        else { this.w.run(nz); this.w2.run(this.w.hp); s += this.w2.lp * (1 - e[0]) * (0.72 * e[1] + 0.28 * e[2]) * this.wl; }
      }
      s = this.os.tanh(s * this.v, this.g, this.k); let l = s, r = s;
      if (!rim) { this.rb[t & this.z] = s; const gate = t < SR * 0.1 ? 1 : 1 - (t / SR - 0.1) / 0.035; if (gate > 0) { let a = 0, b = 0; for (let j = 0; j < 8; j++) { const at = t - this.dl[j]; if (at < 0) break; const q = this.rb[at & this.z]; a += q * SHELL[j][1]; b += q * SHELL[j][2]; } const wet = (tom ? 0.3 : 0.42) * gate; l += a * wet; r += b * wet; } }
      const f = (t > this.end - 400 ? (this.end - t) / 400 : 1) * 0.8; L[i] += l * f; R[i] += r * f; for (let k = 0; k < 4; k++) e[k] *= c[k]; if (++this.t >= this.end) return false;
    }
    return true;
  }
}
const PLATES = [1, 1.342, 1.5, 1.84, 2.11, 2.47, 2.83, 3.37, 3.91, 4.42, 5.13, 5.87];
class NewHat { // plates that shake each other (no square waves, hardly any noise); the top dies before the rest
  constructor() { this.i = new Float64Array(12); this.p = new Float64Array(12); this.q = new Float64Array(12); this.pan = new Float64Array(12); for (const k of ['hl', 'hr', 'nf', 'tl', 'tr']) this[k] = new SVF(); this.e = new Float64Array(4); this.c = new Float64Array(4); }
  hit(ev, P) {
    const tp = P.t[2], k = ev.n, open = k === 46, crash = k === 49, ride = k === 51, v = ev.v, dec = tp.decay ?? 0.3; const base = (crash ? 1480 : ride ? 1720 : 2350) * (0.85 + (tp.tune ?? 0.5) * 0.3); this.np = crash || ride ? 12 : 8;
    for (let j = 0; j < 12; j++) { this.i[j] = base * PLATES[j] / SR; this.p[j] = rinit(); this.q[j] = rinit(); this.pan[j] = Math.sin(j * 2.4) * (crash ? 0.7 : 0.28); } for (const f of ['hl', 'hr', 'nf', 'tl', 'tr']) this[f].reset();
    const h = crash ? 2400 : ride ? 3600 : 6200 + (1 - v) * 900; this.hl.set(h, 0.05); this.hr.set(h * 1.03, 0.05); this.nf.set(crash ? 5200 : 8600, 0.3);
    const d = k === 42 ? 0.017 + dec * 0.022 + v * 0.008 : open ? 0.1 + dec * 0.12 : ride ? 0.34 * (tp.len || 1) : 0.5 + dec * 0.3; this.end = d * 7 * SR; this.top = (crash ? 5000 : 7000) + 9500 * v; this.nz = crash ? 1.5 : 0.75; this.gn = v * (k === 42 ? 1.5 : open ? 1.35 : ride ? 0.6 : 0.8);
    this.e.fill(1); const c = this.c; c[0] = fall(d * 0.55); c[1] = fall(d * 1.35); c[2] = fall(0.05); c[3] = fall(d * 1.1); this.t = 0; this.choke = 1; this.ch = 1; this.dg = tp.dirt || 1; this.dl = 0.8 / Math.pow(this.dg, 0.7);
  }
  run(L, R, from, n) {
    const dg = this.dg, dl = this.dl, e = this.e, c = this.c, np = this.np, kn = 2.1 / np;
    for (let i = from; i < n; i++) {
      const t = this.t; if (!(t & 31)) { const f = Math.max(3500, this.top * (0.35 + 0.65 * e[3])); this.tl.set(f, 0); this.tr.set(f, 0); }
      let a = 0, b = 0; const sh = (0.5 + 1.4 * e[2]) / TAU; this.nf.run(rnd());
      for (let j = 0; j < np; j++) { const d = this.i[j]; let p = this.p[j] + d, q = this.q[j] + d * 0.7183; if (p > 1) p -= 1; if (q > 1) q -= 1; this.p[j] = p; this.q[j] = q; const x = sn(p + sn(q) * sh), w = x * this.pan[j]; a += x - w; b += x + w; }
      const z = this.nf.bp * this.nz; this.hl.run(a * kn + z); this.hr.run(b * kn + z); this.tl.run(this.hl.hp); this.tr.run(this.hr.hp); this.ch *= this.choke;
      const g = (t < 14 ? t / 14 : 1) * (0.65 * e[0] + 0.35 * e[1]) * this.gn * this.ch * (t > this.end - 300 ? (this.end - t) / 300 : 1);
      L[i] += tanh(this.tl.lp * g * 1.5 * dg) * dl; R[i] += tanh(this.tr.lp * g * 1.5 * dg) * dl; for (let k = 0; k < 4; k++) e[k] *= c[k]; if (++this.t >= this.end || this.ch < 0.001) return false;
    }
    return true;
  }
}
const KIT = [NewKick, NewSnare, NewHat];
const OWN = { t: [{}, {}, {}] }; // a drum tuned by hand in COMPOSE: [tune, length, dirt] away from the sound of the kit
function kitStart(v, e, P) { v.nw = P.kit && v.k2 && e.n !== 39 ? v.k2 : null; if (!v.nw) return; const kb = P.t[v.ch], q = e.k || [0, 0, 0], k = [(kb.tune ?? 0.5) - 0.5 + q[0], (kb.decay ?? 0.5) - 0.5 + q[1], (kb.drive ?? 0.5) - 0.5 + q[2]]; const t = Object.assign(OWN.t[v.ch], kb, { tune: 0.5, decay: 0.35, drive: 0.3 }); t.tune = clamp((t.tune ?? 0.5) + k[0] * 2, -0.6, 1.6); t.len = Math.pow(3, k[1] * 2); t.dirt = Math.pow(6, k[2] * 2); t.decay = clamp((t.decay ?? 0.35) * Math.pow(4, k[1] * 2), 0, 2); t.drive = clamp((t.drive ?? 0.3) + k[2] * 1.6, 0, 1.4); v.nw.hit(e, OWN); } // the clap lane keeps the sound it had
function kitRender(v, L, R, n) { v.active = v.nw.run(L, R, v.delay, n); v.t = v.nw.t; v.delay = 0; }

// ---------------------------------------------------------------- MOOG-STYLE MONOSYNTH (bass channel)
// 3 drifting oscillators → soft drive → nonlinear 4-pole ladder (2× oversampled, tanh per stage) → amp.
class MoogLadder {
  constructor() { this.s1 = this.s2 = this.s3 = this.s4 = 0; this.g = 0.1; this.r = 0; }
  set(fc, res) { this.g = Math.min(0.92, 1 - Math.exp(-TAU * clamp(fc, 20, 18000) / (2 * SR))); this.r = clamp(res, 0, 1) * 4.1; }
  run(x) {
    for (let k = 0; k < 2; k++) {
      const inp = tanh(x - this.r * this.s4);
      this.s1 += this.g * (inp - tanh(this.s1));
      this.s2 += this.g * (tanh(this.s1) - tanh(this.s2));
      this.s3 += this.g * (tanh(this.s2) - tanh(this.s3));
      this.s4 += this.g * (tanh(this.s3) - tanh(this.s4));
    }
    return this.s4 * (1 + this.r * 0.32);
  }
  reset() { this.s1 = this.s2 = this.s3 = this.s4 = 0; }
}
class BassVoice extends Voice { // MOOG: mono, legato, glide
  init(ev) {
    if (!this.f) { this.f = new MoogLadder(); this.p1 = rinit(); this.p2 = rinit(); this.p3 = 0; this.amp = 0; this.fenv = 0; this.freq = mtof(ev.n); this.d1 = 0; this.d2 = 0; this.hp = 0; this.hx = 0; }
    this.target = mtof(ev.n);
    if (!this.slide || !this.wasOn) { this.fenv = 1; this.fatk = 0; if (!this.wasOn) this.freq = this.target; }
    if (this.x === 2) { this.fenv = 0; this.amp = 0; } // REVERSE starts from silence
    this.pop = this.x === 1 ? 1 : 0; this.slapEnv = 1; this.wasOn = true; this.cr = 0;
  }
  render(L, R, n, P) {
    const tp = P.t[3]; const acut = P.ac[3]; const chaos = P.chaosMod; const fine = P.fine; this.os = this.os || new Os4();
    const wv = tp.wave ?? 0, subL = tp.sub ?? 0.55, envAmt = tp.env ?? 0.55, sus = 0.12;
    const glide = this.slide ? 1 - Math.exp(-1 / ((0.02 + (tp.glide ?? 0.3) * 0.15) * SR)) : 1 - Math.exp(-1 / (0.002 * SR));
    const tb = P.touch > 0 ? Math.pow(2, P.touch * (this.vel - 0.8) * 3) : 1; const base = 38 * tb * Math.pow(2, clamp(tp.cutoff + acut, 0, 1) * 8.2);
    const X = this.x; // articulation: 0 normal · 1 SLAP · 2 REVERSE
    const fdec = X === 1 ? decayCoef(0.035 + (tp.decay ?? 0.45) * 0.12) : decayCoef(0.04 + (tp.decay ?? 0.45) * 0.9); const acc = this.vel > 0.95 ? 1.35 : X === 1 ? 1.25 : 1;
    const popC = decayCoef(0.012), slapC = decayCoef(0.16); const revLen = Math.max(1, this.gate);
    const drive = 1 + (tp.drive ?? 0.4) * 2.5 * tb;
    const aAtk = 1 - Math.exp(-1 / (0.0025 * SR)), aRel = 1 - Math.exp(-1 / (0.03 * SR));
    for (let i = this.delay; i < n; i++) {
      this.freq += (this.target - this.freq) * glide;
      if ((this.cr++ & 15) === 0) {
        this.d1 = clamp(this.d1 * 0.995 + rnd() * 0.0006, -0.004, 0.004); this.d2 = clamp(this.d2 * 0.995 + rnd() * 0.0006, -0.004, 0.004); // analog drift
        const key = Math.pow(this.freq / 110, 0.45);
        const e = X === 2 ? Math.pow(Math.min(1, this.t / revLen), 2.2) * 0.9 : this.fenv * acc; this.f.set(base * key * Math.pow(2, (X === 1 ? envAmt * 5.5 + 1.2 : envAmt * 5.5) * e + chaos * 0.6), tp.res ?? 0.35);
      }
      const bnd = P.bend[3]; const f1 = this.freq * (1 + this.d1) * bnd, f2 = this.freq * 1.0035 * (1 + this.d2) * bnd;
      const dt1 = f1 / SR, dt2 = f2 / SR;
      this.p1 += dt1; if (this.p1 >= 1) this.p1 -= 1; this.p2 += dt2; if (this.p2 >= 1) this.p2 -= 1; this.p3 += dt1 * 0.5; if (this.p3 >= 1) this.p3 -= 1;
      const o1 = 2 * this.p1 - 1 - blep(this.p1, dt1);
      const saw2 = 2 * this.p2 - 1 - blep(this.p2, dt2);
      let sq2 = this.p2 < 0.5 ? 1 : -1; sq2 += blep(this.p2, dt2) - blep((this.p2 + 0.5) % 1, dt2);
      const o2 = saw2 * (1 - wv) + sq2 * wv;
      const model = tp.model ?? 0;
      let o3 = this.p3 < 0.5 ? 1 : -1; o3 += blep(this.p3, dt1 * 0.5) - blep((this.p3 + 0.5) % 1, dt1 * 0.5);
      let mix;
      if (model > 0.33 && model <= 0.66) { // FM bass: 2-op, index follows the filter envelope
        this.pm = (this.pm || 0) + f1 * (wv > 0.5 ? 2 : 1) / SR; if (this.pm >= 1) this.pm -= 1;
        mix = (Math.sin(this.p1 * TAU + (0.6 + envAmt * 5) * (0.25 + this.fenv) * Math.sin(this.pm * TAU)) * 0.8 + o3 * subL * 0.55) * 0.6;
      } else mix = (o1 * 0.55 + o2 * 0.45 + o3 * subL * 0.7) * 0.5;
      const gateOn = this.t < this.gate;
      if (X === 2) { // REVERSE: amplitude swells over the whole note (like a reversed sample), then a 4 ms cut
        const ph = Math.min(1, this.t / revLen); const tgt = gateOn ? ph * ph * (3 - 2 * ph) * 0.95 + 0.05 * ph : 0;
        this.amp += (tgt - this.amp) * (gateOn ? 0.02 : 0.006);
      } else this.amp += ((gateOn ? 1 : 0) - this.amp) * (gateOn ? (X === 1 ? 0.25 : aAtk) : aRel);
      this.fenv = gateOn ? sus + (this.fenv - sus) * fdec : this.fenv * fdec;
      let y = this.f.run(tanh(mix * drive)) * this.amp * this.vel * 1.35;
      if (X === 1) { // SLAP: thumb body decays to a lower sustain, and a bright string "pop" bypasses the filter
        y *= 0.5 + 0.7 * this.slapEnv; this.slapEnv *= slapC;
        if (this.pop > 0.001) { y += (o1 * 0.6 + o2 * 0.4) * this.pop * this.vel * 0.42; this.pop *= popC; }
      }
      if (model > 0.66) { const fg = 1.6 + (tp.drive ?? 0.4) * 3; const y0 = y; if (fine < 1) y = Math.sin(y0 * fg) * 0.75; if (fine > 0) { const z = this.os.fold(y0, fg, 0.75); y = fine < 1 ? y + (z - y) * fine : z; } } // saturated / folded bass
      this.hp = 0.9985 * (this.hp + y - this.hx); this.hx = y; y = this.hp; // DC/rumble guard
      L[i] += y; R[i] += y; this.t++;
      if (!gateOn && this.amp < 0.0004) { this.active = false; this.wasOn = false; break; }
    }
    this.delay = 0;
  }
}

class AcidVoice extends Voice { // 303-ish
  init(ev) {
    if (!this.f) { this.f = new Ladder(); this.p = 0; this.amp = 0; this.freq = mtof(ev.n); this.fenv = 1; this.hp = new SVF(); this.hp.set(40, 0.1); }
    this.target = mtof(ev.n); if (!this.slide || !this.wasOn) { this.fenv = 1; if (!this.wasOn) this.freq = this.target; } this.wasOn = true; this.cr = 0;
  }
  render(L, R, n, P) {
    const tp = P.t[4]; const acut = P.ac[4]; const chaos = P.chaosMod; const fine = P.fine; this.os = this.os || new Os4();
    const glide = this.slide ? 1 - Math.exp(-1 / (0.06 * SR)) : 1;
    const accent = this.acc ? 1 : 0;
    const base = 70 * Math.pow(2, clamp(tp.cutoff + acut, 0, 1) * 6.5);
    const envAmt = (0.5 + tp.env * 6) * (1 + accent * 0.8);
    const envC = decayCoef(accent ? 0.12 : 0.18 + (1 - tp.env) * 0.35);
    const g = 1 + tp.drive * 8; const norm = 1 / tanh(g * 0.5); const mk = 1 + clamp(tp.res, 0, 1) * 0.8; // resonance make-up gain (the ladder loses body as resonance rises)
    const atk = 1 - Math.exp(-1 / (0.002 * SR)), rel = 1 - Math.exp(-1 / (0.012 * SR));
    for (let i = this.delay; i < n; i++) {
      this.freq += (this.target - this.freq) * glide;
      if ((this.cr++ & 15) === 0) this.f.set(base * Math.pow(this.freq / 110, 0.5) * (1 + envAmt * this.fenv) * Math.pow(2, chaos), clamp(tp.res + accent * 0.1, 0, 0.97)); // key tracking: high lines keep their bite
      const dt = this.freq / SR; this.p += dt; if (this.p >= 1) this.p -= 1;
      const saw = (2 * this.p - 1 - blep(this.p, dt)) * (1 - (tp.wave ?? 0)) + ((this.p < 0.5 ? 0.9 : -0.9) + (fine > 0 ? (blep(this.p, dt) - blep((this.p + 0.5) % 1, dt)) * 0.9 * fine : 0)) * (tp.wave ?? 0);
      const gateOn = this.t < this.gate || (this.slide && this.t < this.gate + SR * 0.01);
      this.amp += ((gateOn ? 1 : 0) - this.amp) * (gateOn ? atk : rel);
      const x = this.f.run(saw * 0.8) * this.amp * this.vel * (1 + accent * 0.35);
      let xd = fine < 1 ? tanh(x * g * mk) * norm * 0.95 : 0; if (fine > 0) { const z = this.os.tanh(x, g * mk, norm * 0.95); xd += (z - xd) * fine; } this.hp.run(xd); const y = this.hp.hp; // DC guard: the HIGH-pass output (run() returns the low-pass)
      L[i] += y; R[i] += y; this.fenv *= envC; this.t++;
      if (!gateOn && this.amp < 0.0005) { this.active = false; this.wasOn = false; break; }
    }
    this.delay = 0;
  }
}

class RiffVoice extends Voice { // distorted 3-saw stereo synth
  init(ev) {
    this.fl = this.fl || new SVF(); this.fr = this.fr || new SVF(); this.p = [rinit(), rinit(), rinit(), rinit()];
    this.amp = 0; this.fenv = 1; this.freq = mtof(ev.n); this.cr = 0;
  }
  render(L, R, n, P) {
    const tp = P.t[5]; const acut = P.ac[5]; const chaos = P.chaosMod;
    const det = 0.002 + tp.detune * 0.012; const r = [1 - det, 1 + det, 1, 2.0];
    const tb = P.touch > 0 ? Math.pow(2, P.touch * (this.vel - 0.8) * 4.5) : 1; const fc = 180 * tb * Math.pow(2, clamp(tp.cutoff + acut, 0, 1) * 6.4); const envC = decayCoef(0.12 + tp.res * 0.1);
    const atk = 1 - Math.exp(-1 / ((0.001 + (tp.attack ?? 0) * 0.25) * SR)), rel = 1 - Math.exp(-1 / ((0.02 + (tp.release ?? 0.2) * 0.6) * SR));
    const a = this.acc ? 1.25 : 1; const wv = tp.wave ?? 0, octL = tp.oct ?? 0.5, bpMode = (tp.ftype ?? 0) > 0.5;
    for (let i = this.delay; i < n; i++) {
      if ((this.cr++ & 15) === 0) { const f = fc * (1 + 3.5 * this.fenv * a) * Math.pow(2, chaos * 0.8); this.fl.set(f, tp.res * 0.7); this.fr.set(f * 1.03, tp.res * 0.7); }
      let s0 = 0, s1 = 0, s2 = 0;
      for (let k = 0; k < 4; k++) {
        const dt = this.freq * P.bend[5] * r[k] / SR; this.p[k] += dt; if (this.p[k] >= 1) this.p[k] -= 1;
        const saw = 2 * this.p[k] - 1 - blep(this.p[k], dt); let sq = this.p[k] < 0.5 ? 1 : -1; if (P.hd && wv > 0) sq += blep(this.p[k], dt) - blep((this.p[k] + 0.5) % 1, dt); /* HD: rounded edges */
        const v = k === 3 ? saw * octL : saw * (1 - wv) + sq * wv * 0.85;
        if (k === 0) s0 = v; else if (k === 1) s1 = v; else if (k === 2) s2 = v; else s2 += v * 0.6;
      }
      const gateOn = this.t < this.gate;
      this.amp += ((gateOn ? (this.t < SR * 0.08 ? 1 : 0.82) : 0) - this.amp) * (gateOn ? atk : rel);
      this.fl.run(s0 * 0.5 + s2 * 0.4); this.fr.run(s1 * 0.5 + s2 * 0.4);
      const l = (bpMode ? this.fl.bp * 1.6 : this.fl.lp) * this.amp * this.vel; const rr = (bpMode ? this.fr.bp * 1.6 : this.fr.lp) * this.amp * this.vel;
      L[i] += l * 0.78; R[i] += rr * 0.78; this.fenv *= envC; this.t++;
      if (!gateOn && this.amp < 0.0005) { this.active = false; break; }
    }
    this.delay = 0;
  }
}

class StabVoice extends Voice { // pluck chord voice
  init(ev) { this.f = this.f || new SVF(); this.p1 = rinit(); this.p2 = rinit(); this.amp = 1; this.fenv = 1; this.freq = mtof(ev.n); this.cr = 0; this.pan = ((ev.n * 7) % 5 - 2) * 0.18; }
  render(L, R, n, P) {
    const tp = P.t[6]; const acut = P.ac[6]; const fine = P.fine; if (!this.os) this.os = new Os4(); if (this.t === 0) this.os.reset();
    const tb = P.touch > 0 ? Math.pow(2, P.touch * (this.vel - 0.8) * 4.5) : 1; const fc = 250 * tb * Math.pow(2, clamp(tp.cutoff + acut, 0, 1) * 5.8); const ac = decayCoef(0.08 + tp.decay * 0.5); const fcC = decayCoef(0.05 + tp.decay * 0.2);
    const lg = Math.sqrt(0.5 - this.pan * 0.5), rg = Math.sqrt(0.5 + this.pan * 0.5);
    for (let i = this.delay; i < n; i++) {
      if ((this.cr++ & 15) === 0) this.f.set(fc * (1 + 5 * this.fenv), tp.res * 0.8);
      const dt = this.freq / SR, dt2 = dt * 1.006;
      this.p1 += dt; if (this.p1 >= 1) this.p1 -= 1; this.p2 += dt2; if (this.p2 >= 1) this.p2 -= 1;
      const wv = tp.wave ?? 0; const s = ((2 * this.p1 - 1 - blep(this.p1, dt)) + (2 * this.p2 - 1 - blep(this.p2, dt2))) * (1 - wv) + ((this.p1 < 0.5 ? 1 : -1) + (this.p2 < 0.5 ? 1 : -1) + (fine > 0 && wv > 0 ? (blep(this.p1, dt) - blep((this.p1 + 0.5) % 1, dt) + blep(this.p2, dt2) - blep((this.p2 + 0.5) % 1, dt2)) * fine : 0)) * wv * 0.8;
      const gateOn = this.t < this.gate + SR * 0.03; const atkS = 48 + (tp.attack ?? 0) * SR * 0.08;
      this.f.run(s * 0.45); const y0 = ((tp.ftype ?? 0) > 0.5 ? this.f.bp * 1.5 : this.f.lp) * this.amp * this.vel * (this.t < atkS ? this.t / atkS : 1);
      const sg = 2.2 + tp.drive * 2; let y = fine < 1 ? tanh(y0 * sg) * 0.72 : 0; if (fine > 0) { const z = this.os.tanh(y0, sg, 0.72); y += (z - y) * fine; } // punch: the stab hits like a French chord stab, not a polite pluck
      L[i] += y * lg; R[i] += y * rg; this.amp *= gateOn ? ac : ac * 0.995; this.fenv *= fcC; this.t++;
      if (this.amp < 0.0006) { this.active = false; break; }
    }
    this.delay = 0;
  }
}

class NoiseVoice extends Voice {
  init(ev) {
    this.f = this.f || new SVF(); this.f2 = this.f2 || new SVF(); this.env = 1; this.kind = ev.n; this.res3 = null; this.pf = null; this.ib = null; this.grains = null; this.comb = null; this.hold = 0; this.held = 0; this.p1 = 0; this.p2 = 0;
    this.fc = 800 + rinit() * 6000; this.f.set(this.fc, 0.6); this.f2.set(3000, 0.2);
    this.r1 = 150 + rinit() * 1800; this.r2 = this.r1 * (1.3 + rinit());
    this.durS = this.gate / SR; this.cr = 0;
    this.c = decayCoef(this.kind === 60 ? 0.05 + rinit() * 0.1 : this.kind === 62 ? 0.25 : this.kind === 63 ? 0.04 : 0.08);
  }
  render(L, R, n, P) {
    const tp = P.t[7]; const pan = (this.r1 % 7 - 3.5) / 6; const lg = Math.sqrt(0.5 - pan * 0.5), rg = Math.sqrt(0.5 + pan * 0.5);
    for (let i = this.delay; i < n; i++) {
      const tt = this.t / SR; let s = 0;
      if (this.kind === 60) { s = this.f.run(rnd()) * 1.5 * this.env; this.env *= this.c; }
      else if (this.kind === 61) { if (rinit() < 0.004 + tp.crush * 0.01) this.hold = rnd(); this.hold *= 0.96; s = this.f2.run(this.hold) * 2.5 * (tt < this.durS ? 1 : 0); this.env = tt < this.durS ? 1 : 0; }
      else if (this.kind === 62) { this.p1 += this.r1 / SR; this.p2 += this.r2 / SR; s = Math.sin(this.p1 * TAU) * Math.sin(this.p2 * TAU) * this.env + this.f.run(rnd()) * this.env * 0.4; this.env *= this.c; }
      else if (this.kind === 63) { if (this.held-- <= 0) { this.held = 8 + (tp.crush * 60) | 0; this.p1 += 0.07 + rinit() * 0.3; this.hold = Math.sign(Math.sin(this.p1 * 40)) * 0.6; } s = this.hold * this.env; this.env *= this.c; }
      else if (this.kind === 65) { // CHOP: replay a slice of the machine's own last beats (reverse on accent)
        if (this.t === 0 || this.cpos === undefined) { const beat = SR * 60 / (P.bpm || 120); this.cpos = CAP.w - beat * (1 + Math.floor(rinit() * 3)) / 2; this.rev = !!this.acc; this.spd = rinit() < 0.25 ? 0.5 : 1; if (this.rev) this.cpos += SR * 0.25; }
        const fade = Math.min(1, this.t / 96, (this.gate - this.t) / 96); const pos = this.cpos + (this.rev ? -1 : 1) * this.t * this.spd;
        s = (capRead(CAP.L, pos) + capRead(CAP.R, pos)) * 0.5 * Math.max(0, fade) * 1.6; this.env = this.t < this.gate ? 1 : 0;
      } else if (this.kind === 66) { // GRAINS: windowed grains of the recent mix, octave/fifth transpositions
        if (!this.grains) { this.grains = []; this.nextG = 0; }
        if (this.t >= this.nextG && this.t < this.gate) { this.grains.push({ pos: CAP.w - SR * (0.2 + rinit() * 1.8), len: SR * (0.03 + rinit() * 0.07), t: 0, sp: [0.5, 1, 1, 1.5, 2][Math.floor(rinit() * 5)] }); this.nextG = this.t + SR * (0.015 + rinit() * 0.03); }
        s = 0; this.grains = this.grains.filter((g) => { const w = Math.sin(Math.PI * g.t / g.len); s += capRead(CAP.L, g.pos + g.t * g.sp) * w * 0.5; g.t++; return g.t < g.len; });
        this.env = this.t < this.gate || this.grains.length ? 1 : 0; s *= 1.4;
      } else if (this.kind === 67) { // FEEDBACK TEXTURE: noise exciting a tuned comb (pitched to the note) with saturated feedback
        if (!this.comb) { this.comb = new Float32Array(Math.max(32, Math.floor(SR / mtof(this.root || 48)))); this.cw = 0; this.lpz = 0; }
        const c = this.comb; const y = c[this.cw]; this.lpz += (y - this.lpz) * 0.45;
        const ex = this.t < this.gate ? rnd() * 0.08 * (1 - this.t / this.gate * 0.6) : 0;
        c[this.cw] = tanh(ex + this.lpz * 0.985); this.cw = (this.cw + 1) % c.length;
        s = y * 1.2; this.env = this.t < this.gate + SR * 0.8 ? 1 : 0;
      } else if (this.kind === 68) { // GATED NOISE: 16th-note rhythmic gate on band-passed noise
        const st = SR * 60 / (P.bpm || 120) / 4; const ph = (this.t % st) / st;
        if ((this.cr++ & 63) === 0) this.f.set(1500 + this.r1 * 3, 0.5);
        s = this.f.run(rnd()) * (ph < 0.45 ? 1 : 0) * Math.min(1, this.t / 64) * 1.3; this.env = this.t < this.gate ? 1 : 0;
      } else if (this.kind === 69) { // INDUSTRIAL METAL: noise + click exciting three inharmonic resonators (struck sheet metal)
        if (!this.res3) { const b = 260 + rinit() * 520 + (this.root ? 0 : 0); this.res3 = [new SVF(), new SVF(), new SVF()]; [1, 1.47, 2.09].forEach((r, j) => this.res3[j].set(b * r, 0.96)); this.c = decayCoef(0.05 + (tp.decay ?? 0.5) * 0.18 + rinit() * 0.05); }
        const ex = (this.t < 48 ? 1 - this.t / 48 : 0) * 1.2 + rnd() * this.env * 0.35; let y = 0; for (const f of this.res3) { f.run(ex); y += f.bp * f.k * 3; }
        s = tanh(y * 1.8) * this.env * 1.3 + (this.t < 24 ? rnd() * 0.5 : 0); this.env *= this.c;
      } else if (this.kind === 70) { // PITCHED NOISE: a riff note turned into resonant, crushed noise (riff → texture)
        if (!this.pf) { this.pf = [new SVF(), new SVF()]; const f0 = mtof(this.root || 60); this.pf[0].set(f0, 0.975); this.pf[1].set(f0 * 2, 0.96); this.hold = 0; this.held = 0; }
        const len = Math.max(SR * 0.04, this.gate); const e = this.t < len ? Math.min(1, this.t / 40) * (1 - 0.5 * this.t / len) : 0;
        if (this.held-- <= 0) { this.held = 1 + (tp.crush * 10) | 0; this.hold = rnd(); }
        this.pf[0].run(this.hold); this.pf[1].run(this.hold); s = (this.pf[0].bp * this.pf[0].k + this.pf[1].bp * this.pf[1].k * 0.6) * 5 * e; this.env = this.t < len ? 1 : 0;
      } else if (this.kind === 71) { // IRON SNARE: band-passed noise slap with a metallic body — replaces the snare when noise takes over the drums
        if (!this.ib) { this.ib = new SVF(); this.ib.set(1700 + rinit() * 600, 0.55); this.ib2 = new SVF(); this.ib2.set(330, 0.9); this.c = decayCoef(0.09 + (tp.decay ?? 0.5) * 0.1); }
        this.ib.run(rnd()); this.ib2.run(this.t < 30 ? 1 : 0); s = (this.ib.bp * 2.4 + this.ib2.bp * this.ib2.k * 2) * this.env; this.env *= this.c;
      } else { // sweep / whoosh rising over duration
        const p = clamp(tt / this.durS, 0, 1); if ((this.cr++ & 31) === 0) this.f.set(400 * Math.pow(2, p * 4.5), 0.55);
        s = this.f.run(rnd()) * Math.pow(p, 2) * 1.4; this.env = p < 1 ? 1 : 0;
      }
      const y = tanh(s * (1 + tp.drive * 3) * this.vel) * 0.55;
      L[i] += y * lg; R[i] += y * rg; this.t++;
      if (this.env < 0.0007 || this.t > SR * 8) { this.active = false; this.grains = null; this.comb = null; this.cpos = undefined; this.res3 = null; this.pf = null; this.ib = null; break; }
    }
    this.delay = 0;
  }
}

class PadVoice extends Voice {
  init(ev) { this.f = this.f || new SVF(); this.p = [rinit(), rinit(), rinit()]; this.amp = 0; this.freq = mtof(ev.n); this.cr = 0; this.lfo = rinit(); this.pan = ((ev.n * 5) % 7 - 3) / 5; }
  render(L, R, n, P) {
    const tp = P.t[8]; const acut = P.ac[8];
    const tb = P.touch > 0 ? Math.pow(2, P.touch * (this.vel - 0.8) * 3) : 1; const atk = 1 - Math.exp(-1 / ((this.acc ? 2.2 : 0.15 + (tp.attack ?? 0.4) * 1.6) * SR)), rel = 1 - Math.exp(-1 / ((0.3 + (tp.release ?? 0.6) * 2) * SR)); const wv = tp.wave ?? 0;
    const lg = Math.sqrt(0.5 - this.pan * 0.5), rg = Math.sqrt(0.5 + this.pan * 0.5);
    for (let i = this.delay; i < n; i++) {
      if ((this.cr++ & 31) === 0) { this.lfo += 32 * (0.05 + tp.motion * 0.3) / SR; this.f.set(200 * tb * Math.pow(2, clamp(tp.cutoff + acut + Math.sin(this.lfo * TAU) * tp.motion * 0.15, 0, 1) * 6), tp.res * 0.6); }
      let s = 0;
      for (let k = 0; k < 3; k++) { const dt = this.freq * (k === 0 ? 0.993 : k === 1 ? 1.007 : 0.5) / SR; this.p[k] += dt; if (this.p[k] >= 1) this.p[k] -= 1; s += k === 2 ? Math.sin(this.p[k] * TAU) * 0.6 : (2 * this.p[k] - 1 - blep(this.p[k], dt)) * (1 - wv) + ((this.p[k] < 0.5 ? 0.8 : -0.8) + (P.hd && wv > 0 ? (blep(this.p[k], dt) - blep((this.p[k] + 0.5) % 1, dt)) * 0.8 : 0)) * wv; }
      const gateOn = this.t < this.gate;
      this.amp += ((gateOn ? 1 : 0) - this.amp) * (gateOn ? atk : rel);
      const y = this.f.run(s * 0.4) * this.amp * this.vel;
      L[i] += y * lg; R[i] += y * rg; this.t++;
      if (!gateOn && this.amp < 0.0005) { this.active = false; break; }
    }
    this.delay = 0;
  }
}

class FxVoice extends Voice {
  init(ev) { this.f = this.f || new SVF(); this.p = 0; this.env = 1; this.kind = ev.n; this.durS = Math.max(0.05, this.gate / SR); this.cr = 0; this.nenv = 1; }
  render(L, R, n, P) {
    const tp = P.t[9]; const ck = (P.cleanKit || 0) > 0.5; /* CLEAN KIT: risers, downlifters and swells are tonal sweeps instead of white noise */
    for (let i = this.delay; i < n; i++) {
      const tt = this.t / SR; const p = clamp(tt / this.durS, 0, 1); let s = 0;
      if (this.kind === 70) { // riser
        if ((this.cr++ & 31) === 0) this.f.set(300 * Math.pow(2, p * 5), 0.5 + tp.res * 0.4);
        const f = 110 * Math.pow(2, p * 2.5); this.p += f / SR; if (this.p > 1) this.p -= 1;
        s = (ck ? this.f.run((2 * this.p - 1) * 0.8 + Math.sin(this.p * TAU * 2) * 0.4) * 0.9 + Math.sin(this.p * TAU) * 0.3 : this.f.run(rnd()) * 1.2 + (2 * this.p - 1) * 0.25) * Math.pow(p, 2.2); if (p >= 1) this.env = 0;
      } else if (this.kind === 71) { // downlifter
        if ((this.cr++ & 31) === 0) this.f.set(7000 * Math.pow(2, -p * 5), 0.4);
        if (ck) { this.p += 880 * Math.pow(2, -p * 4) / SR; if (this.p > 1) this.p -= 1; } s = (ck ? Math.sin(this.p * TAU) * 0.7 + (2 * this.p - 1) * 0.15 : this.f.run(rnd()) * 1.2) * (1 - p) * (1 - p); if (p >= 1) this.env = 0;
      } else if (this.kind === 72) { // impact
        const f = 42 + 90 * Math.exp(-tt / 0.05); this.p += f / SR; if (this.p > 1) this.p -= 1;
        if ((this.cr++ & 31) === 0) this.f.set(900 * Math.exp(-tt * 2) + 80, 0.2);
        s = Math.sin(this.p * TAU) * this.env * 0.9 + this.f.run(rnd()) * this.nenv * (ck ? 0.25 : 1.3);
        this.env *= decayCoef(0.7 + tp.size * 0.8); this.nenv *= decayCoef(0.35);
        s = tanh(s * 1.8);
      } else if (this.kind === 73) { // reverse swell
        if ((this.cr++ & 31) === 0) this.f.set(2000 + p * 6000, 0.3);
        if (ck) { this.p += 220 * Math.pow(2, p * 2) / SR; if (this.p > 1) this.p -= 1; } s = (ck ? Math.sin(this.p * TAU) * 0.6 + Math.sin(this.p * TAU * 1.5) * 0.25 : this.f.run(rnd()) * 1.3) * Math.pow(p, 3); if (p >= 1) this.env = 0;
      } else { // zap
        const f = 3000 * Math.exp(-tt / 0.02) + 40; this.p += f / SR; if (this.p > 1) this.p -= 1;
        s = (this.p < 0.5 ? 0.6 : -0.6) * this.env; this.env *= decayCoef(0.06);
      }
      const y = s * this.vel * 0.6;
      L[i] += y; R[i] += y; this.t++;
      if (this.env < 0.0007 || this.t > SR * 30) { this.active = false; break; }
    }
    this.delay = 0;
  }
}

class LeadVoice extends Voice { // 2-op FM + saw, glide · DARK (default): closed filter, soft FM, slow attack, long tail, two detuned saws in stereo
  init(ev) { this.f = this.f || new SVF(); this.f2 = this.f2 || new SVF(); this.pc = 0; this.pm = 0; this.ps = 0; this.ps2 = 0.37; this.amp = 0; this.ienv = 1; this.freq = this.slide && this.freq ? this.freq : mtof(ev.n); this.target = mtof(ev.n); this.cr = 0; this.vib = 0; }
  render(L, R, n, P) {
    const tp = P.t[10]; const acut = P.ac[10]; const dk = tp.dark ?? 1; const fine = P.fine;
    const ratio = tp.fm < 0.33 ? 1 : tp.fm < 0.66 ? 2 : 3; const idx = (0.5 + tp.fm * 5) * (1 - dk * 0.45);
    const glide = 1 - Math.exp(-1 / ((0.05 + dk * 0.07) * SR)); const ic = decayCoef(0.25 + dk * 0.35);
    const atk = 1 - Math.exp(-1 / ((0.004 + dk * 0.045 + (tp.attack ?? 0) * (0.3 + dk * 0.2)) * SR)), rel = 1 - Math.exp(-1 / ((0.12 + dk * 0.75) * Math.pow(3, (tp.release ?? 0.5) * 2 - 1) * SR)); /* TAIL: 0.5 = as designed, 0 = a third, 1 = three times */ const sawL = 0.1 + (tp.wave ?? 0.3) * 0.7 + dk * 0.15;
    const tb = P.touch > 0 ? Math.pow(2, P.touch * (this.vel - 0.8) * 3) : 1; const cBase = (400 - dk * 150) * tb, cRange = 5.5 - dk * 0.9, vRate = 5.5 - dk * 1.3, vDepth = 0.004 + dk * 0.002, vDelay = SR * (0.25 + dk * 0.25);
    for (let i = this.delay; i < n; i++) {
      this.freq += (this.target - this.freq) * glide;
      if ((this.cr++ & 15) === 0) { const fc = cBase * Math.pow(2, clamp(tp.cutoff + acut, 0, 1) * cRange) * (dk > 0 ? 0.75 + 0.35 * Math.min(1, this.t / (SR * 0.6)) : 1); this.f.set(fc, tp.res * 0.6); if (dk > 0) this.f2.set(fc, tp.res * 0.6); } /* DARK: the filter opens slowly with the note (a breath, not a pluck) */
      this.vib += vRate / SR; const vib = this.t > vDelay ? Math.sin(this.vib * TAU) * vDepth : 0;
      const f = this.freq * (1 + vib) * P.bend[10];
      this.pm += f * ratio / SR; if (this.pm > 1) this.pm -= 1;
      this.pc += f / SR; if (this.pc > 1) this.pc -= 1;
      this.ps += f * 1.004 / SR; if (this.ps > 1) this.ps -= 1; const e1 = fine > 0 ? blep(this.ps, f * 1.004 / SR) * fine : 0; /* FINE: rounded saw edges */
      const mod = Math.sin(this.pm * TAU) * idx * (0.3 + this.ienv);
      const core = Math.sin(this.pc * TAU + mod) * (0.75 - sawL * 0.4);
      const gateOn = this.t < this.gate;
      this.amp += ((gateOn ? 1 : 0) - this.amp) * (gateOn ? atk : rel);
      const g = this.amp * this.vel * 0.5;
      if (dk > 0) { /* second saw detuned the other way, each saw on its own side: a wide, slow chorus */
        this.ps2 += f * 0.9955 / SR; if (this.ps2 > 1) this.ps2 -= 1; const e2 = fine > 0 ? blep(this.ps2, f * 0.9955 / SR) * fine : 0;
        const yl = this.f.run(core + (2 * this.ps - 1 - e1) * sawL * 0.6) * g * 0.85, yr = this.f2.run(core + (2 * this.ps2 - 1 - e2) * sawL * 0.6) * g * 0.85;
        L[i] += yl; R[i] += yr;
      } else { const s = core + (2 * this.ps - 1 - e1) * sawL * 0.6; const y = this.f.run(s) * g; L[i] += y * 0.9; R[i] += y; }
      this.ienv *= ic; this.t++;
      if (!gateOn && this.amp < 0.0005) { this.active = false; break; }
    }
    this.delay = 0;
  }
}

// ---------------------------------------------------------------- BODIES: other ways to make a sound (SOUNDS: NEW). 0 = the voice as designed above.
// Each one is calculated here, no samples: FM tines, drawbars, a plucked string, a synced oscillator, a voice made of formants.
const VOX = [[730, 1090, 2440], [570, 840, 2410], [300, 870, 2240], [530, 1840, 2480], [270, 2290, 3010]]; // a o u e i
const TALK = [[1, 0, 3], [2, 1, 0], [0, 4, 3], [1, 3, 4], [4, 0, 1]]; // how the mouth moves during a note
const ORGAN = [[0.5, 0.55], [1, 1], [1.5, 0.45], [2, 0.6], [3, 0.35], [4, 0.28]];
// four basses with strings: how bright the finger is, where it plucks, how fast the string is damped, how long it rings, how open it is
const STR = { 13: { soft: 0.92, pick: 0.09, d: 0.2, ring: 1.1, fc: 1000 }, 14: { soft: 0.2, pick: 0.3, d: 0.44, ring: 0.42, fc: 420 }, 15: { soft: 0.5, pick: 0.22, d: 0.3, ring: 1.7, fc: 520 } };
const BODY_GAIN = { 3: { 12: 1.216, 13: 1.4, 14: 1.4, 15: 1.35 }, 4: { 2: 2.4, 8: 1.6, 9: 1.8, 10: 1.1, 11: 1.1 }, 5: { 1: 0.479, 2: 1.216, 3: 0.550, 4: 0.556, 8: 0.610, 9: 1.175, 10: 0.537, 11: 0.479 }, 6: { 1: 0.479, 2: 1.175, 3: 0.556, 4: 0.661, 5: 0.861, 8: 0.724, 9: 1.047, 11: 0.575 }, 7: { 1: 0.479, 3: 0.556, 7: 0.6 }, 8: { 3: 0.367, 5: 0.495, 6: 0.403, 7: 0.339 }, 10: { 1: 0.327, 3: 0.427, 6: 0.403, 7: 0.295, 8: 0.417, 10: 0.427, 11: 0.407 } }; // measured: each body is as loud as the voice it replaces
function sawAt(q, k, dt) { let p = q[k] + dt; if (p >= 1) p -= 1; q[k] = p; return 2 * p - 1 - blep(p, dt); }
function bodyStart(v, ev, sy) { // called after start(): legato notes of the bass keep the string ringing
  const legato = (v.ch === 3 || v.ch === 4) && v.slide && v.sy === sy && v.y && v.y.a > 0.05;
  if (!v.y) v.y = { p: new Float64Array(8), f: [new SVF(), new SVF(), new SVF(), new SVF(), new SVF(), new SVF()], buf: null, w: 0, len: 0, z: 0, a: 0, e: 1, e2: 1, lfo: 0, fr: 0, cr: 0, dc: 0, dx: 0 };
  const y = v.y; y.fr = mtof(ev.n); y.cr = 0; v.sy = sy; if (legato) { y.len = SR / y.fr; return; }
  for (let k = 0; k < 8; k++) y.p[k] = rinit(); for (const f of y.f) f.reset(); y.a = 0; y.e = 1; y.e2 = 1; y.lfo = rinit(); y.dc = 0; y.dx = 0; y.z = 0; y.w = 0;
  if (sy === 1 || sy === 7) y.p.fill(0);
  if (sy === 9 || sy >= 12) { const T = STR[sy]; // the string: a burst as long as one period, softer in the fingers, brighter when slapped
    if (!y.buf) y.buf = new Float32Array(Math.ceil(SR / 24)); const n = Math.min(y.buf.length - 2, Math.floor(SR / y.fr)); y.len = SR / y.fr; const soft = T ? (v.x === 1 ? T.soft * 0.6 + 0.38 : T.soft) : v.x === 1 ? 0.95 : sy === 9 ? 0.75 : 0.35; /* slapped, each bass is brighter but still itself */ let z = 0, m = 0;
    for (let i = 0; i < n; i++) { z += (rinit() * 2 - 1 - z) * soft; y.buf[i] = z; m += z; } m /= n; const pick = Math.max(1, Math.floor(n * (T ? T.pick : 0.18))); let pk = 1e-6; for (let i = n - 1; i >= 0; i--) { y.buf[i] -= m; if (i >= pick) y.buf[i] -= y.buf[i - pick] * 0.7; pk = Math.max(pk, Math.abs(y.buf[i])); } for (let i = 0; i < n; i++) y.buf[i] /= pk; y.w = n;
  }
}
function bodyRender(v, L, R, n, P) {
  const ch = v.ch, tp = P.t[ch], y = v.y, q = y.p, sy = v.sy, dk = ch === 10 ? tp.dark ?? 1 : 0;
  const tb = P.touch > 0 ? P.touch * (v.vel - 0.8) * 0.5 : 0; const b = clamp((tp.cutoff ?? 0.5) + P.ac[ch] + tb - dk * 0.08, 0, 1); const res = tp.res ?? 0.3, drive = tp.drive ?? 0.3;
  const f0 = y.fr * P.bend[ch], dt = f0 / SR; const struck = sy === 1 || sy === 2 || sy === 7 || sy === 9 || sy >= 12; const T = STR[sy];
  const atkS = ch === 8 ? (v.acc ? 2.2 : 0.15 + (tp.attack ?? 0.4) * 1.6) : ch === 10 ? 0.004 + dk * 0.04 + (tp.attack ?? 0) * 0.35 : ch === 5 ? 0.002 + (tp.attack ?? 0) * 0.25 : 0.002 + ((ch === 6 || ch === 7) ? (tp.attack ?? 0) * 0.08 : 0);
  const relS = ch === 8 ? 0.3 + (tp.release ?? 0.6) * 2 : ch === 10 ? (0.12 + dk * 0.6) * Math.pow(3, (tp.release ?? 0.5) * 2 - 1) : ch === 5 ? 0.02 + (tp.release ?? 0.2) * 0.5 : ch === 3 ? 0.03 : 0.05 + (tp.decay ?? 0.35) * 0.12;
  const atk = 1 - Math.exp(-1 / ((struck && ch !== 8 ? Math.min(atkS, 0.002) : atkS) * SR)), rel = 1 - Math.exp(-1 / (relS * SR));
  const long = ch === 8 || ch === 10; const dec = tp.decay ?? 0.4; const eC = decayCoef((ch === 6 || ch === 7) ? 0.18 + dec * 0.9 : long ? 2.2 : 0.9), e2C = decayCoef(sy === 1 ? 0.05 : sy === 10 ? 0.12 + dec * 0.4 : 0.16);
  const pan = ch === 5 || ch === 3 || ch === 4 || ch === 10 ? 0 : ((v.note * 7) % 5 - 2) * 0.16; const lg = Math.sqrt(0.5 - pan * 0.5) * 1.414, rg = Math.sqrt(0.5 + pan * 0.5) * 1.414; const gain = BODY_GAIN[ch][sy] * v.vel; const f = y.f;
  const dg = 1 + drive * 2.2, dn = 1 / tanh(dg * 0.7) * 0.7; const vibOn = ch === 10 || sy === 6 || sy === 15; const lfoR = (sy === 3 ? 6.3 : sy === 1 ? 4.6 : ch === 10 ? 4.6 : 0.5) / SR;
  const strD = sy === 9 ? 0.5 - b * 0.3 : T ? T.d * (1.3 - b * 0.8) * (v.x === 1 ? 0.6 : 1) : v.x === 1 ? 0.12 : 0.42 - b * 0.3, strG = sy === 9 ? Math.pow(0.001, 1 / (f0 * (0.25 + (tp.release ?? 0.2) * 0.8 + b * 0.6))) : Math.pow(0.001, 1 / (f0 * (1.2 + dec * 2.5) * (T ? T.ring : 1)));
  for (let i = v.delay; i < n; i++) {
    const on = v.t < v.gate; y.a += ((on ? 1 : 0) - y.a) * (on ? atk : rel); y.lfo += lfoR; if (y.lfo >= 1) y.lfo -= 1;
    if ((y.cr & 15) === 0) { // slow part: filters
      const tt = v.t / SR; const wob = Math.sin(y.lfo * TAU); y.wob = wob; y.vib = vibOn ? 1 + wob * (sy === 6 ? 0.002 : 0.004) * Math.min(1, tt * 2) : 1;
      if (sy === 2) { f[0].set(700 * Math.pow(2, b * 3.4) * (0.5 + 1.2 * y.e2), 0.35 + res * 0.4); f[1].set(Math.max(180, f0 * 0.9), 0.15); }
      else if (sy === 4 || sy === 6 || sy === 8) {
        const w = TALK[v.note % 5]; const x = sy === 8 ? clamp(tt / Math.max(0.12, Math.min(0.7, v.gate / SR)), 0, 0.999) * 2 : sy === 4 ? clamp(tt / 0.18, 0, 0.999) : 0.5 + 0.49 * Math.sin(tt * 0.9 + v.note); const j = Math.floor(x), m = x - j; const A = VOX[sy === 6 ? j : w[j]], B = VOX[sy === 6 ? j + 1 : w[j + 1]]; const up = 0.92 + b * 0.24;
        for (let k = 0; k < 3; k++) f[k].set((A[k] + (B[k] - A[k]) * m) * up, k === 0 ? 0.86 : 0.91);
      } else if (sy === 5) { const fc = 500 * Math.pow(2, b * 4); f[0].set(fc, 0.1); f[1].set(fc * 1.04, 0.1); }
      else if (sy === 9) { f[0].set(1600 * Math.pow(2, b * 1.7), 0.25); f[1].set(110, 0.2); }
      else if (sy === 10) f[0].set(700 * Math.pow(2, b * 3.8), res * 0.5);
      else if (sy === 11) { const up = Math.min(1, tt / 0.045), e = up * (0.45 + 0.55 * y.e); f[0].set(260 * Math.pow(2, b * 3.2 + e * 2 * (0.6 + v.vel * 0.5)), 0.15 + res * 0.3); f[1].set(270 * Math.pow(2, b * 3.2 + e * 2 * (0.6 + v.vel * 0.5)), 0.15 + res * 0.3); }
      else if (T) f[0].set(Math.min(9000, T.fc * Math.pow(2, b * 3.4 + (v.x === 1 ? 1 : 0) + (tp.env ?? 0.4) * 1.6 * (sy === 15 ? 1 - y.e2 : y.e2))), 0.1 + res * 0.55); /* the RES and ENV knobs work too; the fretless opens after the attack */
      else if (sy === 12) f[0].set(500 * Math.pow(2, b * 4 + (v.x === 1 ? 1.2 : 0)), 0.15);
    } y.cr++;
    const d = dt * y.vib; let l = 0, r = 0;
    if (sy === 1) { // E.PIANO: a soft hammer on a tine; harder = brighter
      q[0] += d; if (q[0] >= 1) q[0] -= 1; q[1] += d * 14; if (q[1] >= 1) q[1] -= Math.floor(q[1]); const m = Math.sin(q[0] * TAU) * (0.25 + b * 1.5 * v.vel) * (0.35 + 0.65 * y.e);
      const s = (Math.sin(q[0] * TAU + m) + Math.sin(q[1] * TAU) * y.e2 * 0.22 * v.vel * (0.4 + b)) * y.e; const t = tanh(s * dg) * dn; l = t * (1 + 0.22 * y.wob); r = t * (1 - 0.22 * y.wob);
    } else if (sy === 2) { // CLAV: two thin pulses, a filter that closes fast
      const a = sawAt(q, 0, d); let p2 = q[0] + 0.17; if (p2 >= 1) p2 -= 1; const pw = a - (2 * p2 - 1 - blep(p2, d)); f[0].run(pw * 0.7); f[1].run(f[0].lp * 0.7 + f[0].bp * 0.6); l = r = tanh(f[1].hp * dg) * dn * y.e * (0.35 + 0.65 * y.e2);
    } else if (sy === 3) { // ORGAN: drawbars, key click, a slow rotor
      let s = 0; for (let k = 0; k < 6; k++) { q[k] += d * ORGAN[k][0]; if (q[k] >= 1) q[k] -= 1; s += Math.sin(q[k] * TAU) * ORGAN[k][1] * (k > 2 ? 0.35 + b * 1.1 : 1); } if (v.t < SR * 0.004) s += (rinit() * 2 - 1) * 0.5 * (1 - v.t / (SR * 0.004)); const e = (ch === 6 || ch === 7) ? 0.45 + 0.55 * y.e : 1; const t = tanh(s * 0.42 * dg) * dn * e; l = t * (1 + 0.2 * y.wob); r = t * (1 - 0.2 * y.wob);
    } else if (sy === 4 || sy === 6 || sy === 8) { // a throat (saws) and a mouth (three formants)
      const s0 = sawAt(q, 0, d * 0.996), s1 = sawAt(q, 1, d * 1.004); let s = s0 + s1; if (sy === 8) s = tanh(s * (1.4 + drive * 2)) + sawAt(q, 2, d * 0.5) * 0.5; else s += sawAt(q, 2, d) * 0.7;
      f[0].run(s); f[1].run(s); f[2].run(s); const e = (ch === 6 || ch === 7) ? y.e : sy === 4 ? 0.4 + 0.6 * y.e : 1; const lo = f[0].lp * 0.16; const a = f[0].bp * f[0].k, c = f[1].bp * f[1].k, g = f[2].bp * f[2].k * 0.55; l = (a + c * 1.1 + g * 0.6 + lo) * e; r = (a + c * 0.7 + g * 1.2 + lo) * e;
    } else if (sy === 5) { // STRINGS: four bows, two on each side, and the octave
      const a = sawAt(q, 0, d * 0.9955) + sawAt(q, 1, d * 1.0062), c = sawAt(q, 2, d * 1.0045) + sawAt(q, 3, d * 0.9938), o = sawAt(q, 4, d * 2.003) * 0.45; f[0].run((a + o) * 0.4); f[1].run((c + o) * 0.4); const e = (ch === 6 || ch === 7) ? y.e : 1; l = f[0].lp * e; r = f[1].lp * e;
    } else if (sy === 7) { // GLASS: a bell that breathes
      q[0] += d; if (q[0] >= 1) q[0] -= 1; q[1] += d * 4; if (q[1] >= 1) q[1] -= Math.floor(q[1]); q[2] += d * 2.004; if (q[2] >= 1) q[2] -= 1; const m = Math.sin(q[1] * TAU) * (0.2 + b * 1.3) * (0.25 + 0.75 * y.e * y.e); const s = Math.sin(q[0] * TAU + m), h = Math.sin(q[2] * TAU + m * 0.5) * 0.3 * y.e; l = (s + h) * (0.3 + 0.7 * y.e); r = (s - h * 0.6) * (0.3 + 0.7 * y.e);
    } else if (sy === 9 || sy >= 12) { // a string
      const buf = y.buf, N = buf.length; let pos = y.w - (y.len / P.bend[ch] / (sy === 15 ? y.vib : 1) - strD); if (pos < 0) pos += N; const i0 = pos | 0, fr = pos - i0; const x = buf[i0] + (buf[(i0 + 1) % N] - buf[i0]) * fr; const o = (x * (1 - strD) + y.z * strD) * strG; y.z = x; buf[y.w] = o; if (++y.w >= N) y.w = 0;
      if (sy === 9) { const t = tanh((x * 1.2) * (1.5 + drive * 9)); f[0].run(t); f[1].run(f[0].lp); l = r = f[1].hp * 0.8; } else { q[0] += d; if (q[0] >= 1) q[0] -= 1; f[0].run(x); l = r = tanh((f[0].lp * (v.x === 1 ? 1.5 : 1.15) + Math.sin(q[0] * TAU) * 0.5 * (tp.sub ?? 0.5) * y.e) * dg) * dn; }
    } else if (sy === 10) { // SYNC: a second oscillator dragged by the first; the bite follows the envelope
      const ratio = 1.05 + (0.6 + b * 2.6) * (0.25 + 0.75 * y.e2); q[0] += d; if (q[0] >= 1) { q[0] -= 1; q[1] = q[0] * ratio; q[2] = ratio - Math.floor(ratio); } else { q[1] += d * ratio; if (q[1] >= 1) q[1] -= Math.floor(q[1]); }
      const ds = d * ratio; const s = 2 * q[1] - 1 - (q[0] < d ? blep(q[0], d) * q[2] : q[0] > 1 - d ? blep(q[0], d) * q[2] : blep(q[1], ds)); f[0].run((s + sawAt(q, 3, d * 1.006) * 0.5) * 0.7); const t = tanh(f[0].lp * dg) * dn; l = r = t * ((ch === 6 || ch === 7) ? y.e : 1);
    } else { // BRASS: the lips open a few hundredths after the breath
      const sc = 1 - 0.02 * Math.exp(-v.t / (SR * 0.025)); const a = sawAt(q, 0, d * sc * 0.997), c = sawAt(q, 1, d * sc * 1.003), m = sawAt(q, 2, d * sc); f[0].run((a + m) * 0.5); f[1].run((c + m) * 0.5); const e = (ch === 6 || ch === 7) ? y.e : 1; l = tanh(f[0].lp * dg) * dn * e; r = tanh(f[1].lp * dg) * dn * e;
    }
    const g = y.a * gain; L[i] += l * lg * g; R[i] += r * rg * g; y.e *= eC; y.e2 *= e2C; v.t++;
    if ((!on && y.a < 0.0005) || (y.e < 0.0004 && struck)) { v.active = false; y.a = 0; break; }
  }
  v.delay = 0;
}

// ---------------------------------------------------------------- INSTRUMENTS WITH THEIR OWN BODY
// Each one has its own way to start, to live and to end, its own source and its own wooden / metal / breathing box. No samples, no hiss.
const WIDE_SY = new Set([2, 4, 5, 6, 8, 10, 11, 16, 17, 18, 19, 20, 21, 22, 23]);
// modes: [ratio, level, seconds at 220 Hz]
const MODES_OF = {
  16: Array.from({ length: 14 }, (_, i) => { const k = i + 1; return [k * Math.sqrt(1 + 0.0005 * k * k), Math.pow(k, -1.05) * (0.25 + Math.abs(Math.sin(Math.PI * k * 0.13))), 5 / (1 + 0.32 * k)]; }),
  17: [[1, 1, 0.5], [3.93, 0.5, 0.14], [9.2, 0.28, 0.05], [2.01, 0.1, 0.2]],
  18: [[0.5, 0.55, 5], [1, 0.9, 3.6], [1.19, 0.6, 2.8], [1.5, 0.35, 2.2], [2, 0.8, 2.4], [2.52, 0.3, 1.3], [3.01, 0.35, 1], [4.17, 0.3, 0.7], [5.43, 0.2, 0.45], [6.8, 0.14, 0.3]],
  2: Array.from({ length: 16 }, (_, i) => { const k = i + 1; return [k * Math.sqrt(1 + 0.0009 * k * k), Math.pow(k, -0.35) * Math.abs(Math.sin(Math.PI * k * 0.09)) * Math.abs(Math.sin(Math.PI * k * 0.21)), 1.1 / (1 + 0.22 * k)]; }),
  23: [[2, 0.5, 1.6], [3, 0.3, 1.1], [5.4, 0.2, 0.5], [8.9, 0.1, 0.25]],
};
const OWN_ENV = { // attack, release (seconds); the ATTACK and RELEASE knobs stretch them
  2: [0.001, 0.025], 4: [0.035, 0.09], 5: [0.13, 0.42], 6: [0.28, 0.6], 8: [0.006, 0.05], 10: [0.001, 0.04], 11: [0.03, 0.11],
  16: [0.001, 0.16], 17: [0.001, 0.5], 18: [0.001, 1.6], 19: [0.004, 0.22], 20: [0.05, 0.5], 21: [0.002, 0.07], 22: [0.09, 0.12], 23: [0.001, 1],
};
const OWN_GAIN = { 2: 1.4, 4: 0.5, 5: 0.5, 6: 0.55, 8: 0.5, 10: 0.5, 11: 0.5, 16: 0.95, 17: 3.4, 18: 1.3, 19: 0.3, 20: 0.4, 21: 0.8, 22: 0.22, 23: 0.45 };
const ROLE_GAIN = { 3: 0.9, 7: 0.5, 4: 1.1, 5: 1, 6: 0.5, 8: 0.4, 10: 0.45 };
function wideStart(v, ev, sy) {
  const w = v.w0 || (v.w0 = { p: new Float64Array(12), re: new Float64Array(32), im: new Float64Array(32), cr: new Float64Array(32), ci: new Float64Array(32), f: Array.from({ length: 8 }, () => new SVF()), a: 0, e: 1, e2: 1, c: 0, h: 0, z: 0 });
  w.f0 = mtof(ev.n); v.sy = sy; v.wd = 1; w.a = 0; w.e = 1; w.e2 = 1; w.c = 0; w.h = 0; w.z = 0; for (let k = 0; k < 12; k++) w.p[k] = rinit(); for (const f of w.f) f.reset(); w.re.fill(0); w.im.fill(0);
  const M = MODES_OF[sy]; if (M) for (let k = 0; k < M.length; k++) { const a = M[k][1] * (0.35 + 0.65 * Math.pow(v.vel, 1 + k * 0.25)); w.im[k] = 0; w.re[k] = a; if (k + M.length < 32) w.re[k + M.length] = a; }
  if (sy >= 19 || sy === 10) w.p[0] = 0;
}
function wideRender(v, L, R, n, P) {
  const ch = v.ch, tp = P.t[ch], w = v.w0, sy = v.sy, q = w.p, f = w.f; const b = clamp((tp.cutoff ?? 0.5) + P.ac[ch] + (P.touch > 0 ? P.touch * (v.vel - 0.8) * 0.5 : 0), 0, 1), res = tp.res ?? 0.3, drive = tp.drive ?? 0.3; const d0 = w.f0 * P.bend[ch] / SR;
  const long = ch === 8 || ch === 10; const at = OWN_ENV[sy][0] * (long ? 0.6 + (tp.attack ?? 0.3) * 2 : 1) * (ch === 8 && OWN_ENV[sy][0] > 0.02 ? 1.8 : 1) * (ch === 6 || ch === 7 || ch === 4 || ch === 5 ? 0.45 : 1), rl = OWN_ENV[sy][1] * (ch === 8 ? 1.5 : 1) * (0.6 + (tp.release ?? 0.4));
  const atk = 1 - Math.exp(-1 / (Math.max(0.0006, at) * SR)), rel = 1 - Math.exp(-1 / (rl * SR)); const M = MODES_OF[sy]; const gain = OWN_GAIN[sy] * ROLE_GAIN[ch] * v.vel; const pan = ((v.note * 5) % 7 - 3) * 0.12; const lg = 1 - Math.max(0, pan), rg = 1 + Math.min(0, pan);
  const eC = decayCoef(sy === 21 ? 0.3 + (tp.decay ?? 0.4) * 0.7 : 1.1), e2C = decayCoef(sy === 10 ? 0.3 : sy === 21 ? 0.09 : 0.14); const dg = 1 + drive * 2.2;
  for (let i = v.delay; i < n; i++) {
    const on = v.t < v.gate; w.a += ((on ? 1 : 0) - w.a) * (on ? atk : rel); const t = v.t / SR;
    if ((w.c++ & 15) === 0) {
      if (M) { const S = M.length, T = Math.pow(220 / w.f0, 0.45) * (0.5 + (tp.decay ?? 0.4)) * (long ? 1.25 : 1); for (let s = 0; s < 2; s++) for (let k = 0; k < S && k + s * S < 32; k++) { const j = k + s * S; const hz = M[k][0] * d0 * SR * (s ? 1.0011 : 0.9991); const bright = Math.pow(0.35 + b * 1.1, k / S * 2); const r = hz > SR * 0.45 ? 0 : Math.exp(-6.9 / (M[k][2] * T * Math.min(1.3, bright) * SR)); const a = TAU * hz / SR; w.cr[j] = Math.cos(a) * r; w.ci[j] = Math.sin(a) * r; } }
      if (sy === 2) { f[0].set(260, 0.2); f[1].set(260, 0.2); const c = 900 * Math.pow(2, b * 2 + w.e2 * 1.6); f[2].set(c, 0.5 + res * 0.35); f[3].set(c * 1.03, 0.5 + res * 0.35); }
      else if (sy === 16) { const c = 700 * Math.pow(2, b * 3 + v.vel * 1.2); f[0].set(c, 0.05); f[1].set(c, 0.05); }
      else if (sy === 17) { f[0].set(240, 0.5); }
      else if (sy === 4 || sy === 6 || sy === 8) { const K = TALK[v.note % 5]; const x = sy === 8 ? clamp(t / clamp(v.gate / SR, 0.14, 0.9), 0, 0.999) * 2 : sy === 4 ? clamp(t / 0.14, 0, 0.999) : 0; const j = Math.floor(x), m = x - j; const A = sy === 6 ? VOX[0] : VOX[K[j]], B = sy === 6 ? VOX[1] : VOX[K[j + 1]]; const mm = sy === 6 ? 0.5 + 0.5 * Math.sin(t * 0.7 + v.note) : m; for (let k = 0; k < 3; k++) { const hz = (A[k] + (B[k] - A[k]) * mm) * (sy === 4 ? 1.12 : 1); f[k].set(hz, sy === 8 ? 0.955 : 0.925); f[k + 3].set(hz * (sy === 8 ? 1 : 1.045), sy === 8 ? 0.955 : 0.925); } }
      else if (sy === 5) { f[0].set(290, 0.72); f[1].set(310, 0.72); f[2].set(1150, 0.6); f[3].set(1240, 0.6); const c = 1700 * Math.pow(2, b * 2); f[4].set(c, 0.05); f[5].set(c, 0.05); f[6].set(190, 0.1); f[7].set(190, 0.1); }
      else if (sy === 11) { const u = Math.min(1, t / 0.07), blat = u * (0.35 + 0.65 * Math.exp(-t * 2.2)); const c = 300 * Math.pow(2, b * 2 + blat * (1.6 + v.vel * 1.6)); f[0].set(c, 0.42); f[1].set(1350, 0.55); w.h = 1 + 2.5 * blat; }
      else if (sy === 10) { f[0].set(420, 0.1); f[1].set(6000, 0.05); }
      else if (sy === 19) { const c = 900 * Math.pow(2, b * 3.2 + w.e2 * 1.2); f[0].set(c, 0.12 + res * 0.3); f[1].set(c, 0.12 + res * 0.3); f[2].set(Math.max(90, w.f0 * 0.8), 0.1); f[3].set(Math.max(90, w.f0 * 0.8), 0.1); }
      else if (sy === 20) { const c = 500 * Math.pow(2, b * 3 + 0.5 * Math.sin(t * 0.8 + v.note)); f[0].set(c, 0.2); f[1].set(c * 1.1, 0.2); }
      else if (sy === 21) f[0].set(5200, 0.05);
      else if (sy === 22) { f[0].set(620, 0.75); f[1].set(1750, 0.78); f[2].set(3100, 0.7); }
      else if (sy === 23) { const sw = 1 - Math.exp(-t / (ch === 8 ? 1.4 : 0.5)); w.h = sw; const c = 350 * Math.pow(2, b * 2 + sw * 2.2); f[0].set(c, 0.15); f[1].set(c * 1.06, 0.15); }
    }
    let l = 0, r = 0; const vb = (o, hz, dp) => 1 + Math.sin(TAU * (t * hz + o)) * dp * Math.min(1, t * 2.5);
    if (M) { const S = M.length; for (let k = 0; k < S; k++) { const a = w.re[k], c = w.im[k]; w.re[k] = a * w.cr[k] - c * w.ci[k]; w.im[k] = a * w.ci[k] + c * w.cr[k]; l += w.im[k]; const j = k + S; if (j < 32) { const A = w.re[j], C = w.im[j]; w.re[j] = A * w.cr[j] - C * w.ci[j]; w.im[j] = A * w.ci[j] + C * w.cr[j]; r += w.im[j]; } } }
    if (sy === 2) { f[0].run(l); f[1].run(r); f[2].run(f[0].hp); f[3].run(f[1].hp); l = tanh((f[2].lp * 0.5 + f[2].bp * 0.9) * dg * 1.6); r = tanh((f[3].lp * 0.5 + f[3].bp * 0.9) * dg * 1.6); }
    else if (sy === 16) { if (v.t < SR * 0.02) { const k = Math.exp(-v.t / (SR * 0.003)) * 0.35 * v.vel; w.z += (rinit() * 2 - 1 - w.z) * 0.12; l += w.z * k * 4; r += w.z * k * 4; } f[0].run(l); f[1].run(r); l = f[0].lp * 0.55; r = f[1].lp * 0.55; }
    else if (sy === 17) { const k = v.t < SR * 0.03 ? Math.exp(-v.t / (SR * 0.004)) : 0; f[0].run((l + r) * 0.3 + k * 0.8); l += f[0].bp * 0.4; r += f[0].bp * 0.4; }
    else if (sy === 18) { const tr = Math.sin(TAU * t * 0.9 + v.note) * 0.25; l *= 0.4 * (1 + tr); r *= 0.4 * (1 - tr); }
    else if (sy === 4) { // three short singers
      let a = 0, c = 0; for (let k = 0; k < 3; k++) { const s = sawAt(q, k, d0 * vb(q[6 + k], 5 + k * 0.4, 0.006) * (1 + (k - 1) * 0.005) * (1 - 0.03 * Math.exp(-t / 0.03))); a += s * (k === 2 ? 0.5 : 1); c += s * (k === 0 ? 0.5 : 1); } for (let k = 0; k < 3; k++) { f[k].run(a); f[k + 3].run(c); } l = f[0].bp * f[0].k * 1.5 + f[1].bp * f[1].k * 1.5 + f[2].bp * f[2].k * 1.1; r = f[3].bp * f[3].k * 1.5 + f[4].bp * f[4].k * 1.5 + f[5].bp * f[5].k * 1.1; }
    else if (sy === 6) { // a choir: women at pitch, men an octave below, everyone with their own vibrato
      let a = 0, c = 0; for (let k = 0; k < 6; k++) { const s = sawAt(q, k, d0 * (k > 3 ? 0.5 : 1) * vb(k * 0.37 + v.note * 0.11, 4.3 + k * 0.33, 0.009) * (1 + (k % 3 - 1) * 0.004)); if (k & 1) a += s; else c += s; } for (let k = 0; k < 3; k++) { f[k].run(a); f[k + 3].run(c); } l = f[0].bp * f[0].k * 1.8 + f[1].bp * f[1].k + f[2].bp * f[2].k * 0.35; r = f[3].bp * f[3].k * 1.8 + f[4].bp * f[4].k + f[5].bp * f[5].k * 0.35; }
    else if (sy === 8) { q[0] += d0; if (q[0] >= 1) q[0] -= 1; let p2 = q[0] + 0.5; if (p2 >= 1) p2 -= 1; const sq = (2 * q[0] - 1 - blep(q[0], d0)) - (2 * p2 - 1 - blep(p2, d0)); const s = tanh(sq * (2 + drive * 3)); for (let k = 0; k < 3; k++) f[k].run(s); l = r = tanh((f[0].bp * f[0].k * 2.4 + f[1].bp * f[1].k * 2.6 + f[2].bp * f[2].k * 1.6) * dg); }
    else if (sy === 5) { // an orchestra section: bows take time, each player shakes differently, a wooden box
      let a = 0, c = 0; for (let k = 0; k < 6; k++) { const s = sawAt(q, k, d0 * (k > 3 ? 2 : 1) * vb(k * 0.29, 5.2 + k * 0.27, 0.0055) * (1 + (k - 2.5) * 0.0028)) * (k > 3 ? 0.55 : 1); if (k & 1) a += s; else c += s; } f[6].run(a); f[7].run(c); a = f[6].hp; c = f[7].hp; f[0].run(a); f[1].run(c); f[2].run(a); f[3].run(c); f[4].run(a); f[5].run(c); l = f[4].lp * 0.22 + f[0].bp * f[0].k * 0.8 + f[2].bp * f[2].k * 0.7; r = f[5].lp * 0.22 + f[1].bp * f[1].k * 0.8 + f[3].bp * f[3].k * 0.7; }
    else if (sy === 11) { // brass: the note slides up into place, spits, then falls when it is let go
      const sc = (1 - 0.06 * Math.exp(-t / 0.028)) * (on ? 1 : Math.max(0.8, 1 - (v.t - v.gate) / SR * 1.2)) * vb(0.2, 5.4, t > 0.5 ? 0.006 : 0); const s = sawAt(q, 0, d0 * sc) + sawAt(q, 1, d0 * sc * 1.004) * 0.7 + sawAt(q, 2, d0 * sc * 0.5) * 0.5; f[0].run(s * 0.6); const x = tanh(f[0].lp * w.h * (0.8 + drive)); f[1].run(x); l = r = x * 0.6 + f[1].bp * f[1].k * 0.7; }
    else if (sy === 10) { // a slave oscillator torn by its master, swept, with the bottom cut away
      const ratio = 1.5 + (1 + b * 4) * (0.15 + 0.85 * w.e2) + 0.35 * Math.sin(TAU * t * 3.1) * (1 - w.e2); q[0] += d0; if (q[0] >= 1) { q[0] -= 1; q[1] = q[0] * ratio; q[2] = ratio - Math.floor(ratio); } else { q[1] += d0 * ratio; if (q[1] >= 1) q[1] -= Math.floor(q[1]); } const ds = d0 * ratio; const s = 2 * q[1] - 1 - (q[0] < d0 ? blep(q[0], d0) * q[2] : q[0] > 1 - d0 ? blep(q[0], d0) * q[2] : blep(q[1], ds)); f[0].run(s); f[1].run(f[0].hp); l = r = tanh(f[1].lp * dg * 1.3) * 0.8; }
    else if (sy === 19) { // seven saws across the whole picture
      let a = 0, c = 0; for (let k = 0; k < 7; k++) { const s = sawAt(q, k, d0 * (1 + (k - 3) * (0.0035 + (tp.detune ?? 0.4) * 0.006))); const x = k / 6; a += s * (1 - x * 0.85); c += s * (0.15 + x * 0.85); } f[2].run(a); f[3].run(c); f[0].run(f[2].hp); f[1].run(f[3].hp); l = f[0].lp * 0.5; r = f[1].lp * 0.5; }
    else if (sy === 20) { // hollow: two pulses that keep changing width, one on each side, and a square below
      const W1 = 0.5 + 0.4 * Math.sin(TAU * (t * 0.47) + v.note), W2 = 0.5 + 0.4 * Math.sin(TAU * (t * 0.61) + v.note * 2 + 2); const pu = (k, d, wd) => { const s = sawAt(q, k, d); let p = q[k] + wd; if (p >= 1) p -= 1; return s - (2 * p - 1 - blep(p, d)); }; const sub = pu(2, d0 * 0.5, 0.5) * 0.45; f[0].run(pu(0, d0 * 1.0015, W1) + sub); f[1].run(pu(1, d0 * 0.9985, W2) + sub); l = f[0].lp * 0.5; r = f[1].lp * 0.5; }
    else if (sy === 21) { // a sine folded on itself: metal that closes into a pure tone
      q[0] += d0; if (q[0] >= 1) q[0] -= 1; q[1] += d0 * 1.5; if (q[1] >= 1) q[1] -= 1; const am = 1 + (1.5 + b * 5) * (w.e * 0.55 + w.e2 * 0.45) * (0.5 + v.vel * 0.5); const s = Math.sin(1.57 * am * (Math.sin(q[0] * TAU) + 0.18 * Math.sin(q[1] * TAU) * w.e) + 0.35 * am * 0.4); f[0].run(s); const hp = f[0].lp; w.z += (hp - w.z) * 0.003; l = r = (hp - w.z) * (0.35 + 0.65 * w.e); }
    else if (sy === 22) { // two reeds that beat against each other, a bellows, a wooden case
      const bel = 1 + 0.12 * Math.sin(TAU * t * 1.1 + 1); const pu = (k, d) => { const s = sawAt(q, k, d); let p = q[k] + 0.14; if (p >= 1) p -= 1; return s - (2 * p - 1 - blep(p, d)); }; const beat = 2.6 / SR; const s = (pu(0, d0) + pu(1, d0 + beat) + pu(2, d0 * 2 + beat * 0.5) * 0.35) * bel; f[0].run(s); f[1].run(s); f[2].run(s); const x = f[0].bp * f[0].k * 1.2 + f[1].bp * f[1].k * 1.3 + f[2].bp * f[2].k * 0.5 + s * 0.08; l = x; r = x * 0.92; }
    else if (sy === 23) { // three layers: glass that strikes, a wide body that arrives later, a fifth and an octave above that rise at the end
      let a = 0, c = 0; for (let k = 0; k < 4; k++) { const s = sawAt(q, k, d0 * vb(k * 0.3, 0.6 + k * 0.17, 0.003) * (1 + (k - 1.5) * 0.005)); if (k & 1) a += s; else c += s; } q[6] += d0 * 0.5; if (q[6] >= 1) q[6] -= 1; q[7] += d0 * 3; if (q[7] >= 1) q[7] -= Math.floor(q[7]); q[8] += d0 * 4.01; if (q[8] >= 1) q[8] -= Math.floor(q[8]); const sh = w.h * w.h * 0.12 * (1 + 0.6 * Math.sin(TAU * t * 0.35 + v.note)); const hi = Math.sin(q[7] * TAU) * sh, h2 = Math.sin(q[8] * TAU) * sh; f[0].run(a); f[1].run(c); const sb = Math.sin(q[6] * TAU) * 0.3; l = l * 0.55 + f[0].lp * 0.34 * w.h + sb + hi; r = r * 0.55 + f[1].lp * 0.34 * w.h + sb + h2; }
    const g = w.a * gain; L[i] += l * lg * g; R[i] += r * rg * g; w.e *= eC; w.e2 *= e2C; v.t++;
    if (!on && w.a < 0.0005) { v.active = false; w.a = 0; break; }
  }
  v.delay = 0;
}

// ---------------------------------------------------------------- SOUNDS OF THE FORGE (src/audio/forge.js): built before, read here
const BANKS = new Map();
const BANK_GAIN = [1, 1, 1, 1.5, 1.2, 1.5, 0.9, 0.9, 0.8, 1, 1.2];
function bankStart(v, ev, b, P) {
  const w = v.b0 || (v.b0 = { f: [new SVF(), new SVF(), new SVF(), new SVF()], pos: 0, z: null, fr: 0, to: 0, a: 0, e: 1, d: 1, c: 0, s: 0, l: 0, r: 0, cl: 0, cr: 0, ph: 0, k: null }); const mono = v.ch === 3 || v.ch === 4; const live = v.bon && v.wd === 2;
  let z = b.zones[0]; for (const x of b.zones) if (Math.abs(x.n - ev.n) < Math.abs(z.n - ev.n)) z = x; const fr = mtof(ev.n);
  if (mono && live && v.slide && w.z && w.b === b) { w.to = fr; return; } // a slide: the same note bends, it does not start again
  w.cl = live ? w.l : 0; w.cr = live ? w.r : 0; /* what was sounding fades in a moment: no click */ w.b = b; w.z = z; w.base = mtof(z.n); w.fr = w.to = fr; w.pos = b.kit ? 0 : rinit() * 90; w.a = b.kit ? 1 : 0; w.e = 1; w.d = 1; w.c = 0; w.k = b.kit ? ev.k || [0, 0, 0] : null; w.cents = b.kit ? 0 : (rinit() - 0.5) * 5; w.lfo = rinit(); for (const f of w.f) f.reset(); void P; v.bon = true;
}
function bankRender(v, L, R, n, P) {
  const ch = v.ch, tp = P.t[ch], w = v.b0, b = w.b, z = w.z, A = z.l, B = z.r, end = A.length - 3, f = w.f; const kit = b.kit, held = b.held; const step0 = b.rate / SR * Math.pow(2, w.cents / 1200) * P.bend[ch];
  const cut = clamp((tp.cutoff ?? 0.8) + P.ac[ch], 0, 1), res = (tp.res ?? 0.2) * 0.75, pl = ch === 3 ? (tp.env ?? 0) : 0; const open = 260 * Math.pow(2, cut * 6.4 + (v.vel - 0.8) * 2.2), full = kit || cut > 0.97; const mot = ch === 8 ? (tp.motion ?? 0.3) : 0;
  const at = 1 - Math.exp(-1 / ((0.0008 + (ch === 3 ? 0 : dbl2(tp.attack ?? 0)) * (ch === 8 ? 1.6 : 0.5)) * SR)), rl = 1 - Math.exp(-1 / ((ch === 3 ? 0.018 : ch === 5 || ch === 4 ? 0.02 + (tp.release ?? 0.2) * 0.35 : 0.03 + dbl2(tp.release ?? 0.35) * (ch === 8 ? 2.6 : 1.3)) * SR));
  const len = kit ? 0 : tp.decay ?? 1; const dec = kit || (ch !== 3 && ch !== 6 && ch !== 7) ? 1 : decayCoef(0.07 + len * len * 3.4); const eC = decayCoef(0.05 + len * 0.3); const subA = ch === 3 ? (tp.sub ?? 0) * 0.5 : 0; const gl = 1 - Math.exp(-1 / ((0.02 + (tp.glide ?? 0.1) * 0.12) * SR));
  const q = w.k; const tune = kit ? Math.pow(2, ((tp.tune ?? 0.5) - 0.5 + q[0]) * 1.1) : 1, kd = kit ? (tp.decay ?? 0.5) + q[1] : 0.5, dirt = kit ? clamp((tp.drive ?? 0.5) - 0.3 + q[2], 0, 1) : 0; const kC = kit && kd < 0.5 ? decayCoef((v.note === 49 ? 0.5 : 0.16) * Math.pow(Math.max(0.02, kd * 2), 1.6)) : 1; const dg = 1 + dirt * 5, dn = 1 / Math.pow(dg, 0.55);
  const g0 = BANK_GAIN[ch] * (kit ? v.vel : 0.25 + 0.75 * v.vel * v.vel) / 32768; const cd = Math.exp(-1 / (0.0016 * SR));
  for (let i = v.delay; i < n; i++) {
    if ((w.c++ & 15) === 0 && !full) { const c = Math.min(19000, open * Math.pow(2, pl * 2.6 * (w.e - 0.35) + mot * 0.9 * Math.sin(TAU * (w.lfo + v.t / SR * 0.19)))); f[0].set(c, res); f[1].set(c, res); f[2].set(c * 1.25, 0); f[3].set(c * 1.25, 0); }
    const on = kit ? !v.cho : v.t < v.gate; w.a += ((on ? 1 : 0) - w.a) * (on ? at : kit ? 0.0035 : rl); w.fr += (w.to - w.fr) * gl; w.d *= kit ? (v.t > 0.012 * SR ? kC : 1) : dec; w.e *= eC;
    const j = w.pos | 0, t = w.pos - j; if (!held && j >= end) { v.active = false; v.bon = false; break; }
    const jm = j > 0 ? j - 1 : 0; let l, r; { const y0 = A[jm], y1 = A[j], y2 = A[j + 1], y3 = A[j + 2]; const c1 = (y2 - y0) * 0.5, c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3, c3 = (y3 - y0) * 0.5 + 1.5 * (y1 - y2); l = ((c3 * t + c2) * t + c1) * t + y1; } { const y0 = B[jm], y1 = B[j], y2 = B[j + 1], y3 = B[j + 2]; const c1 = (y2 - y0) * 0.5, c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3, c3 = (y3 - y0) * 0.5 + 1.5 * (y1 - y2); r = ((c3 * t + c2) * t + c1) * t + y1; }
    w.pos += step0 * (kit ? tune : w.fr / w.base); if (held && w.pos >= z.le) w.pos -= z.le - z.ls;
    l *= g0; r *= g0; if (!full) { f[0].run(l); f[1].run(r); f[2].run(f[0].lp); f[3].run(f[1].lp); l = f[2].lp; r = f[3].lp; } if (dirt > 0.01) { l = tanh(l * dg) * dn; r = tanh(r * dg) * dn; }
    if (subA) { w.ph += w.fr / SR; if (w.ph >= 1) w.ph -= 1; const s = Math.sin(w.ph * TAU) * subA * 0.3 * v.vel; l += s; r += s; }
    const g = w.a * w.d; w.cl *= cd; w.cr *= cd; w.l = l * g + w.cl; w.r = r * g + w.cr; L[i] += w.l; R[i] += w.r; v.t++;
    if ((!on && w.a < 0.0004) || w.d < 0.0004) { v.active = false; v.bon = false; break; }
  }
  v.delay = 0;
}
function dbl2(x) { return x * x; }
const TKEYS = ['dark', 'tune', 'decay', 'drive', 'click', 'tone', 'cutoff', 'res', 'env', 'detune', 'crush', 'motion', 'size', 'fm', 'pitch', 'snap', 'wave', 'sub', 'glide', 'oct', 'attack', 'release', 'ftype', 'model', 'layer'];
const VOICE_CLASS = [KickVoice, SnareVoice, HatVoice, BassVoice, AcidVoice, RiffVoice, StabVoice, StabVoice, PadVoice, FxVoice, LeadVoice];
const POLY = [2, 6, 8, 1, 1, 6, 12, 6, 8, 4, 10]; /* lead: 10 voices (chords + long tails) */

// ---------------------------------------------------------------- effects
class Delay {
  constructor() { this.n = SR * 2 | 0; this.l = new Float32Array(this.n); this.r = new Float32Array(this.n); this.w = 0; this.lpL = 0; this.lpR = 0; this.hpL = 0; this.hpR = 0; }
  run(inL, inR, time, fb, out) {
    const d = clamp(time * SR, 1, this.n - 1) | 0; let ri = this.w - d; if (ri < 0) ri += this.n;
    let yl = this.l[ri], yr = this.r[ri];
    this.lpL += (yl - this.lpL) * 0.35; this.lpR += (yr - this.lpR) * 0.35;
    this.hpL += (this.lpL - this.hpL) * 0.02; this.hpR += (this.lpR - this.hpR) * 0.02;
    const fl = tanh((this.lpR - this.hpR) * fb * 1.1), fr = tanh((this.lpL - this.hpL) * fb * 1.1); // ping-pong crossfeed
    this.l[this.w] = inL + fl; this.r[this.w] = inR * 0.3 + fr;
    if (++this.w >= this.n) this.w = 0;
    out[0] = yl; out[1] = yr;
  }
  clear() { this.l.fill(0); this.r.fill(0); this.lpL = this.lpR = this.hpL = this.hpR = 0; }
}

class Reverb { // 8-line FDN, Hadamard feedback, damped
  constructor() {
    const lens = [1031, 1327, 1523, 1801, 2063, 2371, 2689, 3001];
    this.lines = lens.map((L) => ({ b: new Float32Array(L), w: 0, L, lp: 0 })); this.x = new Float32Array(8); this.pre = new Float32Array(2400); this.pw = 0;
  }
  run(inp, g, damp, out) {
    const pr = this.pw - 1200 < 0 ? this.pw - 1200 + 2400 : this.pw - 1200; const input = this.pre[pr]; this.pre[this.pw] = inp; if (++this.pw >= 2400) this.pw = 0;
    const x = this.x; const lines = this.lines;
    for (let k = 0; k < 8; k++) { const ln = lines[k]; let v = ln.b[ln.w]; ln.lp += (v - ln.lp) * damp; x[k] = ln.lp; }
    // fast Hadamard 8
    for (let s = 1; s < 8; s <<= 1) for (let i = 0; i < 8; i += s << 1) for (let j = i; j < i + s; j++) { const a = x[j], b = x[j + s]; x[j] = a + b; x[j + s] = a - b; }
    const sc = g * 0.35355339;
    for (let k = 0; k < 8; k++) { const ln = lines[k]; ln.b[ln.w] = tanh(x[k] * sc + input * (k & 1 ? 0.6 : -0.6)); if (++ln.w >= ln.L) ln.w = 0; }
    out[0] = (lines[0].lp + lines[2].lp + lines[4].lp + lines[6].lp) * 0.35; out[1] = (lines[1].lp + lines[3].lp + lines[5].lp + lines[7].lp) * 0.35;
  }
  clear() { for (const l of this.lines) { l.b.fill(0); l.lp = 0; } this.pre.fill(0); }
}


// ---------------------------------------------------------------- SOUND MASKS: one look for the whole piece, 0-100 (a LUT for sound)
// It sits after the mix, before the final silence and the limiter. With every amount at 0 it is not even called.
// The level is matched against what comes in (slowly), so the knob changes the character and not the loudness. No hiss is ever added.
class Mask {
  constructor() {
    this.os = [new Os4(), new Os4(), new Os4(), new Os4()]; this.f = Array.from({ length: 10 }, () => new SVF()); this.lo = new Float64Array(4); this.env = 0; this.on = 0; this.go = 0; this.a = [0, 0, 0]; this.mt = 0; this.ei = 0; this.eo = 0; this.g = 1; this.ph = 0; this.ph2 = 0; this.dc = new Float64Array(4);
    this.n = 2048; this.dl = new Float32Array(this.n); this.dr = new Float32Array(this.n); this.w = 0; this.rev = new Reverb(); this.t = new Float64Array(2); this.out = new Float64Array(2); this.rh = 0; this.rx = 0;
  }
  reset() { for (const o of this.os) o.reset(); for (const f of this.f) f.reset(); this.lo.fill(0); this.dc.fill(0); this.env = 0; this.on = 0; this.a.fill(0); this.mt = 0; this.ei = this.eo = this.eh = 0; this.lim = 0; this.g = 1; this.dl.fill(0); this.dr.fill(0); this.rev.clear(); this.rh = this.rx = 0; }
  // fr = FRENCH (crushed and dirty) · tp = TAPE (warm, soft, slightly alive) · nt = NIGHT (dark and far)
  block(fr, tp, nt) {
    this.go = fr + tp + nt > 0.002 ? 1 : 0; if (this.go) { const q = this.a, s = this.on > 0 ? 0.03 : 1; q[0] += (fr - q[0]) * s; q[1] += (tp - q[1]) * s; q[2] += (nt - q[2]) * s; } [fr, tp, nt] = this.a; /* the knob glides; switched off, the last look fades into the plain mix */
    const k = fr + tp + nt; const n = k > 1 ? 1 / k : 1; this.fr = fr *= n; this.tp = tp *= n; this.nt = nt *= n; const f = this.f; const db = (x) => Math.pow(10, x / 20) - 1;
    this.thr = Math.pow(10, (-14 - fr * 10.5 - tp * 3) / 20); this.pw = 1 - 1 / (1 + fr * 3.4 + tp * 0.8 + nt * 0.4); this.at = 1 - Math.exp(-1 / ((0.0025 - fr * 0.0018 + tp * 0.012) * SR)); this.re = 1 - Math.exp(-1 / ((0.085 + tp * 0.12) * SR));
    this.dg = 1 + fr * 7 + tp * 1.6; this.dn = 1 / Math.pow(this.dg, 0.6); this.sub = 1 + fr * 2.6 + tp * 0.8; this.cw = Math.min(1, fr * 3); this.eh = Math.max(this.ei, (this.eh || 0) * (1 - 128 / (SR * 12))); /* the average is remembered through a silence: the first hit after it lands at full weight */ const lim = Math.max(0.02, Math.sqrt(Math.max(this.eh, 1e-7) / 2) * (5.5 - fr * 3.4)); this.lim = this.lim ? this.lim + (lim - this.lim) * 0.05 : 0.5; /* FRENCH: what sticks out of the average is flattened */
    for (let j = 0; j < 2; j++) { f[j].set(2500, 0.55); f[2 + j].set(72, 0.45); f[4 + j].set(Math.max(1500, 19000 * Math.pow(2, -fr * 0.6 - tp * 1.35 - nt * 2.75)), 0.29); f[6 + j].set(320, 0.3); }
    this.pres = db(fr * 4.5 - nt * 2.5); this.bump = db(tp * 2.4 + nt * 1.2 + fr * 0.8); this.mid = db(tp * 1 + nt * 1 - fr * 1.5); this.aL = 1 - Math.exp(-TAU * 120 / SR); this.aR = 1 - Math.exp(-TAU * 260 / SR);
    if (this.ei > 1e-7 && this.eo > 1e-7 && this.ei > this.eh * 0.12) { const g = clamp(Math.sqrt(this.ei / this.eo), 0.3, 3); this.g += (g - this.g) * 0.02; }
  }
  run(L, R) {
    const lo = this.lo, f = this.f; const { fr, tp, nt } = this; const iL = L, iR = R; if (this.go ? this.on < 1 : this.on > 0) this.on = clamp(this.on + (this.go ? 1 : -1) / 1536, 0, 1);
    const ae = 1 / (SR * 0.8); this.ei += (iL * iL + iR * iR - this.ei) * ae;
    // pump: one envelope for both sides
    const d = Math.max(Math.abs(L), Math.abs(R)); this.env += (d - this.env) * (d > this.env ? this.at : this.re); const gr = this.env > this.thr ? Math.pow(this.thr / this.env, this.pw) : 1; L *= gr; R *= gr;
    // the low end keeps its own soft curve: the kick does not grind the rest
    lo[0] += (L - lo[0]) * this.aL; lo[1] += (lo[0] - lo[1]) * this.aL; lo[2] += (R - lo[2]) * this.aL; lo[3] += (lo[2] - lo[3]) * this.aL; const m = (lo[1] + lo[3]) * 0.5, bl = lo[1], br = lo[3]; const mono = Math.min(1, fr + tp + nt); const lowM = tanh(m * this.sub * 1.4) / (1.4 * Math.pow(this.sub, 0.7));
    const drv = Math.min(1, fr + tp), up = 1 / Math.max(0.35, 1 - 0.3 * fr);
    L = this.os[0].drive((L - bl) * up, this.dg, this.dn, drv); R = this.os[1].drive((R - br) * up, this.dg, this.dn, drv);
    L += bl * (1 - mono) + lowM * mono; R += br * (1 - mono) + lowM * mono;
    // tone
    f[0].run(L); L += this.pres * f[0].k * f[0].bp; f[1].run(R); R += this.pres * f[1].k * f[1].bp; f[2].run(L); L += this.bump * f[2].k * f[2].bp; f[3].run(R); R += this.bump * f[3].k * f[3].bp; f[6].run(L); L += this.mid * f[6].k * f[6].bp; f[7].run(R); R += this.mid * f[7].k * f[7].bp; L = f[4].run(L); R = f[5].run(R);
    // tape transport and night width: one short moving delay (wow, flutter / slow chorus on the sides)
    if (tp > 0 || nt > 0) {
      const w = this.w; this.dl[w] = L; this.dr[w] = R; this.w = (w + 1) & (this.n - 1); this.ph += 0.55 / SR; if (this.ph >= 1) this.ph -= 1; this.ph2 += 6.1 / SR; if (this.ph2 >= 1) this.ph2 -= 1; const mt = this.mt += (Math.min(1, tp * 8) - this.mt) * 0.0008;
      const s1 = Math.sin(this.ph * TAU), base = SR * 0.0016, dev = tp * SR * (0.0007 * s1 + 0.000035 * Math.sin(this.ph2 * TAU)); const rd = (b, x) => { let p = w - x; if (p < 0) p += this.n; const i = p | 0, q = p - i; return b[i & (this.n - 1)] * (1 - q) + b[(i + 1) & (this.n - 1)] * q; };
      if (tp > 0) { const x = base + dev; L += (rd(this.dl, x) - L) * mt; R += (rd(this.dr, x) - R) * mt; }
      if (nt > 0) { const c = SR * 0.011 + SR * 0.0028 * s1, e = SR * 0.014 - SR * 0.0028 * s1; const sd = (rd(this.dl, c) - rd(this.dr, e)) * 0.5; f[8].set(260, 0.1); f[8].run(sd + (rd(this.dl, c) - rd(this.dl, e)) * 0.45); const wd = f[8].hp * nt * 0.75; L += wd; R -= wd;
        const s = (L + R) * 0.5; this.rh = 0.955 * (this.rh + s - this.rx); this.rx = s; this.rev.run(this.rh * nt * 0.42, 0.9, 0.3, this.t); L = L * (1 - nt * 0.18) + this.t[0]; R = R * (1 - nt * 0.18) + this.t[1]; }
    }
    const h = this.dc; const yl = L - h[0] + 0.9985 * h[1]; h[0] = L; h[1] = yl; const yr = R - h[2] + 0.9985 * h[3]; h[2] = R; h[3] = yr; this.eo += (yl * yl + yr * yr - this.eo) * ae;
    const o = this.on, g = this.g * (1 + fr * 0.16); const cl = this.os[2].drive(yl * g, 1 / this.lim, this.lim, this.cw), cr = this.os[3].drive(yr * g, 1 / this.lim, this.lim, this.cw); this.out[0] = iL * (1 - o) + cl * o; this.out[1] = iR * (1 - o) + cr * o; return this.out;
  }
}

const MID_SEND = [0, 0, 0, 0, 0.8, 1, 0.6, 0.25, 0, 0, 0.6]; // parallel mid bus: acid riff stab noise lead
// formant pairs (Hz) the mid bus morphs through: oh · ah · eh · ee · uh
const VOWELS = [[520, 880], [760, 1180], [620, 1750], [420, 2250], [480, 1050]];
const SC_AMT = [0, 0, 0.08, 0.8, 0.55, 0.6, 0.65, 0.5, 0.7, 0.25, 0.45];
const DLY_SEND = [0, 0.06, 0.04, 0, 0.16, 0.18, 0.2, 0.22, 0.22, 0.3, 0.3];
const REV_SEND = [0.02, 0.16, 0.06, 0, 0.07, 0.1, 0.22, 0.26, 0.45, 0.5, 0.25];

// ---------------------------------------------------------------- processor
const FINE_SUB = 0.6; // typical sub level: the half of it that bypasses the master distortion gets the gain the curve gives at this level
// ---------------------------------------------------------------- HD: the finished mix in full width (QUALITY: HD). Off = not called at all.
// Width is added only to the SIDE of the picture: in mono, or in the bass, nothing changes.
const WIDE = [0, 0, 0.1, 0, 0.35, 0.8, 1, 0.5, 1.1, 0.4, 0.8], ROOM = [0, 0.55, 0.5, 0, 0, 0.1, 0.15, 0.1, 0, 0.1, 0]; // chorus and early reflections, per instrument
class Hd {
  constructor() { this.n = 1; while (this.n < SR * 0.05) this.n <<= 1; this.b = new Float32Array(this.n); this.r = new Float32Array(this.n); this.w = 0; this.ph = 0; this.t = [0, 0, 0, 0]; this.dt = [0, 0, 0, 0]; this.h1 = 0; this.h2 = 0; this.ap = [142, 107, 379, 277].map((x) => { const L = Math.round(x * SR / 29761); return { b: new Float32Array(L), w: 0, L }; }); this.m = [new SVF(), new SVF()]; this.s = [0, 0]; this.hp = 1 - Math.exp(-TAU * 260 / SR); this.sh = 1 - Math.exp(-TAU * 5200 / SR); this.fx = [0.0113, 0.0197, 0.0271, 0.0353].map((x) => Math.round(x * SR)); }
  block(N) { this.ph += N / SR; const at = (c, d, f, o) => (c + d * Math.sin(this.ph * TAU * f + o)) * 0.001 * SR; const g = [at(7, 1.9, 0.31, 0), at(13.5, 2.3, 0.23, 2), at(19, 2.1, 0.37, 4), at(26, 2.6, 0.19, 1)]; for (let k = 0; k < 4; k++) { if (!this.t[k]) this.t[k] = g[k]; this.dt[k] = (g[k] - this.t[k]) / N; } this.m[0].set(230, 0.45); this.m[1].set(230, 0.45); }
  side(x, r) { // what goes to the left with a plus and to the right with a minus
    const M = this.n - 1, b = this.b, w = this.w; b[w] = x; this.r[w] = r; let s = 0;
    for (let k = 0; k < 4; k++) { this.t[k] += this.dt[k]; const p = this.t[k], i = p | 0, f = p - i; const a = b[(w - i) & M]; s += (a + (b[(w - i - 1) & M] - a) * f) * (k & 1 ? -1 : 1); }
    const q = this.r, F = this.fx; s = s * 0.5 + (q[(w - F[0]) & M] - q[(w - F[1]) & M]) * 0.7 + (q[(w - F[2]) & M] - q[(w - F[3]) & M]) * 0.4; this.w = (w + 1) & M;
    this.h1 += (s - this.h1) * this.hp; s -= this.h1; this.h2 += (s - this.h2) * this.hp; return s - this.h2; // no width under 260 Hz: the bass stays in the middle
  }
  diffuse(x) { for (const a of this.ap) { const y = a.b[a.w]; const v = x - y * 0.62; a.b[a.w] = v; if (++a.w >= a.L) a.w = 0; x = y + v * 0.62; } return x; } // a denser room: no separate echoes at the start of the tail
  tone(x, c, h) { const m = this.m[c]; m.run(x); x += -0.24 * h * m.k * m.bp; this.s[c] += (x - this.s[c]) * this.sh; return x + (x - this.s[c]) * 0.62 * h; } // less mud at 230 Hz, more air on top
  clear() { this.b.fill(0); this.r.fill(0); for (const a of this.ap) a.b.fill(0); for (const m of this.m) m.reset(); this.s = [0, 0]; this.h1 = this.h2 = 0; }
}
const HD_GAIN = 1.02;

class PlasticProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.params = new Params();
    this.events = []; this.autos = []; this.dirty = false;
    this.pools = VOICE_CLASS.map((C, ch) => Array.from({ length: POLY[ch] }, () => new C(ch))); for (let c = 0; c < 3; c++) for (const v of this.pools[c]) v.k2 = new KIT[c]();
    this.bufL = Array.from({ length: NCH }, () => new Float32Array(128)); this.bufR = Array.from({ length: NCH }, () => new Float32Array(128));
    this.sc = new Float32Array(128); this.scEnv = 0; this.scTrig = -1;
    this.delay = new Delay(); this.rev = new Reverb(); this.tmp = new Float32Array(2);
    this.djL = new SVF(); this.djR = new SVF(); this.djHL = new SVF(); this.djHR = new SVF();
    this.compEnv = 0; this.limEnv = 0; this.detHp = 0; this.detX = 0; this.dcL = [0, 0]; this.dcR = [0, 0];
    this.la = 64; this.laL = new Float32Array(this.la); this.laR = new Float32Array(this.la); this.laW = 0;
    this.crushHold = [0, 0]; this.crushCnt = 0;
    this.stut = { on: false, len: 0, buf: new Float32Array(SR * 2 * 2), w: 0, r: 0, cap: false, fade: 0 };
    this.chaosRW = 0; this.chaosMod = 0; this.pinkB = [0, 0, 0];
    this.rec = false; this.recBuf = null; this.recW = 0; this.recChunk = 16384;
    this.meterAcc = 0; this.meterPeak = 0; this.meterN = 0; this.blocks = 0; this.chLevel = new Float32Array(NCH); this.late = 0; this.maxLate = 0; this.played = 0; this.dropped = 0; this.lateLog = []; this.dropLate = Math.round(SR * 0.05); this.voiceCount = 0;
    this.bpm = 120; this.alive = true; this.nanResets = 0;
    this.P = { t: AG.map(() => ({})), ac: new Float32Array(NCH), bend: new Float32Array(NCH).fill(1), chaosMod: 0, bpm: 120, cleanKit: 0 };
    this.osCh = AG.map(() => [new Os4(), new Os4()]); this.osMid = [new Os4(), new Os4()]; this.osM = [new Os4(), new Os4()]; this.sub = [0, 0, 0, 0]; this.fine = 1;
    this.fx = { gate: 0, tape: null, gph: 0, silent: 0, sg: 1 };
    // LOW-END INTELLIGENCE + MID IDENTITY state
    this.lo = { bL1: 0, bL2: 0, bR1: 0, bR2: 0, hL1: 0, hL2: 0, hR1: 0, hR2: 0, m1: 0, m2: 0, s1: 0, s2: 0, env: 0, gr: 1 };
    this.midHp = [new SVF(), new SVF()]; this.fm1 = [new SVF(), new SVF()]; this.fm2 = [new SVF(), new SVF()]; this.mud = [new SVF(), new SVF()]; this.scoop = [new SVF(), new SVF()]; this.fmtPh = 0;
    capInit();
    this.vol = new Float32Array(NCH); this.ds = new Float32Array(NCH); this.rs = new Float32Array(NCH); this.pl = new Float32Array(NCH); this.pr = new Float32Array(NCH); this.drv = new Float32Array(NCH); this.sca = new Float32Array(NCH);
    this.eqH = AG.map(() => [new SVF(), new SVF()]); this.eqL = AG.map(() => [new SVF(), new SVF()]); this.hpOn = new Uint8Array(NCH); this.lpOn = new Uint8Array(NCH); this.rvHp = 0; this.rvX = 0;
    this.tkeys = AG.map((a) => TKEYS.map((k) => [k, `${a}.${k}`])); this.ckeys = AG.map((a) => ({ acut: `${a}.acut`, vol: `${a}.vol`, pan: `${a}.pan`, drive: `${a}.drive`, ds: `${a}.dsend`, rs: `${a}.rsend`, me: `${a}.mecho`, mr: `${a}.mroom`, hp: `${a}.hp`, lp: `${a}.lp`, ag: `${a}.again` }));
    this.synKeys = AG.map((a) => `${a}.syn`); this.hd = null;
    this.defaults();
    this.schedPort = null;
    this.port.onmessage = (e) => this.onMsg(e.data, true);
    const po = options && options.processorOptions;
    if (po) {
      if (po.banks) for (const b of po.banks) BANKS.set(b.id, b);
      if (po.params) for (const p of po.params) this.params.jump(p.key, p.value);
      if (po.events) this.addEvents(po.events);
      if (po.autos) for (const a of po.autos) this.autos.push(a);
      if (po.bpm) this.bpm = po.bpm;
      if (po.seed !== undefined) setSeed(po.seed);
      this.autos.sort((a, b) => a.f - b.f);
    }
  }

  defaults() {
    const D = {
      'm.distortion': 0.5, 'm.saturation': 0.5, 'm.crush': 0.1, 'm.filter': 0.5, 'm.resonance': 0.35, 'm.feedback': 0.3, 'm.width': 0.55, 'm.chaos': 0.15, 'm.pressure': 0.65, 'm.noise': 0.15,
      'auto.filter': 0, 'auto.reverb': 0.1, 'auto.drive': 0, 'auto.noise': 0, 'auto.delay': 0.1, 'm.master': 1.0, 'auto.level': 0, 'auto.clean': 0, 'auto.wet': 1, 'm.leadCarve': 0, 'm.carveF': 450, 'm.fine': 1,
    };
    const T = {
      kick: { tune: 0.45, decay: 0.5, drive: 0.55, click: 0.5 }, snare: { tune: 0.5, decay: 0.45, drive: 0.4, tone: 0.5 }, hat: { tune: 0.5, decay: 0.4, drive: 0.2, tone: 0.6 },
      bass: { cutoff: 0.45, res: 0.35, drive: 0.6, decay: 0.45 }, acid: { cutoff: 0.4, res: 0.75, drive: 0.5, env: 0.6 }, riff: { cutoff: 0.6, res: 0.3, drive: 0.65, detune: 0.45 },
      stab: { cutoff: 0.55, res: 0.35, drive: 0.4, decay: 0.35 }, keys: { cutoff: 0.5, res: 0.2, drive: 0.1, decay: 0.5, attack: 0, release: 0.35 }, atmos: { cutoff: 0.4, res: 0.2, drive: 0.15, motion: 0.5 },
      fx: { cutoff: 0.7, res: 0.4, drive: 0.3, size: 0.6 }, lead: { cutoff: 0.6, res: 0.25, drive: 0.4, fm: 0.45, dark: 1 },
    };
    const VOL = [0.8, 0.75, 0.62, 0.66, 0.62, 0.66, 0.52, 0.45, 0.48, 0.55, 0.52];
    for (const [k, v] of Object.entries(D)) this.params.jump(k, v);
    AG.forEach((a, i) => { for (const [k, v] of Object.entries(T[a])) this.params.jump(`${a}.${k}`, v); this.params.jump(`${a}.vol`, VOL[i]); this.params.jump(`${a}.pan`, 0); this.params.jump(`${a}.acut`, 0); this.params.jump(`${a}.dsend`, 0.5); this.params.jump(`${a}.rsend`, 0.5); this.params.jump(`${a}.hp`, 0); this.params.jump(`${a}.lp`, 0); this.params.jump(`${a}.again`, 0); });
    for (const [k, v] of Object.entries({ 'm.subGain': -1.5, 'm.bassDuck': 1, 'm.bassHarm': 0.4, 'm.lowThr': 0.15, 'm.lowRatio': 3, 'm.midMix': 0.3, 'm.midDrive': 0.5, 'm.formant': 0.4, 'auto.formant': 0.5, 'm.mud': -2 })) this.params.jump(k, v);
    this.params.jump('m.masterDrive', 0.3); this.params.jump('m.masterSat', 0.5); this.params.jump('m.reverbHp', 380);
  }

  onMsg(m, fromMain) {
    switch (m.type) {
      case 'connect': this.schedPort = m.port; this.schedPort.onmessage = (e) => this.onMsg(e.data, false); break;
      case 'events': this.addEvents(m.list); break;
      case 'bank': BANKS.set(m.bank.id, m.bank); break; case 'unbank': BANKS.delete(m.id); break;
      case 'autos': for (const a of m.list) this.autos.push(a); this.autos.sort((a, b) => a.f - b.f); break;
      case 'param': if (m.key.startsWith('fx.')) { this.fxSet(m.key, m.value, m.dur || 0); break; } this.params.set(m.key, m.value); if (m.key === 'bpm') this.bpm = m.value; break;
      case 'params': for (const p of m.list) { this.params.set(p.key, p.value); if (p.key === 'bpm') this.bpm = p.value; } break;
      case 'bpm': this.bpm = m.value; break;
      case 'cancel': { const chs = new Set(m.channels); this.events = this.events.filter((e) => !(e.f >= m.from && chs.has(e.c))); break; }
      case 'cancelAll': this.events = this.events.filter((e) => e.f < m.from); this.autos = this.autos.filter((a) => a.f < m.from); break;
      case 'now': { const f = currentFrame + 64; this.addEvents(m.list.map((e) => ({ ...e, f }))); break; }
      case 'off': for (const v of this.pools[m.c]) if (v.active && v.note === m.n && v.t < v.gate) v.gate = v.t; break; // a key was released
      case 'stutter': this.stutter(m.on, m.steps || 1); break;
      case 'record': this.setRecord(m.on); break;
      case 'panic': this.panic(); break;
      case 'ping': this.post({ type: 'pong', frame: currentFrame }); break;
      case 'seed': setSeed(m.value); break;
      case 'ramp': this.params.ramp(m.key, m.to, currentFrame, m.dur); break;
      default: break;
    }
  }
  post(msg, transfer) { (this.schedPort || this.port).postMessage(msg, transfer || []); }

  addEvents(list) { for (const e of list) this.events.push(e); this.events.sort((a, b) => a.f - b.f); }

  panic() {
    for (const pool of this.pools) for (const v of pool) v.active = false;
    if (this.mask) this.mask.reset(); if (this.hd) this.hd.clear(); this.delay.clear(); this.rev.clear(); this.djL.reset(); this.djR.reset(); this.djHL.reset(); this.djHR.reset(); this.compEnv = 0; this.limEnv = 0;
    this.dcL = [0, 0]; this.dcR = [0, 0]; this.sub.fill(0); for (const o of [...this.osCh.flat(), ...this.osMid, ...this.osM]) o.reset();
  }

  stutter(on, steps) {
    const st = this.stut;
    if (on) { st.len = Math.max(64, Math.min(st.buf.length / 2 - 1, (steps * 60 / this.bpm / 4) * SR | 0)); st.cap = true; st.w = 0; st.r = 0; st.on = true; }
    else st.on = false;
  }

  // PERFORMANCE FX — beat repeat, rhythmic gate, tape stop (scheduled by the performer or played by the human)
  fxSet(key, value, dur) {
    if (key === 'fx.stutter') this.stutter(value > 0, value || 1);
    else if (key === 'fx.gate') this.fx.gate = clamp(value, 0, 1);
    else if (key === 'fx.silence') { this.fx.silent = Math.max(0, Math.round(dur || SR * 60 / this.bpm)); if (value > 1) { this.delay.clear(); this.rev.clear(); } } // COMPLETE silence: output muted, tails flushed when value > 1
    else if (key === 'fx.tapestop') this.fx.tape = value > 0 ? { t: 0, dur: Math.max(SR * 0.2, dur || (SR * 60 / this.bpm)), pos: CAP.w - 2048, speed: 1 } : null;
  }

  setRecord(on) {
    if (on && !this.rec) { this.rec = true; this.recBuf = new Int16Array(this.recChunk * 2); this.recW = 0; this.post({ type: 'recStarted', frame: currentFrame }); }
    else if (!on && this.rec) { this.rec = false; this.flushRec(true); }
  }
  flushRec(final) {
    if (this.recW > 0) { const chunk = this.recBuf.slice(0, this.recW * 2); this.port.postMessage({ type: 'rec', data: chunk }, [chunk.buffer]); }
    this.recW = 0; if (final) { this.port.postMessage({ type: 'recStopped', frame: currentFrame }); this.recBuf = null; }
  }

  noteOn(e, delay) {
    const ch = e.c; const pool = this.pools[ch]; if (!pool) return;
    if (ch === 0) this.scTrig = delay;
    let v;
    if (ch === 3 || ch === 4) { v = pool[0]; if (v.active && !e.sl) { /* retrigger mono */ } }
    else if (ch === 2 && e.n === 42) { for (const o of pool) if (o.active && o.note === 46) { o.env *= 0.15; if (o.nw) o.nw.choke = fall(0.006); o.cho = true; } v = pool.find((x) => !x.active); }
    else v = pool.find((x) => !x.active);
    if (!v) { v = pool[0]; for (const x of pool) if (x.t > v.t) v = x; }
    v.start(e, delay); if (ch < 3) kitStart(v, e, this.P); const sp = this.params.p.get(this.synKeys[ch]), sy = sp ? Math.round(sp.t) : 0; const bk = sy > 100 ? BANKS.get(sy) : null; if (bk) { v.cho = false; v.nw = null; bankStart(v, e, bk, this.P); v.wd = 2; return; } v.wd = 0; if (WIDE_SY.has(sy) && ROLE_GAIN[ch]) wideStart(v, e, sy); else if (sy > 0 && BODY_GAIN[ch] && BODY_GAIN[ch][sy]) bodyStart(v, e, sy); else if (v.sy) { v.sy = 0; if (ch === 3 || ch === 4) { v.wasOn = false; v.init(e); } } // which body plays this note
  }

  process(inputs, outputs) {
    const out = outputs[0]; const OL = out[0]; const OR = out[1] || out[0]; const N = OL.length; const frame = currentFrame; const end = frame + N;
    const P = this.params; P.tick(frame);
    // automation (scheduled parameter moves)
    while (this.autos.length && this.autos[0].f < end) {
      const a = this.autos.shift();
      if (a.key.charCodeAt(0) === 102 && a.key.startsWith('fx.')) { this.fxSet(a.key, a.to, a.dur); continue; }
      if (a.dur > 0) P.ramp(a.key, a.to, a.f, a.dur); else P.jump(a.key, a.to);
      if (a.key === 'bpm') this.bpm = a.to;
    }
    // events
    let k = 0;
    while (k < this.events.length && this.events[k].f < end) { const e = this.events[k]; const d = e.f - frame; this.played++; if (d < 0) { this.late++; if (-d > this.maxLate) this.maxLate = -d; if (this.lateLog.length < 40) this.lateLog.push([e.c, e.n, Math.round(-d / SR * 1000), frame]); } if (d > -this.dropLate || e.c === 9 || e.c === 8) this.noteOn(e, Math.max(0, d)); else this.dropped++; k++; }
    if (k) this.events.splice(0, k);
    // parameter snapshot for voices
    const cleanC = clamp(P.get('auto.clean', 0), 0, 1); /* section colour: 0 = as designed, 1 = clean (no drive, no saturation, no noise bed) */
    for (let c = 0; c < NCH; c++) {
      const t = this.P.t[c];
      for (const [key, full] of this.tkeys[c]) { const x = P.p.get(full); if (x) t[key] = x.v; }
      this.P.ac[c] = P.get(this.ckeys[c].acut, 0); this.P.bend[c] = Math.pow(2, P.get(AG[c] + '.bend', 0) / 12);
      if (c >= 3 && cleanC > 0.01 && t.drive !== undefined) t.drive *= 1 - cleanC * 0.8; /* CLEAN colour: the synths' own drive is softened */
    }
    const hdx = P.p.get('m.hd'), hd = hdx && hdx.v > 0.001 ? Math.min(1, hdx.v) : 0; this.P.hd = hd > 0.5; if (hd > 0) (this.hd = this.hd || new Hd()).block(N); const H = this.hd, hdG = 1 + (HD_GAIN - 1) * hd;
    const chaos = P.get('m.chaos'); this.P.bpm = this.bpm;
    this.chaosRW = clamp(this.chaosRW * 0.995 + rmod() * 0.08, -1, 1); this.P.chaosMod = this.chaosRW * chaos; this.P.cleanKit = P.get('m.cleanKit', 0); this.P.snr = P.get('m.snr', 0) > 0.5; this.P.kit = P.get('m.kit', 0) > 0.5; /* DRUMS: NEW */ this.P.touch = clamp(P.get('m.touch', 0), 0, 1); /* TOUCH: how much the velocity opens the sound (0 = it only changes the volume) */ { const f = P.get('m.fine', 1); this.fine = this.P.fine = f < 0.01 ? 0 : f > 0.99 ? 1 : f; } /* DISTORTION: 0 = CLASSIC, 1 = FINE, in between only while switching (a short crossfade) */ // voices read a plain snapshot (no .get inside a voice)
    // render voices
    let vc = 0;
    for (let c = 0; c < NCH; c++) {
      const L = this.bufL[c], R = this.bufR[c]; L.fill(0); R.fill(0);
      for (const v of this.pools[c]) if (v.active) { try { if (v.wd === 2) bankRender(v, L, R, N, this.P); else if (v.nw) kitRender(v, L, R, N); else if (v.wd) wideRender(v, L, R, N, this.P); else if (v.sy) bodyRender(v, L, R, N, this.P); else v.render(L, R, N, this.P); } catch (err) { v.active = false; if (!this.voiceErr) { this.voiceErr = true; this.port.postMessage({ type: 'voiceError', ch: c, message: String(err && err.message) }); } } vc++; } // one broken voice must never kill the engine
    }
    this.voiceCount = vc;
    // sidechain envelope from kick triggers
    const scC = decayCoef(0.11 + P.get('m.pressure') * 0.08);
    for (let i = 0; i < N; i++) { if (i === this.scTrig) this.scEnv = 1; this.sc[i] = this.scEnv; this.scEnv *= scC; }
    this.scTrig = -1;
    // mix params
    const vol = this.vol, pl = this.pl, pr = this.pr, drv = this.drv, sca = this.sca;
    const pressure = P.get('m.pressure'); const aggro = P.get('m.distortion'); const autoDrive = P.get('auto.drive'); const carve = clamp(P.get('m.leadCarve', 0), 0, 1);
    for (let c = 0; c < NCH; c++) {
      const ck = this.ckeys[c]; vol[c] = P.get(ck.vol); const pan = clamp(P.get(ck.pan), -1, 1);
      pl[c] = Math.cos((pan + 1) * Math.PI / 4); pr[c] = Math.sin((pan + 1) * Math.PI / 4);
      drv[c] = c === 0 || c === 1 || c === 2 ? 0 : P.get(ck.drive) * (0.25 + aggro * 0.6 + autoDrive * 0.4) * P.get('m.drivemul', 1) * (1 - cleanC);
      vol[c] *= Math.pow(10, P.get(ck.ag, 0) / 20);
      sca[c] = SC_AMT[c] * (0.55 + pressure * 0.6);
      const hpf = P.get(ck.hp, 0), lpf = P.get(ck.lp, 0); if (c === 8 && carve > 0.01) vol[c] *= Math.pow(10, -1 * carve / 20); /* CARVE: the pad dips 1 dB and opens a hole around 450 Hz (below) for the lead / riff; its low warmth stays */ this.hpOn[c] = hpf > 15 ? 1 : 0; this.lpOn[c] = lpf > 100 ? 1 : 0;
      if (this.hpOn[c]) { this.eqH[c][0].set(hpf, 0.15); this.eqH[c][1].set(hpf, 0.15); } if (this.lpOn[c]) { this.eqL[c][0].set(lpf, 0.15); this.eqL[c][1].set(lpf, 0.15); }
      this.ds[c] = DLY_SEND[c] * 2 * P.get(ck.ds, 0.5) + (P.get(ck.ds, 0.5) > 0.75 && DLY_SEND[c] === 0 ? (P.get(ck.ds) - 0.75) : 0); this.rs[c] = REV_SEND[c] * 2 * P.get(ck.rs, 0.5) + (P.get(ck.rs, 0.5) > 0.75 && REV_SEND[c] < 0.05 ? (P.get(ck.rs) - 0.75) : 0); if (c === 10) { const dk = P.get('lead.dark', 1); this.rs[c] *= 1 + dk * 0.7; this.ds[c] *= 1 + dk * 0.3; } /* DARK LEAD: it lives in the room */
      const me = P.get(ck.me, 0.5), mr = P.get(ck.mr, 0.5); if (me !== 0.5) this.ds[c] = me < 0.5 ? this.ds[c] * me * 2 : this.ds[c] + (me - 0.5); if (mr !== 0.5) this.rs[c] = mr < 0.5 ? this.rs[c] * mr * 2 : this.rs[c] + (mr - 0.5); // the MIXER: in the middle, what the sound asks for
    }
    const wet = clamp(P.get('auto.wet', 1), 0, 1.5); const dlySend = wet * (1 + P.get('auto.delay') * 2.5) + P.get('user.delay', 0) * 2.5, revSend = wet * (1 + P.get('auto.reverb') * 2.5) + P.get('user.reverb', 0) * 2.5; /* wet = the section colour (scales the machine's own sends and throws); user.* = the human's throws, always at full strength */
    const fb = clamp(0.2 + P.get('m.feedback') * 0.68 + P.get('auto.fb', 0), 0, 0.92); const dTime = (60 / this.bpm) * 0.75;
    const revG = clamp(0.84 + P.get('fx.size') * 0.12, 0, 0.965); const damp = 0.25 + (1 - P.get('m.feedback')) * 0.35;
    // master params
    const fval = clamp((P.get('m.filter') - 0.5) * 2 + P.get('auto.filter'), -1, 1); const res = P.get('m.resonance');
    const lpF = fval < 0 ? 20000 * Math.pow(2, fval * 9) : 20000, hpF = fval > 0 ? 18 * Math.pow(2, fval * 9.3) : 18;
    const engage = Math.min(1, Math.abs(fval) * 4); const fres = res * 0.92 * engage;
    this.djL.set(lpF, fres); this.djR.set(lpF, fres); this.djHL.set(hpF, fres); this.djHR.set(hpF, fres);
    const dist = clamp(P.get('m.distortion') * P.get('m.masterDrive', 0.3) * 2 + autoDrive * 0.4, 0, 1.2) * (1 - cleanC); const dg = 1 + dist * 6; const dnorm = 1 / Math.pow(dg, 0.42);
    const sat = P.get('m.saturation') * P.get('m.masterSat', 0.5) * 2 * (1 - cleanC * 0.85); const rvA = Math.exp(-2 * Math.PI * P.get('m.reverbHp', 380) / SR); const crush = P.get('m.crush') * (1 - cleanC); const bits = Math.pow(2, 16 - crush * 11); const srRed = 1 + Math.floor(crush * crush * 14);
    const thr = Math.pow(10, (-8 - pressure * 9) / 20); const ratio = 1.4 + pressure * 3; const makeup = Math.pow(10, (pressure * 4.5) / 20);
    const cAtk = 1 - Math.exp(-1 / (0.004 * SR)), cRel = 1 - Math.exp(-1 / (0.12 * SR));
    const width = P.get('m.width') * 2; const noiseLvl = (P.get('m.noise') * 0.0015 + P.get('auto.noise') * 0.006) * (1 - cleanC);
    // low end: bass split (sub / top / generated harmonics), master low-band dynamics, sub kept mono
    const aSub = Math.exp(-TAU * 115 / SR), aHarm = Math.exp(-TAU * 170 / SR), aLow = Math.exp(-TAU * 105 / SR);
    const subG = Math.pow(10, P.get('m.subGain', -1.5) / 20), harm = P.get('m.bassHarm', 0.4), kTail = P.get('m.kickTail', 0), bDuck = P.get('m.bassDuck', 1);
    const lowThr = P.get('m.lowThr', 0.15), lowRatio = P.get('m.lowRatio', 3), lAtk = 1 - Math.exp(-1 / (0.008 * SR)), lRelC = 1 - Math.exp(-1 / (0.16 * SR));
    // mid identity: parallel band-limited saturation through a moving formant pair
    const midMix = P.get('m.midMix', 0.3) * (1 - cleanC * 0.9), mdg = 1 + P.get('m.midDrive', 0.5) * 9, mdn = 1 / Math.pow(mdg, 0.55), fAmt = P.get('m.formant', 0.4);
    if (midMix > 0.005) {
      this.fmtPh += N / SR * TAU * 0.06; const pos = clamp(P.get('auto.formant', 0.5) + Math.sin(this.fmtPh) * 0.12, 0, 0.999) * (VOWELS.length - 1);
      const vi = Math.floor(pos), vf = pos - vi; const v0 = VOWELS[vi], v1 = VOWELS[Math.min(VOWELS.length - 1, vi + 1)];
      const f1 = v0[0] + (v1[0] - v0[0]) * vf, f2 = v0[1] + (v1[1] - v0[1]) * vf;
      for (let j = 0; j < 2; j++) { this.midHp[j].set(380, 0.1); this.fm1[j].set(f1, 0.82); this.fm2[j].set(f2, 0.8); }
    }
    const mudA = Math.pow(10, P.get('m.mud', -2) / 20) - 1; this.mud[0].set(290, 0.35); this.mud[1].set(290, 0.35);
    const scoopA = Math.pow(10, -6 * carve / 20) - 1; if (carve > 0.01) { const cf = P.get('m.carveF', 450); this.scoop[0].set(cf, 0.25); this.scoop[1].set(cf, 0.25); } /* pad scoop: up to −6 dB, broad, centred where the lead (≈420 Hz) or the riff (≈850 Hz) sings */
    const lo = this.lo;
    const master = P.get('m.master', 1.0) * Math.pow(10, (P.get('auto.level') + P.get('m.modegain', 0)) / 20); const ceil = 0.89; const lRel = decayCoef(0.09);
    const mF = P.get('m.mkFrench', 0), mT = P.get('m.mkTape', 0), mN = P.get('m.mkNight', 0); const masked = mF + mT + mN > 0.002 || (this.mask && this.mask.on > 0); if (masked) (this.mask = this.mask || new Mask()).block(mF, mT, mN); else if (this.mask && this.mask.ei) this.mask.reset();
    const st = this.stut; const tmp = this.tmp;
    let acc = 0, peak = 0;
    for (let c = 0; c < NCH; c++) { let m = 0; const L = this.bufL[c]; for (let i = 0; i < N; i += 8) { const v = Math.abs(L[i]); if (v > m) m = v; } this.chLevel[c] = Math.max(m * vol[c], this.chLevel[c] * 0.9); }
    const fine = this.fine;
    if (fine > 0) for (let c = 3; c < NCH; c++) { // FINE channel drive, block by block; it fades in with the knob instead of switching on
      const d = c === 10 ? drv[c] * (1 + 4 * Math.max(0, (this.P.t[10].drive ?? 0) - 0.4)) : drv[c]; /* LEAD: above 40 DIRT really bites */
      if (d <= 0.0005 || this.chLevel[c] < 1e-6) continue; const l = this.bufL[c], r = this.bufR[c]; const g = 1 + d * 3.5, k = 0.6 / tanh(g * 0.6), w = Math.min(1, d * 20), g0 = 1 + drv[c] * 3.5, k0 = 0.6 / tanh(g0 * 0.6), on = drv[c] > 0.01; const [a, b] = this.osCh[c];
      let mono = true; for (let i = 0; i < N; i++) if (l[i] !== r[i]) { mono = false; break; }
      for (let i = 0; i < N; i++) { const x = l[i], z = a.drive(x, g, k, w); l[i] = fine < 1 ? z * fine + (on ? tanh(x * g0) * k0 : x) * (1 - fine) : z; }
      if (mono) { r.set(l); b.u.set(a.u); b.v.set(a.v); b.d.set(a.d); b.e.set(a.e); } else for (let i = 0; i < N; i++) { const x = r[i], z = b.drive(x, g, k, w); r[i] = fine < 1 ? z * fine + (on ? tanh(x * g0) * k0 : x) * (1 - fine) : z; }
    }
    const cleanG = Math.pow(dg, 0.58) * (1 + (sat > 0.01 ? sat * 1.5 : 0)) / (1 + (sat > 0.01 ? sat * 0.525 : 0)); // CLEAN: same level, no curve
    const subA = 1 - Math.exp(-TAU * 110 / SR), subK = 0.5, subG2 = tanh(FINE_SUB * dg) * dnorm / FINE_SUB, sS = sat > 0.01 ? sat * 1.5 : 0;
    for (let i = 0; i < N; i++) {
      let L = 0, R = 0, dS = 0, rS = 0, dSR = 0, mL = 0, mR = 0, wS = 0, wR = 0; const sc = this.sc[i];
      for (let c = 0; c < NCH; c++) {
        let l = this.bufL[c][i], r = this.bufR[c][i];
        if (l === 0 && r === 0) continue;
        if (fine === 0 && drv[c] > 0.01) { const g = 1 + drv[c] * 3.5; const nn = 1 / tanh(g * 0.6); l = tanh(l * g) * nn * 0.6; r = tanh(r * g) * nn * 0.6; }
        if (this.hpOn[c]) { const e = this.eqH[c]; e[0].run(l); l = e[0].hp; e[1].run(r); r = e[1].hp; }
        if (this.lpOn[c]) { const e = this.eqL[c]; l = e[0].run(l); r = e[1].run(r); }
        if (c === 8 && carve > 0.01) { const q = this.scoop; q[0].run(l); l += scoopA * q[0].k * q[0].bp; q[1].run(r); r += scoopA * q[1].k * q[1].bp; }
        let duck = 1 - sca[c] * sc;
        if (c === 0 && kTail > 0) duck = 1 - kTail * (1 - sc); // KICK: transient intact, sustained sub tail trimmed
        if (c === 3) { // BASS: frequency-dependent sidechain — the sub yields fully to the kick, the harmonics keep talking
          lo.bL1 += (1 - aSub) * (l - lo.bL1); lo.bL2 += (1 - aSub) * (lo.bL1 - lo.bL2); lo.bR1 += (1 - aSub) * (r - lo.bR1); lo.bR2 += (1 - aSub) * (lo.bR1 - lo.bR2);
          const sL = lo.bL2, sR = lo.bR2; const hL = tanh(sL * 4.5) * 0.45, hR = tanh(sR * 4.5) * 0.45;
          lo.hL1 += (1 - aHarm) * (hL - lo.hL1); lo.hL2 += (1 - aHarm) * (lo.hL1 - lo.hL2); lo.hR1 += (1 - aHarm) * (hR - lo.hR1); lo.hR2 += (1 - aHarm) * (lo.hR1 - lo.hR2);
          const dSub = 1 - Math.min(0.97, sca[c] * sc * 1.25 * bDuck), dTop = 1 - Math.min(0.9, sca[c] * sc * 0.4 * bDuck);
          l = sL * subG * dSub + (l - sL) * dTop + (hL - lo.hL2) * harm; r = sR * subG * dSub + (r - sR) * dTop + (hR - lo.hR2) * harm; duck = 1;
        }
        const gl = vol[c] * duck;
        l *= gl * pl[c] * 1.414; r *= gl * pr[c] * 1.414;
        L += l; R += r; if (hd > 0) { wS += (l + r) * WIDE[c]; wR += (l + r) * ROOM[c]; } if (MID_SEND[c] > 0) { mL += l * MID_SEND[c]; mR += r * MID_SEND[c]; } const dd = this.ds[c]; dS += l * dd; dSR += r * dd; rS += (l + r) * this.rs[c];
      }
      if (midMix > 0.005 && (mL !== 0 || mR !== 0)) { // MID IDENTITY BUS
        this.midHp[0].run(mL); this.midHp[1].run(mR); let xl = fine < 1 ? tanh(this.midHp[0].hp * mdg) * mdn : 0, xr = fine < 1 ? tanh(this.midHp[1].hp * mdg) * mdn : 0; if (fine > 0) { const zl = this.osMid[0].tanh(this.midHp[0].hp, mdg, mdn), zr = this.osMid[1].tanh(this.midHp[1].hp, mdg, mdn); xl += (zl - xl) * fine; xr += (zr - xr) * fine; }
        this.fm1[0].run(xl); this.fm2[0].run(xl); this.fm1[1].run(xr); this.fm2[1].run(xr);
        xl = xl * (1 - fAmt) + (this.fm1[0].bp * this.fm1[0].k + this.fm2[0].bp * this.fm2[0].k * 0.85) * fAmt * 1.4;
        xr = xr * (1 - fAmt) + (this.fm1[1].bp * this.fm1[1].k + this.fm2[1].bp * this.fm2[1].k * 0.85) * fAmt * 1.4;
        L += xl * midMix; R += xr * midMix;
      }
      if (hd > 0) { const s = H.side(wS, wR) * hd * 0.38; L += s; R -= s; }
      this.delay.run(dS * dlySend, dSR * dlySend, dTime, fb, tmp); L += tmp[0] * 0.7; R += tmp[1] * 0.7;
      this.rvHp = rvA * (this.rvHp + rS - this.rvX); this.rvX = rS;
      this.rev.run(hd > 0 ? this.rvHp * 0.5 * revSend * (1 - hd) + H.diffuse(this.rvHp * 0.5 * revSend) * hd : this.rvHp * 0.5 * revSend, revG, damp, tmp); L += tmp[0]; R += tmp[1];
      // capture the machine's own sound for the NOISE engine's chop/grain resampling
      CAP.L[CAP.w] = L; CAP.R[CAP.w] = R; if (++CAP.w >= CAP.n) CAP.w = 0;
      // noise bed (pinkish)
      if (noiseLvl > 0.0005) { const w = rnd(); this.pinkB[0] = 0.997 * this.pinkB[0] + w * 0.029; this.pinkB[1] = 0.985 * this.pinkB[1] + w * 0.032; const pk = this.pinkB[0] + this.pinkB[1] + w * 0.02; L += pk * noiseLvl * 4; R += (pk * 0.8 + rnd() * 0.01) * noiseLvl * 4; }
      // LOW-END INTELLIGENCE: compress only the low band (transients pass the 8 ms attack), keep the sub mono, cut the 290 Hz mud
      { const md = (L + R) * 0.5, sd = (L - R) * 0.5;
        lo.m1 += (1 - aLow) * (md - lo.m1); lo.m2 += (1 - aLow) * (lo.m1 - lo.m2); lo.s1 += (1 - aLow) * (sd - lo.s1); lo.s2 += (1 - aLow) * (lo.s1 - lo.s2);
        const al = Math.abs(lo.m2); lo.env += (al - lo.env) * (al > lo.env ? lAtk : lRelC);
        const g = lo.env > lowThr ? Math.pow(lowThr / lo.env, 1 - 1 / lowRatio) : 1; lo.gr = g;
        L += lo.m2 * (g - 1) - lo.s2; R += lo.m2 * (g - 1) + lo.s2;
        this.mud[0].run(L); L += mudA * this.mud[0].k * this.mud[0].bp; this.mud[1].run(R); R += mudA * this.mud[1].k * this.mud[1].bp; }
      // DJ filter
      this.djHL.run(this.djL.run(L)); L = this.djHL.hp; this.djHR.run(this.djR.run(R)); R = this.djHR.hp;
      // distortion → saturation (asymmetric tape) → crush
      let fL = 0, fR = 0;
      if (fine > 0) { // FINE: half of the sub walks around the distortion (the kick no longer grinds the pads); the CLEAN colour has no curve at all
        const q = this.sub; q[0] += (L - q[0]) * subA; q[1] += (q[0] - q[1]) * subA; q[2] += (R - q[2]) * subA; q[3] += (q[2] - q[3]) * subA; const bl = q[1] * subK, br = q[3] * subK;
        const w = 1 - cleanC, sg = subG2 * w + cleanG * cleanC; fL = this.osM[0].tape(L - bl, dg, dnorm, sS, cleanG, w) + bl * sg; fR = this.osM[1].tape(R - br, dg, dnorm, sS, cleanG, w) + br * sg;
      }
      if (fine < 1) {
        L = tanh(L * dg) * dnorm; R = tanh(R * dg) * dnorm;
        if (sat > 0.01) { const s = sat * 1.5; L = tanh(L * (1 + s) + s * 0.12 * L * L) / (1 + s * 0.35); R = tanh(R * (1 + s) + s * 0.12 * R * R) / (1 + s * 0.35); }
        if (fine > 0) { L += (fL - L) * fine; R += (fR - R) * fine; }
      } else { L = fL; R = fR; }
      if (crush > 0.03) { if (++this.crushCnt >= srRed) { this.crushCnt = 0; this.crushHold[0] = Math.round(L * bits) / bits; this.crushHold[1] = Math.round(R * bits) / bits; } L = L * (1 - crush) + this.crushHold[0] * crush; R = R * (1 - crush) + this.crushHold[1] * crush; }
      // DC block
      const yl = L - this.dcL[0] + 0.995 * this.dcL[1]; this.dcL[0] = L; this.dcL[1] = yl; L = yl;
      const yr = R - this.dcR[0] + 0.995 * this.dcR[1]; this.dcR[0] = R; this.dcR[1] = yr; R = yr;
      // glue compressor (stereo linked)
      this.detHp = 0.995 * (this.detHp + (L + R) * 0.5 - this.detX); this.detX = (L + R) * 0.5;
      const det = Math.abs(this.detHp) * 1.4; this.compEnv += (det - this.compEnv) * (det > this.compEnv ? cAtk : cRel);
      let gr = 1; if (this.compEnv > thr) gr = Math.pow(this.compEnv / thr, 1 / ratio - 1);
      L *= gr * makeup; R *= gr * makeup;
      // width (M/S)
      const M = (L + R) * 0.5, S = (L - R) * 0.5 * width; L = M + S; R = M - S;
      if (hd > 0) { L = H.tone(L, 0, hd) * hdG; R = H.tone(R, 1, hd) * hdG; }
      // stutter / beat repeat
      if (st.on || st.fade > 0) {
        if (st.cap) { st.buf[st.w * 2] = L; st.buf[st.w * 2 + 1] = R; if (++st.w >= st.len) st.cap = false; }
        else { const sl = st.buf[st.r * 2], sr = st.buf[st.r * 2 + 1]; if (++st.r >= st.len) st.r = 0; const x = st.on ? 1 : st.fade; L = L * (1 - x) + sl * x; R = R * (1 - x) + sr * x; }
        st.fade = st.on ? 1 : Math.max(0, st.fade - 1 / 256);
      }
      // rhythmic gate (16ths, tempo-synced)
      if (this.fx.gate > 0.001) { const per = SR * 60 / this.bpm / 4; this.fx.gph += 1 / per; if (this.fx.gph >= 1) this.fx.gph -= 1; const g = this.fx.gph < 0.5 ? 1 : 1 - this.fx.gate; L *= g; R *= g; }
      // tape stop: the machine's own sound slows down to a halt
      const tp = this.fx.tape;
      if (tp) { const sp = Math.max(0, 1 - tp.t / tp.dur); tp.pos += sp; L = capRead(CAP.L, tp.pos) * Math.min(1, sp * 3); R = capRead(CAP.R, tp.pos) * Math.min(1, sp * 3); if (++tp.t >= tp.dur) this.fx.tape = null; }
      L *= master; R *= master;
      if (masked) { const q = this.mask.run(L, R); L = q[0]; R = q[1]; } // SOUND MASK
      // complete silence (planned by the composition director): a 3 ms fade, true digital silence, a 3 ms fade back
      if (this.fx.silent > 0 || this.fx.sg < 1) { const target = this.fx.silent > 0 ? 0 : 1; this.fx.sg += (target - this.fx.sg) * 0.0076; if (target === 0 && this.fx.sg < 1e-4) this.fx.sg = 0; if (target === 1 && this.fx.sg > 0.9999) this.fx.sg = 1; if (this.fx.silent > 0) { this.fx.silent--; if (this.fx.silent > 1 && this.fx.sg < 0.02) { this.delay.clear(); this.rev.clear(); } } L *= this.fx.sg; R *= this.fx.sg; }
      // lookahead peak limiter
      const a = Math.max(Math.abs(L), Math.abs(R)); this.limEnv = a > this.limEnv ? a : this.limEnv * lRel + a * (1 - lRel);
      const lg = this.limEnv > ceil ? ceil / this.limEnv : 1;
      const w = this.laW; const dl = this.laL[w], dr = this.laR[w]; this.laL[w] = L; this.laR[w] = R; this.laW = (w + 1) % this.la;
      let oL = dl * lg, oR = dr * lg;
      oL = oL > 0.97 ? 0.97 + tanh((oL - 0.97) * 10) * 0.02 : oL < -0.97 ? -0.97 + tanh((oL + 0.97) * 10) * 0.02 : oL;
      oR = oR > 0.97 ? 0.97 + tanh((oR - 0.97) * 10) * 0.02 : oR < -0.97 ? -0.97 + tanh((oR + 0.97) * 10) * 0.02 : oR;
      if (!Number.isFinite(oL) || !Number.isFinite(oR)) { this.nanResets++; if (this.nanResets < 4) this.port.postMessage({ type: 'nan', frame: currentFrame }); this.panic(); for (const pool of this.pools) for (const v of pool) { if (v.f && v.f.reset) v.f.reset(); } oL = 0; oR = 0; this.limEnv = 0; this.laL.fill(0); this.laR.fill(0); }
      OL[i] = oL; if (OR !== OL) OR[i] = oR;
      acc += oL * oL + oR * oR; const ap = Math.abs(oL) > Math.abs(oR) ? Math.abs(oL) : Math.abs(oR); if (ap > peak) peak = ap;
      if (this.rec) { const j = this.recW * 2; this.recBuf[j] = clamp(oL, -1, 1) * 32767; this.recBuf[j + 1] = clamp(oR, -1, 1) * 32767; if (++this.recW >= this.recChunk) this.flushRec(false); }
    }
    this.meterAcc += acc; this.meterN += N * 2; this.meterPeak = Math.max(this.meterPeak, peak);
    this.blocks++;
    if ((this.blocks & 7) === 0) this.post({ type: 'tick', frame: end, wall: Date.now() });
    if ((this.blocks & 15) === 0) {
      this.port.postMessage({ type: 'meter', frame: end, rms: Math.sqrt(this.meterAcc / Math.max(1, this.meterN)), peak: this.meterPeak, gr: this.limEnv > ceil ? ceil / this.limEnv : 1, comp: this.compEnv > thr ? Math.pow(this.compEnv / thr, 1 / ratio - 1) : 1, ch: Array.from(this.chLevel), voices: vc, late: this.late, played: this.played, dropped: this.dropped, maxLateMs: +(this.maxLate / SR * 1000).toFixed(1), lateLog: this.lateLog.slice(-12), pending: this.events.length, nan: this.nanResets, lowGr: +this.lo.gr.toFixed(3) });
      this.meterAcc = 0; this.meterN = 0; this.meterPeak = 0;
    }
    return this.alive;
  }
}

registerProcessor('boucle', PlasticProcessor);
