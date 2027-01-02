// The studio: what is on the page, what is sounding, and what a press does. The audio clock is the only clock.
import workletUrl from './audio/worklet.js?url';
import { emptyProject, emptyLoop, clean, follow, followAll, newId, loopBars, makeClip, songBars, DRUM_CH, STEP } from './music/model.js';
import { TRACKS, track, soundParams, deskParams, baseSound, bankOf, banksOf } from './music/sounds.js';
import { propose, vary, move, proposeChords, remember, newSound } from './music/agents.js'; import { rngOf } from './music/writers.js';
import { compose as composePiece, arrange } from './music/maison.js';
import { beatEvents, startParams, changeParams, loopParams, songEvents, partsOf, stepFrames } from './render.js';
import { Banks } from './banks.js';
import { wavFromInt16Chunks, wav16, wav24, mp3, midiOf, zipOf } from './files.js';
const LS = 'boucle.v1', LSM = 'boucle.machine.v1'; const load = (k) => { try { return clean(JSON.parse(localStorage.getItem(k))); } catch { return null; } };
const LOOK = 0.2; const FIRST = ['drums', 'bass', 'chords', 'riff', 'pad'];

class Studio {
  constructor() { const p = load(LS) || emptyProject(); const m = load(LSM); let plan = null; try { plan = JSON.parse(localStorage.getItem(`${LSM}.plan`)); } catch { /* none */ } this.s = { p, m, plan, side: 'compose', sel: 'drums', playing: false, what: 'loop', at: 0, hold: true, msg: null, busy: null, rec: null, takes: [], exporting: false, mixing: false, ready: false, solo: null }; this.subs = new Set(); this.past = []; this.future = []; this.trail = {}; this.beats = []; this.meter = {}; this.banks = new Banks(); this.banks.calm = () => !!this.ctx && !this.s.playing && !this.s.busy && document.visibilityState === 'visible'; this.ready = new Map(); this.failed = new Set(); }
  sub = (f) => { this.subs.add(f); return () => this.subs.delete(f); }; get = () => this.s;
  set(x) { this.s = { ...this.s, ...x }; for (const f of this.subs) f(); } say(t) { this.set({ msg: { t, at: Date.now() } }); }
  // ---- two desks: COMPOSE (your page) and MACHINE (its piece). Every action works on the one you are looking at
  get proj() { return this.s.side === 'machine' ? this.s.m : this.s.p; } get loop() { return this.s.side === 'machine' ? (this.s.m ? this.part().loop : emptyLoop()) : this.s.p.loop; }
  part() { const L = partsOf(this.s.m); return L[Math.min(this.s.at, L.length - 1)]; }
  edit(f, { merge = null } = {}) { const key = this.s.side === 'machine' ? 'm' : 'p'; const old = this.s[key]; if (!old) return; const nw = f(old); if (!nw || nw === old) return; const same = merge && this.lastMerge === `${key}${merge}` && Date.now() - this.mergeAt < 900; if (!same) { this.past.push([key, old]); if (this.past.length > 120) this.past.shift(); } this.lastMerge = merge ? `${key}${merge}` : null; this.mergeAt = Date.now(); this.future = []; this.set({ [key]: nw }); this.sync(old, nw); this.save(); }
  step(from, to) { // what comes back is always what you are looking at
    const x = from.pop(); if (!x) return; const [key, v] = x; const old = this.s[key]; to.push([key, old]); this.lastMerge = null; const side = key === 'm' && v ? 'machine' : 'compose'; const turned = side !== this.s.side; if (this.s.playing && (turned || !v)) this.stop(); this.set({ [key]: v, side }); if (v && !turned) this.sync(old || v, v); this.save();
  }
  undo() { this.step(this.past, this.future); } redo() { this.step(this.future, this.past); }
  save() { clearTimeout(this.saver); this.saver = setTimeout(() => this.saveNow(), 400); }
  saveNow() { try { localStorage.setItem(LS, JSON.stringify(this.s.p)); if (this.s.m) { localStorage.setItem(LSM, JSON.stringify(this.s.m)); localStorage.setItem(`${LSM}.plan`, JSON.stringify(this.s.plan)); } } catch { this.say('This device has no room left: use SAVE in the menu'); } }
  withLoop(p, loop) { return this.s.side === 'machine' ? { ...p, parts: p.parts.map((x) => (x.id === this.part().id ? { ...x, loop } : x)) } : { ...p, loop }; }
  setClip(id, clip, o) { this.edit((p) => { const L = this.loop; const clips = { ...L.clips }; if (clip) clips[id] = clip; else delete clips[id]; return this.withLoop(p, { ...L, clips }); }, o); }

