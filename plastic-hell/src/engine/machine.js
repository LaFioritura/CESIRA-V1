// Main-thread facade: connects UI ↔ brain worker ↔ audio worklet. Holds the DAW capture and recorders.
import workletUrl from '../audio/plastic-worklet.js?url';
import brainWorkerUrl from './brain.worker.js?worker&url';
import { wavFromInt16Chunks, wavFromAudioBuffer } from '../audio/wav.js';
import { AGENT_IDS } from '../brain/agents.js';
import { maskParams } from '../brain/masks.js';
import { stepFrames, planToEvents } from '../brain/performance.js';
import { StreamRecorder } from './recorder.js';
import { composerMethods, loadScore } from '../compose/machine-compose.js';
// Offline: in the built app the worker and the worklet are read through fetch(), which the offline
// service worker answers from the copy stored on the device, and started from that copy. Some browsers do
// not send worker/worklet script requests through the service worker, so this keeps the app playing with
// no network. Any failure falls back to the normal URL; development (vite dev) always uses the normal URL.
const blobUrls = {};
async function localCopy(url) {
  if (!import.meta.env.PROD) return null;
  if (blobUrls[url]) return blobUrls[url];
  try { const r = await fetch(url); if (!r.ok) return null; return (blobUrls[url] = URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' }))); } catch { return null; }
}
async function addWorklet(ctx) {
  const local = await localCopy(workletUrl);
  if (local) { try { await ctx.audioWorklet.addModule(local); return; } catch { /* fall back to the URL */ } }
  await ctx.audioWorklet.addModule(workletUrl);
}
async function makeBrainWorker() {
  const local = await localCopy(brainWorkerUrl); // the built worker is one self-contained script
  if (local) { try { return new Worker(local); } catch { /* fall back to the URL */ } }
  return new Worker(brainWorkerUrl, { type: 'module' });
}
// a reproducible session: ?seed=1234 in the URL starts the organism from that seed (validation renders)
function urlSeed() { try { const v = new URLSearchParams(location.search).get('seed'); return v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) >>> 0 : null; } catch { return null; } }

const LS_AUDIO = 'plastic-hell.audio.v1'; // SAFE: a bigger reserve of sound ready to play · FAST: the shortest delay
const SAFE_RESERVE = 0.06; // seconds
const LS_KEY = 'plastic-hell.session.v1';
const LS_ID = 'plastic-hell.identity.v1';
const LS_MY = 'plastic-hell.mysounds.v1'; // the sounds you designed: they outlive sessions, seeds and organisms
const MAX_CAPTURE_BARS = 2400;

function safeLS(fn, fallback = null) { try { return fn(); } catch { return fallback; } }

export class Machine {
  constructor() {
    this.listeners = new Set();
    this.s = { ready: false, playing: false, state: null, meter: null, audio: 'off', recording: false, recSeconds: 0, daw: emptyDaw(), source: 'brain', toast: null, busy: null, score: loadScore(), composing: null, audioMode: safeLS(() => localStorage.getItem(LS_AUDIO)) === 'fast' ? 'fast' : 'safe' };
    this.bars = []; // recent bar timing for playheads
    this.recChunks = []; this.recFrames = 0;
    this.pending = new Map(); this.reqId = 1;
    this.gesture = null;
  }
  subscribe(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { this.version = (this.version || 0) + 1; for (const fn of this.listeners) fn(); }
  get() { return this.s; }
  set(patch) { this.s = { ...this.s, ...patch }; this.emit(); }
  toast(msg) { this.set({ toast: { msg, t: Date.now() } }); }

  async boot({ restore = true } = {}) {
    if (this.ctx) return;
    let ctx; this.safe = this.s.audioMode === 'safe';
    try { ctx = new AudioContext({ latencyHint: this.safe ? SAFE_RESERVE : 'interactive' }); } catch { this.safe = false; ctx = new AudioContext({ latencyHint: 'interactive' }); }
    this.ctx = ctx; this.sr = ctx.sampleRate;
    await addWorklet(ctx);
    this.node = new AudioWorkletNode(ctx, 'plastic-hell', { numberOfInputs: 0, outputChannelCount: [2] });
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 2048; this.analyser.smoothingTimeConstant = 0.7;
    this.node.connect(this.analyser); this.analyser.connect(ctx.destination);
    this.node.port.onmessage = (e) => this.onAudio(e.data);
    this.worker = await makeBrainWorker();
    this.worker.onmessage = (e) => this.onWorker(e.data);
    this.worker.onerror = (e) => { console.error(e); this.toast('Brain worker error: ' + (e.message || '')); };
    const ch = new MessageChannel();
    this.node.port.postMessage({ type: 'connect', port: ch.port2 }, [ch.port2]);
    const saved = restore ? safeLS(() => JSON.parse(localStorage.getItem(LS_KEY))) : null;
    const identity = safeLS(() => JSON.parse(localStorage.getItem(LS_ID)));
    if (saved && saved.brain) { this.s.daw = saved.daw ? { ...emptyDaw(), ...saved.daw } : emptyDaw(); }
    this.worker.postMessage({ type: 'init', port: ch.port1, sampleRate: this.sr, reserve: this.safe ? Math.min(0.15, Math.max(0.03, (ctx.baseLatency || 0) * 1.5)) : 0, restore: saved && saved.brain ? saved.brain : null, seed: urlSeed() ?? Math.floor(Math.random() * 1e9), mix: { destroyer: 1 }, identity: saved ? null : identity, mySounds: safeLS(() => JSON.parse(localStorage.getItem(LS_MY))) }, [ch.port1]);
    ctx.onstatechange = () => this.set({ audio: ctx.state });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && this.s.playing && ctx.state !== 'running') ctx.resume().catch(() => {}); if (document.visibilityState === 'visible' && this.wantAwake) this.keepAwake(); if (document.visibilityState === 'hidden') this.autosave(); });
    document.addEventListener('pointerdown', () => { if (this.wantAwake && !this.wakeLock) this.keepAwake(); }, { passive: true }); /* some browsers grant the lock only during a tap */
    window.addEventListener('beforeunload', () => { this.keepScore(); this.autosave(); });
    this.autosaveTimer = setInterval(() => this.autosave(), 30000);
    this.set({ audio: ctx.state, restored: !!(saved && saved.brain) });
  }

  onAudio(m) {
    if (m.type === 'lateDbg') { (this.lateLog = this.lateLog || []).push(m); if (this.lateLog.length > 20) this.lateLog.shift(); } if (m.type === 'meter') this.s.meter = m; // read by animation loop, no React re-render
    else if (m.type === 'rec') { if (this.recorder) this.recorder.write(m.data); this.recFrames += m.data.length / 2; this.s.recSeconds = this.recFrames / this.sr; }
    else if (m.type === 'recStopped') this.finishRecording();
  }

  onWorker(m) {
    switch (m.type) {
      case 'ready': this.set({ ready: true, state: m.state }); break;
      case 'state': this.s = { ...this.s, state: m.state }; this.emit(); break;
      case 'acted': if (m.state) this.s = { ...this.s, state: m.state }; if (m.snapshot) this.toast(`SNAPSHOT ${m.snapshot.id} saved — still playing`); this.emit(); this.resolve(m.id, m); break;
      case 'bar': this.onBar(m); break;
      case 'barUpdate': { const b = this.bars.find((x) => x.bar === m.bar && x.source === this.s.source); if (b) b.notes = m.notes; if (this.s.daw.armed && this.s.source === 'brain') this.captureUpdate(m); break; }
      case 'error': console.error('brain error', m.message, m.stack); (this.errors = this.errors || []).push(m); this.toast('Brain hiccup: ' + m.message); this.resolve(m.id, m); break;
      case 'mySounds': try { localStorage.setItem(LS_MY, JSON.stringify({ list: m.list, mode: m.mode })); } catch (e) { console.warn('sounds not stored', e); this.toast('This device has no room to keep your sound: use SAVE PROJECT'); } break;
      case 'transport': this.set({ playing: m.playing }); break;
      case 'source': this.set({ source: m.source }); break;
      case 'arrangementEnd': this.set({ playing: false }); break;
      default: this.resolve(m.id, m);
    }
  }
  resolve(id, m) { const p = this.pending.get(id); if (p) { this.pending.delete(id); p(m); } }
  request(msg, timeout = 8000) { const id = this.reqId++; return new Promise((res) => { this.pending.set(id, res); this.worker.postMessage({ ...msg, id }); setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); res(null); } }, timeout); }); }

  onBar(m) {
    this.bars.push(m); while (this.bars.length > 6) this.bars.shift();
    if (m.source === 'brain' && this.s.daw.armed) this.capture(m);
    if (this.gesture && this.gesture.rec) { if (this.gesture.startBar === null) this.gesture.startBar = m.bar; }
  }

  // ---- clocks for the UI (derived from the audio clock, never from UI timers)
  nowFrame() { if (!this.ctx) return 0; const lat = (this.ctx.outputLatency || 0) + (this.ctx.baseLatency || 0); return (this.clock() - lat) * this.sr; }
  // with a big reserve the audio clock moves in jumps of 60 ms: between two jumps it is continued with the computer's clock
  clock() {
    const c = this.ctx.currentTime; if (!this.safe || this.ctx.state !== 'running') { this.clk = null; return c; }
    const w = performance.now() / 1000, d = c - w; const k = this.clk;
    if (!k || d > k.off || d < k.off - 0.5) this.clk = { off: d, w }; else { k.off = Math.max(d, k.off - (w - k.w) * 0.002); k.w = w; }
    return w + this.clk.off;
  }
  setAudioMode(v) { try { localStorage.setItem(LS_AUDIO, v); } catch { /* only for this visit */ } this.set({ audioMode: v }); if (this.ctx && this.safe !== (v === 'safe')) this.toast(`${v === 'safe' ? 'SAFE' : 'FAST'} starts the next time you open or reload the page`); }
  position() {
    const f = this.nowFrame();
    for (let i = this.bars.length - 1; i >= 0; i--) { const b = this.bars[i]; if (f >= b.start) { const step = (f - b.start) / (b.frames / 16); return { bar: b.bar, step: Math.min(15.999, step), b }; } }
    return null;
  }

  // ---- transport
  async play() { await this.boot(); if (this.ctx.state !== 'running') await this.ctx.resume(); this.wantAwake = true; this.keepAwake(); this.worker.postMessage({ type: 'play' }); }
  stop() { if (this.worker) this.worker.postMessage({ type: 'stop' }); this.wantAwake = false; if (this.wakeLock) { this.wakeLock.release().catch(() => {}); this.wakeLock = null; } }
  /* Screen Wake Lock: keep the phone from locking while the music plays. The browser drops the lock when the page is hidden, so it is taken again on return. */
  async keepAwake() {
    if (!('wakeLock' in navigator)) { if (!this.wakeWarned) { this.wakeWarned = true; this.toast('This browser cannot keep the screen on: disable auto-lock in the phone settings'); } return; }
    if (this.wakeLock && !this.wakeLock.released) return;
    try { this.wakeLock = await navigator.wakeLock.request('screen'); this.wakeLock.addEventListener('release', () => { if (this.wakeLock && this.wakeLock.released) this.wakeLock = null; }); } catch (e) { console.warn('wake lock', e); }
  }
  act(action) { if (!this.worker) return Promise.resolve(null); return this.request({ type: 'act', action }); }
  sound(key, value) { this.worker && this.worker.postMessage({ type: 'param', kind: 'sound', key, value, fullKey: `m.${key}` }); this.recordGesture(`m.${key}`, value); }
  timbre(agent, key, value) { this.worker && this.worker.postMessage({ type: 'param', kind: 'timbre', agent, key, value, fullKey: `${agent}.${key}` }); this.recordGesture(`${agent}.${key}`, value); }
  stutter(on, steps = 1) { this.node && this.node.port.postMessage({ type: 'stutter', on, steps }); }
  ramp(key, to, seconds) { if (this.node) this.node.port.postMessage({ type: 'ramp', key, to, dur: Math.round((this.sr || 48000) * seconds) }); }
  fx(key, value, dur = 0) { if (this.node) this.node.port.postMessage({ type: 'param', key, value, dur }); }
  hit(c, n, v = 0.95, steps = 1) { if (!this.node) return; const st = this.s.state; const bpm = st ? st.bpm : 120; this.node.port.postMessage({ type: 'now', list: [{ c, n, v, d: Math.round(this.sr * 60 / bpm / 4 * steps), a: 0, sl: 0 }] }); }
  // hear a sound on its own: a short phrase in the current key, straight to the engine (works with the music stopped too)
  tryOut(agent) {
    if (!this.node) return; const c = AGENT_IDS.indexOf(agent); const st = this.s.state; const root = st ? st.keyRoot || 0 : 0; const q = this.sr * 60 / (st ? st.bpm : 125);
    const low = 36 + root - (root > 7 ? 12 : 0), mid = low + 24;
    const P = { kick: [[36, 0, 0.5], [36, 1, 0.5]], snare: [[38, 0, 0.5], [38, 1, 0.5]], hat: [[42, 0, 0.25], [42, 0.5, 0.25], [46, 1, 0.5]], bass: [[low, 0, 0.7], [low, 1, 0.4], [low + 7, 1.5, 0.9]], acid: [[low + 12, 0, 0.3], [low + 24, 0.5, 0.3], [low + 12, 1, 0.5]], stab: [[mid, 0, 0.5], [mid + 7, 0, 0.5], [mid, 1, 0.5]], atmos: [[mid, 0, 3], [mid + 7, 0, 3]], noise: [[60, 0, 1]], fx: [[72, 0, 2]], lead: [[mid, 0, 1], [mid + 7, 1, 2]] }[agent] || [[mid, 0, 0.5], [mid + 7, 0.5, 0.5], [mid, 1, 1]];
    const go = () => { const f = Math.round(this.ctx.currentTime * this.sr) + 2400; this.node.port.postMessage({ type: 'events', list: P.map(([n, at, len]) => ({ f: f + Math.round(at * q), c, n, v: 0.9, d: Math.round(len * q), a: 0, sl: 0 })) }); };
    if (this.ctx.state === 'running') go(); else this.ctx.resume().then(go).catch(() => {});
  }
  noiseHit(kind = 60) { this.node && this.node.port.postMessage({ type: 'now', list: [{ c: 7, n: kind, v: 0.95, d: Math.round(this.sr * 0.4), a: 0, sl: 0 }] }); }
  fxHit(kind = 72) { this.node && this.node.port.postMessage({ type: 'now', list: [{ c: 9, n: kind, v: 1, d: Math.round(this.sr * 1.5), a: 0, sl: 0 }] }); }

  // ---- gesture recording: knob moves over N bars become looping automation
  startGesture(bars = 2) { this.gesture = { rec: true, bars, startBar: null, points: {}, t0: null }; this.toast(`Gesture recording: move knobs for ${bars} bars`); }
  recordGesture(key, value) {
    const g = this.gesture; if (!g || !g.rec) return; const pos = this.position(); if (!pos) return;
    if (g.startBar === null) g.startBar = pos.bar;
    const s = (pos.bar - g.startBar) * 16 + pos.step; if (s >= g.bars * 16) return this.endGesture();
    (g.points[key] = g.points[key] || []).push({ s: +s.toFixed(2), v: value });
    if (this.s.daw.armed) this.captureAuto(key, value, pos);
  }
  endGesture() {
    const g = this.gesture; if (!g) return; g.rec = false; this.gesture = null;
    const keys = Object.keys(g.points);
    for (const k of keys) this.act({ type: 'gesture', key: k, points: thinPoints(g.points[k]), bars: g.bars });
    this.toast(keys.length ? `Gesture loop armed on ${keys.join(', ')}` : 'No gesture captured');
  }

  // ---- recording
  // live recording streams to disk (OPFS / IndexedDB) — memory stays bounded for hour-long sessions
  async startRecording() {
    if (!this.node || this.s.recording) return;
    this.recorder = new StreamRecorder(this.sr); this.recFrames = 0;
    const mode = await this.recorder.start();
    this.node.port.postMessage({ type: 'record', on: true }); this.set({ recording: true, recSeconds: 0, recMode: mode });
  }
  async finishRecording() {
    const r = this.recorder; if (!r) return; const res = await r.stop(); this.recorder = null;
    this.lastRecording = res ? { ...res, peaks: r.peaks, sr: this.sr } : null;
    this.set({ recording: false, lastRecording: res ? { name: res.name, seconds: res.seconds, mode: res.mode, errors: res.errors.length } : null });
    if (res) { download(res.blob, res.name); this.toast(`Live recording saved: ${res.seconds.toFixed(1)} s WAV (${res.mode}${res.errors.length ? `, ${res.errors.length} warnings` : ''})`); }
  }
  exportTrim(startSec, endSec) { const r = this.lastRecording; if (!r) return; download(StreamRecorder.trim(r.blob, r.sr, startSec, endSec), r.name.replace('.wav', `-trim-${startSec.toFixed(1)}-${endSec.toFixed(1)}.wav`)); }
  stopRecording() { if (this.node) this.node.port.postMessage({ type: 'record', on: false }); }

  // ---- DAW capture (records actual note material bar by bar)
  capture(m) {
    const d = this.s.daw; if (d.bars.length >= MAX_CAPTURE_BARS) { this.set({ daw: { ...d, armed: false } }); this.toast('DAW capture full — disarmed'); return; }
    const idx = d.bars.length;
    d.bars.push({ bpm: m.bpm, swing: m.swing, notes: m.notes.map(compactNote), section: m.section, chord: m.chord, auto: (m.auto || []).filter((a) => !a.gesture) });
    // extend or start a clip per agent
    for (let t = 0; t < AGENT_IDS.length; t++) {
      const has = m.notes.some((n) => n.ag === t);
      const tr = d.tracks[t]; const last = tr.clips[tr.clips.length - 1];
      if (has) { if (last && last.src + last.len === idx && last.start + last.len === d.length) last.len++; else tr.clips.push({ id: d.nextClip++, start: d.length, src: idx, len: 1 }); }
    }
    d.sections.push({ at: d.length, type: m.section.type, first: m.section.barInSection === 0 });
    d.length++;
    if (d.length % 4 === 0) this.set({ daw: { ...d } });
  }
  captureUpdate(m) { const d = this.s.daw; const i = d.bars.length - 1; if (i >= 0) d.bars[i].notes = m.notes.map(compactNote); }
  captureAuto(key, value, pos) { const d = this.s.daw; (d.automation[key] = d.automation[key] || []).push({ at: d.length - 1 + pos.step / 16, v: value }); }

  arm(on) { this.set({ daw: { ...this.s.daw, armed: on } }); this.toast(on ? 'DAW capture armed — the brain performance is being written to tracks' : `DAW capture stopped (${this.s.daw.length} bars) — press ▶ PLAY DAW (or SPACE in the DAW tab) to hear it`); }
  dawUpdate(fn) { const d = structuredClone(this.s.daw); fn(d); this.set({ daw: d }); }
  clearDaw() { this.set({ daw: emptyDaw() }); }

  // timeline → playable bars (respecting clip edits, mute/solo, automation)
  buildArrangement(daw = this.s.daw, opts = {}) {
    const solo = daw.tracks.some((t) => t.solo);
    const len = Math.max(0, ...daw.tracks.flatMap((t) => t.clips.map((c) => c.start + c.len)));
    const bars = []; const [r0, r1] = opts.range || [0, len];
    const autoSorted = Object.fromEntries(Object.entries(daw.automation).map(([k, p]) => [k, p.slice().sort((a, b) => a.at - b.at)]));
    for (let t = r0; t < Math.min(len, r1); t++) {
      let tmpl = null; const notes = [];
      daw.tracks.forEach((tr, ti) => {
        if (opts.only !== undefined && opts.only !== ti) return;
        if (opts.only === undefined && (tr.mute || (solo && !tr.solo))) return;
        for (const c of tr.clips) if (t >= c.start && t < c.start + c.len) { const src = daw.bars[c.src + (t - c.start)]; if (!src) continue; tmpl = tmpl || src; for (const n of src.notes) if (n[0] === ti) notes.push(expandNote(n, tr.gain)); }
      });
      const base = tmpl || daw.bars[Math.min(t, daw.bars.length - 1)] || { bpm: 120, swing: 0, auto: [] };
      const auto = [...(base.auto || [])];
      for (const [key, pts] of Object.entries(autoSorted)) pts.forEach((p, i) => {
        if (p.at < t || p.at >= t + 1) return;
        auto.push({ s: (p.at - t) * 16, key, to: p.v, dur: 0 });
        const nx = pts[i + 1]; if (nx && (daw.autoInterp || {})[key] === 'linear') auto.push({ s: (p.at - t) * 16 + 0.01, key, to: nx.v, dur: (nx.at - p.at) * 16 });
      });
      bars.push({ bpm: base.bpm, swing: base.swing, notes, auto, section: { type: (daw.sections.find((s) => s.at === t) || {}).type || 'ARR', barInSection: t, len }, chord: base.chord });
    }
    return { bars };
  }
  playArrangement(from = 0) {
    const arr = this.buildArrangement(); if (!arr.bars.length) { this.toast('Arrangement is empty — arm capture first'); return; }
    this.set({ composing: null }); this.worker.postMessage({ type: 'source', source: 'arrangement', arrangement: arr, from, loop: true }); this.play();
  }
  backToBrain() { this.set({ composing: null, noteRec: false }); this.worker.postMessage({ type: 'source', source: 'brain' }); }
  playClip(clip) { const arr = this.buildArrangement(this.s.daw, { range: [clip.start, clip.start + clip.len] }); if (!arr.bars.length) return; this.set({ composing: null }); this.worker.postMessage({ type: 'source', source: 'arrangement', arrangement: arr, from: 0, loop: true }); this.play(); this.toast(`Looping ${clip.len} bars`); }
  // clips that share source bars are made independent before their notes are edited
  makeUnique(d, ti, clipId) {
    const c = d.tracks[ti].clips.find((x) => x.id === clipId); if (!c) return null;
    const shared = d.tracks.some((t, i) => t.clips.some((x) => x !== c && x.src < c.src + c.len && c.src < x.src + x.len && (i === ti)));
    if (!shared && !c.copied) return c;
    const base = d.bars.length; for (let k = 0; k < c.len; k++) d.bars.push(structuredClone(d.bars[c.src + k]));
    c.src = base; c.copied = false; return c;
  }
  savePattern(agentId, name) {
    const a = this.s.state && this.s.state.agents.find((x) => x.id === agentId); if (!a || !a.pattern) return this.toast('That agent has no pattern yet');
    this.dawUpdate((d) => { d.patterns = d.patterns || []; d.nextPattern = d.nextPattern || 1; d.patterns.push({ id: d.nextPattern++, agent: agentId, name: name || `${a.name} ${a.lib ? `“${a.lib}”` : a.motifId || ''}`.trim(), pattern: structuredClone(a.pattern), at: Date.now(), locked: false }); });
    this.toast(`Pattern saved to the bank`);
  }

  // ---- offline rendering (arrangement, stems, or the brain's own future)
  async renderEvents({ events, autos, frames, params, bpm }, name) {
    this.set({ busy: `rendering ${name}…` });
    try {
      const sr = this.sr || 48000;
      const octx = new OfflineAudioContext(2, Math.max(sr, frames + sr * 3), sr);
      await addWorklet(octx);
      const node = new AudioWorkletNode(octx, 'plastic-hell', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { events, autos, params, bpm } });
      node.connect(octx.destination);
      const buf = await octx.startRendering();
      download(wavFromAudioBuffer(buf), `${name}.wav`);
      this.toast(`${name}.wav rendered (${(buf.length / sr).toFixed(1)} s)`);
    } finally { this.set({ busy: null }); }
  }
  arrangementEvents(arr) {
    const sr = this.sr || 48000; let f = sr * 0.05; const events = []; const autos = [];
    for (const b of arr.bars) { const r = planToEvents({ ...b, auto: b.auto || [] }, f, sr); events.push(...r.events); autos.push(...r.autos); f += r.barFrames; }
    return { events, autos, frames: Math.ceil(f), bpm: arr.bars[0] ? arr.bars[0].bpm : 120 };
  }
  async renderArrangement() {
    const arr = this.buildArrangement(); if (!arr.bars.length) return this.toast('Nothing captured yet');
    const st = this.s.state; const params = await this.currentParams();
    await this.renderEvents({ ...this.arrangementEvents(arr), params }, `plastic-hell-arrangement-${stamp()}`);
    void st;
  }
  async renderStem(ti) {
    const arr = this.buildArrangement(this.s.daw, { only: ti }); if (!arr.bars.length) return;
    const params = await this.currentParams();
    await this.renderEvents({ ...this.arrangementEvents(arr), params }, `plastic-hell-stem-${AGENT_IDS[ti]}-${stamp()}`);
  }
  async renderForecast(seconds) {
    this.set({ busy: 'the brain imagines its future…' });
    const r = await this.request({ type: 'forecast', seconds, sampleRate: this.sr || 48000 });
    await this.renderEvents({ events: r.events, autos: r.autos, frames: r.frames, params: r.params }, `plastic-hell-future-${seconds}s-${stamp()}`);
  }
  async currentParams() { const st = this.s.state; if (!st) return []; const out = [{ key: 'm.fine', value: st.grit === 'classic' ? 0 : 1 }, { key: 'm.touch', value: st.touch === 'live' ? 1 : 0 }, ...maskParams(st.mask), { key: 'lead.dark', value: st.leadStyle === 'classic' ? 0 : 1 }, { key: 'm.hd', value: st.hd ? 1 : 0 }, { key: 'm.snr', value: st.snr ? 1 : 0 }, { key: 'm.kit', value: st.kit ? 1 : 0 }, ...st.agents.map((a) => ({ key: `${a.id}.syn`, value: a.body || 0 }))]; for (const [k, v] of Object.entries(st.sound)) out.push({ key: `m.${k}`, value: v }); for (const a of st.agents) for (const [k, v] of Object.entries(a.timbre)) out.push({ key: `${a.id}.${k}`, value: v }); for (const a of AGENT_IDS) { const m = st.mixer[a]; out.push({ key: `${a}.vol`, value: m.vol }, { key: `${a}.pan`, value: m.pan }, { key: `${a}.dsend`, value: m.dly ?? 0.5 }, { key: `${a}.rsend`, value: m.rev ?? 0.5 }); } return out; }

  // ---- persistence
  async serialize() { const r = await this.request({ type: 'serialize' }); return r.data; }
  async autosave() {
    if (!this.worker || !this.s.ready) return;
    try {
      const brain = await this.serialize(); const daw = this.s.daw;
      const small = daw.bars.length > 600 ? { ...emptyDaw(), note: 'too large for autosave; use SAVE PROJECT' } : daw;
      localStorage.setItem(LS_KEY, JSON.stringify({ brain, daw: small, t: Date.now() }));
      localStorage.setItem(LS_ID, JSON.stringify((await this.request({ type: 'exportIdentity' })).data));
    } catch (e) { console.warn('autosave failed', e); }
  }
  async saveProject() {
    const brain = await this.serialize();
    download(new Blob([JSON.stringify({ type: 'plastic-hell-project', version: 1, saved: new Date().toISOString(), brain, daw: this.s.daw, score: this.s.score })], { type: 'application/json' }), `plastic-hell-project-${stamp()}.json`);
    this.toast('Project saved');
  }
  async loadProject(file) {
    const o = JSON.parse(await file.text());
    if (o.type === 'plastic-hell-identity') { this.worker.postMessage({ type: 'importIdentity', data: o }); this.toast('Identity loaded'); return; }
    if (!o.brain) throw new Error('not a PLASTIC HELL project');
    this.worker.postMessage({ type: 'restore', data: o.brain });
    this.set({ daw: o.daw ? { ...emptyDaw(), ...o.daw, armed: false } : emptyDaw() });
    if (o.score) this.scoreReplace(o.score);
    this.toast(`Project restored at bar ${o.brain.bar}`);
  }
  async exportIdentity() { const r = await this.request({ type: 'exportIdentity' }); download(new Blob([JSON.stringify(r.data)], { type: 'application/json' }), `plastic-hell-identity-${stamp()}.json`); }
  exportPatterns() {
    const st = this.s.state; if (!st) return;
    download(new Blob([JSON.stringify({ type: 'plastic-hell-patterns', key: st.key, bpm: st.bpm, progression: st.progText, agents: st.agents.map((a) => ({ id: a.id, style: a.style, relation: a.relation, motif: a.motifId, pattern: a.pattern })), motifs: st.motifs }, null, 1)], { type: 'application/json' }), `plastic-hell-patterns-${stamp()}.json`);
  }
  exportMidi() { const arr = this.buildArrangement(); if (!arr.bars.length) return this.toast('Nothing captured yet'); download(midiFromArrangement(arr), `plastic-hell-${stamp()}.mid`); }
  newSeed(want) { if (!this.worker) return; const seed = Number.isFinite(want) ? Math.abs(Math.floor(want)) % 1e9 : Math.floor(Math.random() * 1e9); this.worker.postMessage({ type: 'newSeed', seed, identity: safeLS(() => JSON.parse(localStorage.getItem(LS_ID))) }); this.toast(Number.isFinite(want) ? `Seed ${seed} — the same number is the same piece on every device` : `🎲 New seed ${seed} — a new piece, every knob changed`); }
  newOrganism(mix) { this.worker.postMessage({ type: 'reset', seed: Math.floor(Math.random() * 1e9), mix, identity: safeLS(() => JSON.parse(localStorage.getItem(LS_ID))) }); this.toast('A new organism wakes up (identity kept)'); }
}

