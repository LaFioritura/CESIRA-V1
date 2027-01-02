// Who asks for a sound, and who builds it. What you are about to hear comes first; the others are prepared while nothing plays.
const N = typeof navigator === 'undefined' ? 1 : Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
export class Banks {
  constructor() { this.team = []; this.queue = []; this.later = []; this.calm = () => false; }
  get(id) { return new Promise((ok, no) => { this.queue.push({ id, ok, no }); this.next(); }); } // -> a bank that belongs to who asked: nobody else holds it
  prepare(ids) { this.later = ids; this.next(); }
  next() {
    while (true) { let w = this.team.find((x) => !x.job); if (!w && this.team.length < N && this.queue.length) w = this.hire(); if (!w) return; if (this.queue.length) { w.job = this.queue.shift(); w.postMessage({ id: w.job.id }); } else { if (!this.later.length || !this.calm() || this.team.some((x) => x.job)) return; w.job = { ok() {}, no() {} }; w.postMessage({ id: this.later.shift(), only: true }); return; } }
  }
  hire() { const w = new Worker(new URL('./audio/forge.worker.js', import.meta.url), { type: 'module' }); w.job = null; const end = (f) => { const j = w.job; w.job = null; if (j) f(j); this.next(); }; w.onmessage = ({ data: d }) => end((j) => (d.error ? j.no(new Error(d.error)) : j.ok(d.bank))); w.onerror = () => { this.team = this.team.filter((x) => x !== w); w.terminate(); const j = w.job; w.job = null; if (j) j.no(new Error('the sound could not be built')); }; this.team.push(w); return w; }
}