  // ---- what you press
  octaveOk(id, d) { const c = this.loop.clips[id]; return !!c && id !== 'drums' && c.notes.length > 0 && c.notes.every((n) => n.n + d * 12 >= 24 && n.n + d * 12 <= 103); }
  octave(id, d) { if (!this.octaveOk(id, d)) return; const c = this.loop.clips[id]; this.setClip(id, { ...c, id: newId(), notes: c.notes.map((n) => ({ ...n, n: n.n + d * 12 })) }); } // the whole loop up or down, while it plays
  select(id) { this.set({ sel: id }); }
  propose(id) {
    const old = this.loop.clips[id]; const p = this.proj; const locked = old && old.snd.locked ? old.snd : null; const { clip, print } = propose(p, this.loop, id, { snd: locked }); const key = `${this.s.side}:${id}`; const T = (this.trail[key] ??= { l: [], i: -1 }); if (old && !T.l.some((c) => c.id === old.id)) T.l.push(old); T.l = [...T.l, clip].slice(-16); T.i = T.l.length - 1;
    this.edit((q) => { const r = remember(q, id, print); return this.withLoop(r, { ...this.loop, clips: { ...this.loop.clips, [id]: clip } }); }); this.set({ sel: id }); this.hear(true);
  }
  hear(start) { if (this.s.playing ? this.s.side === 'compose' && this.s.what === 'song' : start) this.play(this.s.side === 'machine' ? 'part' : 'loop'); } // what you change is what you hear
  trailOf(id) { const T = this.trail[`${this.s.side}:${id}`]; return T ? { at: T.i, n: T.l.length } : { at: 0, n: 0 }; }
  walk(id, d) { const T = this.trail[`${this.s.side}:${id}`]; if (!T || !T.l[T.i + d]) return; const now = this.loop.clips[id]; if (now) T.l[T.i] = now; T.i += d; this.setClip(id, follow(T.l[T.i], id, this.loop.chords, this.proj.key)); }
  vary(id) { const c = this.loop.clips[id]; if (!c) return; this.vk = (this.vk || 0) + 1; const v = vary(this.proj, this.loop, id, this.vk); if (v === c) return this.say('There is not enough here to vary: write two or three notes more'); this.push(id, c, v); this.setClip(id, v); this.hear(true); }
  push(id, old, clip) { const T = (this.trail[`${this.s.side}:${id}`] ??= { l: [], i: -1 }); if (!T.l.some((c) => c.id === old.id)) T.l.push(old); T.l = [...T.l, clip].slice(-16); T.i = T.l.length - 1; }
  move(id) { const c = this.loop.clips[id]; if (!c) return; this.mk = (this.mk || 0) + 1; const m = move(c, id, this.mk); this.push(id, c, m); this.setClip(id, m); this.set({ lane: Object.keys(m.moves)[0] }); this.say(`${m.gesture}: ${m.gestureWhy}`); this.hear(true); }
  newSound(id) { const c = this.loop.clips[id]; if (!c) return; this.sk = (this.sk || 0) + 1; const snd = newSound(id, rngOf(`${Date.now()}:${this.sk}`), null, c.snd.body); this.setClip(id, { ...c, id: newId(), snd }); }
  setBody(id, body) { const c = this.loop.clips[id] || makeClip({ chords: this.loop.chords, key: this.proj.key, snd: baseSound(id) }); this.setClip(id, { ...c, id: newId(), snd: { ...baseSound(id, body), locked: true } }); if (!this.s.playing) setTimeout(() => this.taste(id), 30); }
  setKnob(id, k, v) { const c = this.loop.clips[id]; if (!c) return; const moves = { ...c.moves }; delete moves[k]; this.setClip(id, { ...c, moves, snd: { ...c.snd, locked: true, k: { ...c.snd.k, [k]: v } } }, { merge: `knob:${id}:${k}` }); const T = track(id); this.post({ type: 'param', key: T.param(k), value: T.value(k, v) }); }
  lockSound(id) { const c = this.loop.clips[id]; if (c) this.setClip(id, { ...c, snd: { ...c.snd, locked: !c.snd.locked } }); }
  clear(id) { if (this.loop.clips[id]) this.setClip(id, null); }
  keep(id) { const c = this.loop.clips[id]; if (!c) return; const has = (this.s.p.shelf[id] || []).some((x) => x.id === c.id); if (has) return this.say('This loop is already on the shelf'); const shelf = [...(this.s.p.shelf[id] || []), c].slice(-12); const side = this.s.side; if (side === 'machine') { this.past.push(['p', this.s.p]); this.set({ p: { ...this.s.p, shelf: { ...this.s.p.shelf, [id]: shelf } } }); this.save(); } else this.edit((p) => ({ ...p, shelf: { ...p.shelf, [id]: shelf } })); this.say(side === 'machine' ? `Kept: you will find it in COMPOSE, on the ${track(id).name} shelf` : 'Kept on the shelf'); }
  recall(id, c) { const old = this.loop.clips[id]; const n = follow(c, id, this.loop.chords, this.proj.key); if (old) this.push(id, old, n); this.setClip(id, n); this.hear(); }
  drop(id, c) { this.edit((p) => ({ ...p, shelf: { ...p.shelf, [id]: (p.shelf[id] || []).filter((x) => x.id !== c.id) } })); }
  mute(id) { this.edit((p) => ({ ...p, mix: { ...p.mix, [id]: { ...p.mix[id], mute: !p.mix[id].mute } } })); } solo(id) { this.set({ solo: this.s.solo === id ? null : id }); }
  vol(id, v) { this.edit((p) => ({ ...p, mix: { ...p.mix, [id]: { ...p.mix[id], vol: v } } }), { merge: `vol:${id}` }); this.desk(); } chan(id, k, v) { this.edit((p) => ({ ...p, mix: { ...p.mix, [id]: { ...p.mix[id], [k]: v } } }), { merge: `${k}:${id}` }); this.desk(); }
  flat() { const e = emptyProject(); this.edit((p) => ({ ...p, mix: e.mix, master: { ...p.master, vol: e.master.vol } })); this.desk(); this.set({ solo: null }); } // the desk as it was at the start
  master(k, v) { this.edit((p) => ({ ...p, master: { ...p.master, [k]: v } }), { merge: `m:${k}` }); this.desk(); }
  desk() { const p = this.proj; if (p) this.post({ type: 'params', list: deskParams(p.mix, p.master) }); }
  bpm(v) { this.edit((p) => ({ ...p, bpm: Math.max(70, Math.min(180, Math.round(v))) }), { merge: 'bpm' }); if (this.proj) this.post({ type: 'param', key: 'bpm', value: this.proj.bpm }); } swing(v) { this.edit((p) => ({ ...p, swing: v }), { merge: 'swing' }); }
  // chords and key: the loops follow
  setChords(chords, key = this.proj.key) { this.edit((p) => this.withLoop({ ...p, key }, followAll(this.loop, chords, key))); }
  setKey(key) { this.edit((p) => ({ ...p, key, loop: followAll(p.loop, p.loop.chords, key), ...(this.s.side === 'machine' ? { parts: p.parts.map((x) => ({ ...x, loop: followAll(x.loop, x.loop.chords, key), key })) } : {}) })); }
  proposeChords() { const p = this.proj; const k = (p.tries.roads || 0); const R = proposeChords(p, k, null); this.edit((q) => this.withLoop({ ...q, key: R.key, tries: { ...q.tries, roads: k + 1 } }, followAll(this.loop, R.chords, R.key))); this.say(`${R.name}: ${R.why}`); }
  start() { // an empty page becomes a band: one press, five loops that know each other
    const old = this.s.p; const r = rngOf(`start:${Date.now()}`); let p = { ...old, bpm: r.pick([98, 104, 108, 112, 116, 118, 121, 124, 126, 128]), seed: r.int(1, 1e9), tries: {}, seen: old.seen }; const C = proposeChords(p, 0); p = { ...p, key: C.key, loop: emptyLoop(C.chords) }; const cast = ['drums', 'bass', ...r.shuffle([['riff', 'pad'], ['chords', 'lead'], ['keys', 'pad'], ['chords', 'riff'], ['keys', 'acid']])[0]]; for (const id of cast) { const x = propose(p, p.loop, id); p = remember(p, id, x.print); p = { ...p, loop: { ...p.loop, clips: { ...p.loop.clips, [id]: x.clip } } }; } this.edit(() => p); this.say(`${C.name}: ${C.why}`); if (!this.s.playing) this.play('loop');
  }
  newPage() { this.edit((p) => emptyProject({ bpm: p.bpm, key: p.key, master: p.master })); this.trail = {}; this.stop(); this.set({ sel: 'drums' }); }
  // ---- parts and song
  keepPart() { const p = this.s.p; if (!Object.keys(p.loop.clips).length) return; const n = p.parts.filter((x) => !x.auto).length; const x = { id: newId(), name: `PART ${String.fromCharCode(65 + (n % 26))}`, why: '', bars: Math.max(8, loopBars(p.loop)), loop: p.loop, key: p.key }; this.edit((q) => ({ ...q, parts: [...q.parts, x], song: [...q.song, x.id] })); this.say(`${x.name} is in the song. Change something and keep the next one`); }
  openPart(id, from = 'p') { const src = this.s[from]; const x = src.parts.find((y) => y.id === id); if (!x) return; if (from === 'm') { const M = this.s.m; this.set({ side: 'compose' }); this.edit((p) => ({ ...p, bpm: M.bpm, swing: M.swing, key: x.key, master: M.master, loop: x.loop })); this.say(`${x.name} is on your page`); this.play('loop'); } else { this.edit((p) => ({ ...p, key: x.key, loop: x.loop })); this.set({ open: id }); if (this.s.playing) this.play('loop'); } }
  updatePart(id) { this.edit((p) => ({ ...p, parts: p.parts.map((x) => (x.id === id ? { ...x, loop: p.loop, key: p.key } : x)) })); this.say('The part now holds what you hear'); }
  partBars(id, d) { const L = [2, 4, 8, 12, 16, 24, 32]; this.edit((p) => ({ ...p, parts: p.parts.map((x) => (x.id === id ? { ...x, bars: L[Math.max(0, Math.min(L.length - 1, L.indexOf(x.bars) + d))] || 8 } : x)) })); }
  songOp(i, op) { this.edit((p) => { const s = p.song.slice(); if (op === 'left' && i > 0) [s[i - 1], s[i]] = [s[i], s[i - 1]]; if (op === 'right' && i < s.length - 1) [s[i + 1], s[i]] = [s[i], s[i + 1]]; if (op === 'again') s.splice(i + 1, 0, s[i]); if (op === 'out') s.splice(i, 1); return { ...p, song: s, parts: p.parts.filter((x) => s.includes(x.id)) }; }); }
  arrange() { this.ak = (this.ak ?? -1) + 1; const r = arrange(this.s.p, this.ak); if (!r) return this.say('ARRANGE needs at least two instruments'); this.edit(() => r.project); this.say(`${r.plan.name}: ${r.plan.why}`); this.play('song', 0); }
  // ---- MACHINE
  machine(seed = Math.floor(Math.random() * 1e6)) { const { plan, roads, ...m } = composePiece(seed); void roads; this.set({ side: 'machine' }); this.past.push(['m', this.s.m]); this.trail = Object.fromEntries(Object.entries(this.trail).filter(([k]) => !k.startsWith('machine'))); this.set({ m: { ...emptyProject(), ...m }, plan, at: 0, seed }); this.set({ sel: Object.keys(this.part().loop.clips)[0] || 'drums' }); this.save(); this.play(this.s.hold ? 'part' : 'piece', 0); }
  goPart(i) { const n = this.s.m.song.length; const at = ((i % n) + n) % n; if (this.s.playing) { this.next = { at }; if (this.s.what === 'loop' || this.s.what === 'song') this.play('part', at); else this.set({ want: at }); } else this.set({ at }); }
  setHold(h) { this.set({ hold: h }); if (this.s.playing) this.set({ what: h ? 'part' : 'piece' }); }
  takePiece() { const M = this.s.m; this.past.push(['p', this.s.p]); const shelf = this.s.p.shelf; this.set({ side: 'compose', p: { ...M, shelf } }); this.save(); this.say('The whole piece is on your page: parts, chords and loops. UNDO brings your old page back'); this.play('song', 0); }
  setSide(side) { if (side === this.s.side) return; this.set({ side, solo: null }); if (side === 'machine' && !this.s.m) return; if (this.s.playing) this.play(side === 'machine' ? (this.s.hold ? 'part' : 'piece') : 'loop'); else this.desk(); }