Object.assign(Machine.prototype, composerMethods({ emptyDaw, compactNote: (n) => compactNote(n), midiFromArrangement, stamp: () => stamp(), download }));

function emptyDaw() {
  return { armed: false, length: 0, bars: [], tracks: AGENT_IDS.map((id) => ({ id, clips: [], mute: false, solo: false, gain: 1 })), sections: [], automation: {}, autoInterp: {}, patterns: [], nextClip: 1, nextPattern: 1 };
}
const compactNote = (n) => [n.ag, +n.s.toFixed(3), n.n, +n.v.toFixed(2), +(n.l || 1).toFixed(2), n.a ? 1 : 0, n.sl ? 1 : 0, ...(n.k ? [n.x || 0, n.k] : n.x ? [n.x] : [])]; // the last ones: how the bass is played (slap…), how this drum is tuned
const expandNote = (c, gain = 1) => ({ ag: c[0], s: c[1], n: c[2], v: Math.min(1, c[3] * gain), l: c[4], a: c[5], sl: c[6], ...(c[7] ? { x: c[7] } : {}), ...(c[8] ? { k: c[8] } : {}) });
function thinPoints(pts) { const out = []; let last = -1; for (const p of pts) { if (p.s - last >= 0.25) { out.push(p); last = p.s; } } return out; }
export function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

