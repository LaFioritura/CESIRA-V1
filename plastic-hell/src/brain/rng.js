// Seeded randomness. Every musical decision draws from a named stream so that
// a seed + the same sequence of interventions reproduces the same performance.
export class Rng {
  constructor(seed = 1) { this.s = (seed >>> 0) || 0x9e3779b9; }
  next() { // mulberry32
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  // weights: object {key: weight} or array of [key, weight]
  weighted(weights) {
    const entries = Array.isArray(weights) ? weights : Object.entries(weights);
    let total = 0;
    for (const [, w] of entries) total += Math.max(0, w);
    if (total <= 0) return entries[0][0];
    let r = this.next() * total;
    for (const [k, w] of entries) { r -= Math.max(0, w); if (r <= 0) return k; }
    return entries[entries.length - 1][0];
  }
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  fork(salt) { return new Rng((this.s ^ Math.imul(salt + 1, 0x85ebca6b)) >>> 0); }
  get state() { return this.s; }
  set state(v) { this.s = v >>> 0; }
}

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