  // ---- the sounds the app builds for itself: an instrument enters as soon as its sound is ready, the others never wait for it
  has(id) { return !id || this.ready.has(id) || this.failed.has(id); } // a sound that cannot be built is played by the engine's own voice
  needs(p = this.proj) { const L = [this.s.playing ? this.sounding() : this.loop, this.loop, ...(p ? [p.loop, ...partsOf(p).map((x) => x.loop)] : [])]; return [...new Set(L.flatMap(banksOf))]; }
  async bring(id) {
    if (!this.node || this.has(id)) return; const mine = (this.coming ??= new Map()); if (mine.has(id)) return mine.get(id);
    const pr = this.banks.get(id).then((bank) => { this.node.port.postMessage({ type: 'bank', bank }, bank.zones.flatMap((z) => [z.l.buffer, z.r.buffer])); this.ready.set(id, 1); const keep = new Set(this.needs()); for (const k of this.ready.keys()) { if (this.ready.size <= 14) break; if (k !== id && !keep.has(k)) { this.ready.delete(k); this.post({ type: 'unbank', id: k }); } } }, (e) => { console.error(e); this.failed.add(id); }).finally(() => mine.delete(id)); mine.set(id, pr); return pr;
  }
  prepare() { clearTimeout(this.idle); this.idle = setTimeout(async () => { try { const e = await navigator.storage.estimate(); if (e.quota - e.usage < 2e9) return; } catch { return; } this.banks.prepare(TRACKS.flatMap((T) => T.bodies.map((b) => b[1]).filter((n) => n > 100))); }, 4000); } // while nothing plays, the sounds you have not asked for yet are put aside on this device
  gather() { if (this.node) for (const id of this.needs()) this.bring(id); }
  fit(loop) { const no = TRACKS.filter((T) => loop.clips[T.id] && !this.has(bankOf(T.id, loop.clips[T.id].snd))); if (!no.length) return loop; const clips = { ...loop.clips }; for (const T of no) { const old = this.heard && this.heard.clips[T.id]; if (old && this.has(bankOf(T.id, old.snd))) clips[T.id] = old; else delete clips[T.id]; } return { ...loop, clips }; }