// Standard MIDI file (type 1), one track per agent; drums on channel 10.
function midiFromArrangement(arr) {
  const PPQ = 96; const tick16 = PPQ / 4;
  const tracks = AGENT_IDS.map(() => []);
  const tempo = []; let barTick = 0;
  for (const b of arr.bars) {
    tempo.push([barTick, Math.round(60000000 / b.bpm)]);
    for (const n of b.notes) { const t0 = barTick + Math.round(n.s * tick16); const t1 = t0 + Math.max(1, Math.round((n.l || 1) * tick16 * 0.95)); tracks[n.ag].push([t0, 1, n.n, Math.max(1, Math.round(n.v * 127))], [t1, 0, n.n, 0]); }
    barTick += 16 * tick16;
  }
  const vlq = (v) => { const b = [v & 0x7f]; while ((v >>= 7)) b.unshift((v & 0x7f) | 0x80); return b; };
  const trk = (evs, chan, name) => {
    const data = [0, 0xff, 0x03, name.length, ...[...name].map((c) => c.charCodeAt(0))]; let last = 0;
    evs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const e of evs) { data.push(...vlq(e[0] - last)); last = e[0]; if (e[1] === 2) data.push(0xff, 0x51, 3, (e[2] >> 16) & 255, (e[2] >> 8) & 255, e[2] & 255); else data.push((e[1] ? 0x90 : 0x80) | chan, e[2] & 127, e[3]); }
    data.push(0, 0xff, 0x2f, 0);
    return [0x4d, 0x54, 0x72, 0x6b, (data.length >> 24) & 255, (data.length >> 16) & 255, (data.length >> 8) & 255, data.length & 255, ...data];
  };
  const chunks = [trk(tempo.map(([t, us]) => [t, 2, us]), 0, 'TEMPO')];
  AGENT_IDS.forEach((id, i) => { const drum = i <= 2 || id === 'noise' || id === 'fx'; chunks.push(trk(tracks[i], drum ? 9 : i % 9, id.toUpperCase())); });
  const head = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, chunks.length, 0, PPQ];
  return new Blob([new Uint8Array([...head, ...chunks.flat()])], { type: 'audio/midi' });
}
export { stepFrames };