  // ---- sound
  async boot() {
    if (this.booting) return this.booting; return (this.booting = (async () => { const ctx = new AudioContext({ latencyHint: 0.05 }); this.ctx = ctx; await addWorklet(ctx); this.node = new AudioWorkletNode(ctx, 'boucle', { numberOfInputs: 0, outputChannelCount: [2] }); this.node.connect(ctx.destination); this.node.port.onmessage = (e) => { if (e.data.type === 'meter') { this.meter = e.data; this.meterAt = performance.now(); } if (e.data.type === 'rec') this.tape(e.data.data); if (e.data.type === 'recStopped') this.taken(); if (e.data.type === 'voiceError') console.error('voice', e.data.message); };
      const w = new Worker(URL.createObjectURL(new Blob(['let t;onmessage=e=>{clearInterval(t);if(e.data)t=setInterval(()=>postMessage(0),25)}'], { type: 'text/javascript' }))); w.onmessage = () => this.tick(); this.timer = w; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.saveNow(); else if (this.s.playing) { ctx.resume().catch(() => {}); this.awake(); } }); this.set({ ready: true }); })());
  }
  post(m) { if (this.node) this.node.port.postMessage(m); }
  async awake() { try { if (navigator.wakeLock && !(this.lock && !this.lock.released)) this.lock = await navigator.wakeLock.request('screen'); } catch { /* the phone said no */ } }
  async play(what = this.s.what, at = this.s.at) {
    if (this.s.side === 'machine' && !this.s.m) return; if (what === 'song' && !this.s.p.song.length) what = 'loop'; this.set({ playing: true, what, at, want: null }); await this.boot(); if (this.ctx.state !== 'running') await this.ctx.resume(); this.awake();
    const turn = (this.turn = (this.turn || 0) + 1); this.gather(); const now = this.sounding(), first = banksOf(now); if (first.length && first.some((b) => !this.has(b)) && !TRACKS.some((T) => now.clips[T.id] && this.has(bankOf(T.id, now.clips[T.id].snd)))) { this.timer.postMessage(0); const slow = setTimeout(() => this.say('Building the sounds: each instrument enters when its own is ready. Only the first time'), 400); await this.bring(first.find((b) => !this.has(b))); clearTimeout(slow); if (turn !== this.turn || !this.s.playing) return; }
    const f = Math.round(this.ctx.currentTime * this.ctx.sampleRate); this.post({ type: 'cancelAll', from: f }); this.hush(); this.beats = []; this.pos = 0; this.next = null; this.cur = null; this.nextF = f + Math.round(this.ctx.sampleRate * 0.07); const p = this.proj; this.post({ type: 'params', list: startParams(p, (this.heard = null, this.fit(this.sounding()))) }); this.heard = this.fit(this.sounding()); this.timer.postMessage(1); this.tick();
  }
  hush() { for (let c = 3; c < 11; c++) for (let n = 20; n < 109; n++) if (this.ring?.has(`${c}:${n}`)) this.post({ type: 'off', c, n }); this.ring = new Set(); }
  // ---- REC: everything you hear, as you play it
  async rec() {
    if (this.s.rec) return this.cut(); if (this.s.side === 'machine' && !this.s.m) return; await this.boot(); if (this.ctx.state !== 'running') await this.ctx.resume(); if (this.s.rec) return; clearTimeout(this.tail); this.chunks = []; this.frames = 0; this.set({ rec: { at: 0 } }); this.post({ type: 'record', on: true }); if (!this.s.playing) this.toggle();
  }
  cut() { clearTimeout(this.tail); this.post({ type: 'record', on: false }); }
  tape(d) { if (!this.s.rec) return; this.chunks.push(d); this.frames += d.length / 2; const at = Math.floor(this.frames / this.ctx.sampleRate); if (at !== this.s.rec.at) this.set({ rec: { at } }); if (at >= 1800) { this.cut(); this.say('Thirty minutes: the recording was closed and is safe here'); } }
  taken() { if (!this.s.rec) return; const rate = this.ctx.sampleRate; const n = (this.takeN = (this.takeN || 0) + 1); const wav = wavFromInt16Chunks(this.chunks, rate, 2); const t = { id: n, name: `TAKE ${n}`, seconds: this.frames / rate, rate, wav, url: URL.createObjectURL(wav), saved: false }; this.chunks = []; for (const o of this.s.takes.slice(4)) URL.revokeObjectURL(o.url); this.set({ rec: null, takes: [t, ...this.s.takes].slice(0, 5), exporting: 'take' }); }
  stop() { if (this.s.rec) { clearTimeout(this.tail); this.tail = setTimeout(() => this.s.rec && this.cut(), 1500); } // the echo is part of the take
    this.set({ playing: false, want: null }); if (!this.ctx) return; this.timer.postMessage(0); this.post({ type: 'cancelAll', from: 0 }); this.hush(); this.beats = []; this.prepare(); }
  toggle() { if (this.s.playing) this.stop(); else this.play(this.s.side === 'machine' ? (this.s.hold ? 'part' : 'piece') : this.s.what === 'song' ? 'song' : 'loop'); }
  sounding() { const { what, at, p, m } = this.s; if (what === 'loop') return p.loop; const L = partsOf(what === 'song' ? p : m); return (L[Math.min(at, L.length - 1)] || { loop: emptyLoop() }).loop; }
  tick() {
    if (!this.s.playing || !this.ctx) return; const sr = this.ctx.sampleRate, now = this.ctx.currentTime * sr; if (this.nextF < now - sr * 0.3) this.nextF = Math.round(now + sr * 0.05); // the tab was asleep: start again from here, never rush
    while (this.nextF < now + LOOK * sr) {
      const { what } = this.s; const p = what === 'loop' || what === 'song' ? this.s.p : this.s.m; if (!p) return this.stop(); const L = what === 'loop' ? null : partsOf(p);
      if (L) { const part = L[Math.min(this.s.at, L.length - 1)]; if (!part) return this.stop(); const end = this.pos >= part.bars * 4; let to = null; if (this.next && this.pos % 4 === 0) { to = this.next.at; this.next = null; } else if (end && what !== 'part') to = (this.s.at + 1) % L.length; if (to !== null) { this.pos = 0; this.set({ at: to, want: null }); } }
      const loop = this.fit(this.sounding()); const late = {}; if (this.heard !== loop) { const ch = changeParams(this.heard, loop); for (const T of TRACKS) { const a = this.heard && this.heard.clips[T.id], b = loop.clips[T.id]; if (a !== b && (!a || !b || a.notes !== b.notes)) { late[T.id] = this.pos > 0; if (T.id !== 'drums') for (const k of this.ring || []) if (k.startsWith(`${T.ch}:`)) { this.post({ type: 'off', c: T.ch, n: +k.split(':')[1] }); this.ring.delete(k); } } } if (ch.length) this.post({ type: 'autos', list: ch.map((c) => ({ f: this.nextF, key: c.key, to: c.value, dur: 0 })) }); this.heard = loop; }
      const mutes = this.s.solo ? Object.fromEntries(TRACKS.map((t) => [t.id, t.id !== this.s.solo])) : {}; const r = beatEvents(p, loop, this.pos, this.nextF, sr, mutes, late); this.post({ type: 'autos', list: [{ f: this.nextF, key: 'bpm', to: p.bpm, dur: 0 }, ...r.autos] }); if (r.events.length) this.post({ type: 'events', list: r.events }); for (const e of r.events) if (e.c > 2) (this.ring ??= new Set()).add(`${e.c}:${e.n}`);
      this.beats.push({ f: this.nextF, pos: this.pos, len: r.frames, at: this.s.at }); if (this.beats.length > 16) this.beats.shift(); this.pos++; this.nextF += r.frames;
    }
  }
  sync(old, nw) { if (!this.ctx) return; this.gather(); if (!this.s.playing) { this.post({ type: 'params', list: [...deskParams(nw.mix, nw.master), ...loopParams(this.loop)] }); } else if (old.mix !== nw.mix || old.master !== nw.master) this.desk(); }
  where() { if (!this.s.playing || !this.ctx || !this.beats.length) return null; const f = (this.ctx.currentTime - (this.ctx.outputLatency || 0)) * this.ctx.sampleRate; for (let i = this.beats.length - 1; i >= 0; i--) { const b = this.beats[i]; if (f >= b.f) return { step: (b.pos + Math.min(0.999, (f - b.f) / b.len)) * 4, at: b.at }; } return null; }
  async hit(id, n, v = 0.85, steps = 2) { if (this.s.playing) return; await this.boot(); if (this.ctx.state !== 'running') await this.ctx.resume(); const c = this.loop.clips[id]; const snd = c ? c.snd : baseSound(id); await this.bring(bankOf(id, snd)); if (this.s.playing) return; this.post({ type: 'params', list: [...deskParams(this.proj.mix, this.proj.master), ...soundParams(id, snd)] }); this.post({ type: 'now', list: [{ c: id === 'drums' ? DRUM_CH[n] : track(id).ch, n, v, d: Math.round(stepFrames(this.proj.bpm, this.ctx.sampleRate) * steps), a: 0, sl: 0, ...(snd.body === 'SLAP' ? { x: 1 } : {}) }] }); }
  taste(id) { const r = this.proj.key.root; if (id === 'drums') { this.hit(id, 36); return; } const b = { bass: 36, acid: 48, pad: 48 }[id] || 60; for (const d of id === 'chords' || id === 'pad' || id === 'keys' ? [0, 3, 7] : [0]) this.hit(id, b + ((r + 3) % 12) - 3 + d, 0.8, 6); }
  // ---- files
  // what: take · loop · song. In MACHINE loop is the part that turns, song is the piece
  async sound(what, take, p) {
    if (what === 'take') { const o = new OfflineAudioContext(2, 1, [32000, 44100, 48000].includes(take.rate) ? take.rate : 48000); const b = await o.decodeAudioData(await take.wav.arrayBuffer()); return { ch: [b.getChannelData(0), b.getChannelData(1)], rate: b.sampleRate }; }
    const sr = 48000, loop = what === 'loop'; const q = loop ? { ...p, song: [], loop: this.loop } : p; let ev = songEvents(q, sr), cut = null;
    if (loop) { const first = Math.round(0.05 * sr), len = ev.frames - first; const bars = Math.max(8, loopBars(q.loop)); const exact = bars * 16 * stepFrames(q.bpm, sr); const two = { ...q, parts: [{ id: 'x', name: '', bars: bars * 2, loop: q.loop, key: q.key }], song: ['x'] }; ev = songEvents(two, sr); void len; cut = [Math.round(first + exact), Math.round(first + exact * 2)]; } // two turns, and the second is kept: it joins itself without a seam
    const banks = []; for (const b of new Set((loop ? [q.loop] : q.song.length ? partsOf(q).map((x) => x.loop) : [q.loop]).flatMap((l) => TRACKS.map((T) => (l.clips[T.id] && !q.mix[T.id].mute ? bankOf(T.id, l.clips[T.id].snd) : 0)))) ) if (b && !this.failed.has(b)) banks.push(await this.banks.get(b));
    const o = new OfflineAudioContext(2, cut ? cut[1] : ev.frames + sr * 3, sr); await addWorklet(o); const n = new AudioWorkletNode(o, 'boucle', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { banks, events: ev.events, autos: ev.autos, params: startParams(q, loop ? q.loop : undefined), bpm: q.bpm } }); n.connect(o.destination); const b = await o.startRendering(); return { ch: [0, 1].map((c) => (cut ? b.getChannelData(c).slice(cut[0], cut[1]) : b.getChannelData(c))), rate: sr };
  }
  async file(what, kind, takeId) {
    if (this.s.busy) return; const p = this.proj; if (!p) return; const take = what === 'take' ? this.s.takes.find((t) => t.id === takeId) || this.s.takes[0] : null; if (what === 'take' && !take) return; const tag = take ? take.name.toLowerCase().replace(' ', '') : what; const src = what === 'loop' ? { ...p, song: [], loop: this.loop } : p;
    try { let blob, ext; if (kind === 'midi') { blob = midiOf(src); ext = 'mid'; } else if (kind === 'stems') { const loops = what === 'loop' ? [this.loop] : p.song.length ? partsOf(p).map((x) => x.loop) : [p.loop]; const L = TRACKS.filter((T) => !p.mix[T.id].mute && loops.some((l) => l.clips[T.id])); if (!L.length) return; const files = []; for (const [i, T] of L.entries()) { this.set({ busy: `${T.name} · ${i + 1} OF ${L.length}` }); const mix = Object.fromEntries(TRACKS.map((t) => [t.id, { ...p.mix[t.id], mute: t.id !== T.id }])); const a = await this.sound(what, null, { ...p, mix }); files.push([`${i + 1}-${T.name.toLowerCase()}.wav`, wav24(a.ch, a.rate)]); } this.set({ busy: 'CLOSING THE FILE' }); blob = await zipOf(files); ext = 'zip'; }
      else { this.set({ busy: 'WRITING THE SOUND' }); if (take && kind === 'wav16') { blob = take.wav; ext = 'wav'; } else { const a = await this.sound(what, take, p); this.last = { seconds: a.ch[0].length / a.rate, peak: a.ch[0].reduce((m, v) => Math.max(m, Math.abs(v)), 0), join: Math.abs(a.ch[0][0] - a.ch[0][a.ch[0].length - 1]) }; if (kind === 'mp3' || kind === 'mp3s') { blob = await mp3(a.ch, a.rate, kind === 'mp3' ? 320 : 192, (x) => this.set({ busy: `MP3 · ${Math.round(x * 100)}%` })); ext = 'mp3'; } else { blob = kind === 'wav24' ? wav24(a.ch, a.rate) : wav16(a.ch, a.rate); ext = 'wav'; } } }
      give(blob, ext, tag); this.lastSize = blob.size; if (take) this.set({ takes: this.s.takes.map((t) => (t.id === take.id ? { ...t, saved: true } : t)) });
    } catch (e) { console.error(e); this.say('The file could not be written. Close other tabs and try again'); } finally { this.set({ busy: null }); }
  }
 json() { give(new Blob([JSON.stringify({ type: 'boucle', ...this.s.p })], { type: 'application/json' }), 'json'); }
  async open(file) { let c = null; try { c = clean(JSON.parse(await file.text())); } catch { /* said below */ } if (!c) return this.say('This file is not a BOUCLE project'); this.set({ side: 'compose' }); this.edit(() => c); this.trail = {}; this.say('Project open'); }
}
async function addWorklet(ctx) { if (import.meta.env.PROD) { try { const r = await fetch(workletUrl); const u = URL.createObjectURL(new Blob([await r.text()], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(u); return; } catch { /* the normal way */ } } await ctx.audioWorklet.addModule(workletUrl); }
function give(blob, ext, tag) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `boucle-${tag ? `${tag}-` : ''}${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.${ext}`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
// the one thing that makes sense now: a hand on the shoulder of who starts
export function nextStep(p) {
  const C = p.loop.clips; const has = (id) => !!C[id]; const mine = p.parts.length; if (!has('drums') && !Object.keys(C).length) return ['drums', 'Press PROPOSE on DRUMS until your head moves']; if (!has('drums')) return ['drums', 'No drums yet: PROPOSE']; if (!has('bass')) return ['bass', 'Now the BASS: PROPOSE until it locks with the kick'];
  if (!FIRST.slice(2).some(has) && !has('keys') && !has('lead') && !has('acid')) return ['chords', 'Give it a colour: PROPOSE on CHORDS, KEYS or RIFF']; if (!mine) return ['part', 'You have a loop. KEEP AS PART puts it in the song']; if (mine === 1) return ['vary', 'Now change one or two instruments, then keep a second part']; if (!p.parts.some((x) => x.auto) && mine < 5) return ['arrange', 'ARRANGE builds a whole song out of your parts']; return ['wav', `${Math.round((songBars(p) * 240) / p.bpm / 60 * 10) / 10} minutes of music. Listen to SONG, then press EXPORT`];
}
export { STEP }; export const studio = new Studio();
