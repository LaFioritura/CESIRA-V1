// What COMPOSE needs from the machine: the page (with undo), playing it, writing what you play, MIDI, export.
import { AGENT_IDS } from '../brain/agents.js';
import { AG, DRUMS, VIEW, addNote, chordNotes, handOf, padOf, clean, emptyScore, fromMachine, isEmpty, sceneBars, scaleNotes, songBars } from './score.js';
const LS = 'plastic-hell.score.v1'; const DRUM_CH = Object.fromEntries(DRUMS.map(([n, , id]) => [n, AG[id]])); const KEYS = 'asdfghjkl', SHARP = { w: 0, e: 1, r: 2, t: 3, y: 4, u: 5, i: 6, o: 7 };
export function loadScore() { try { return clean(JSON.parse(localStorage.getItem(LS))) || emptyScore(); } catch { return emptyScore(); } }
const chOf = (track, n) => (track === 'drums' ? DRUM_CH[n] ?? 1 : AG[track]);

export const composerMethods = (h) => ({
  // ---- the page
  scoreEdit(fn, undo = true) {
    const prev = this.s.score; const next = fn(prev); if (!next || next === prev) return; this.past = this.past || [];
    if (undo) { this.past.push(prev); if (this.past.length > 100) this.past.shift(); this.future = []; }
    this.applyScore(next);
  },
  applyScore(score) {
    this.set({ score, canUndo: !!(this.past && this.past.length), canRedo: !!(this.future && this.future.length) });
    clearTimeout(this.scoreT); this.scoreT = setTimeout(() => this.keepScore(), 400); this.swapScore();
  },
  keepScore() { try { localStorage.setItem(LS, JSON.stringify(this.s.score)); } catch { this.toast('This device has no room to keep the page: use SAVE PROJECT'); } },
  scoreUndo() { if (!this.past || !this.past.length) return; (this.future = this.future || []).push(this.s.score); this.applyScore(this.past.pop()); },
  scoreRedo() { if (!this.future || !this.future.length) return; this.past.push(this.s.score); this.applyScore(this.future.pop()); },
  scoreReplace(o) { const c = clean(o); if (c) this.scoreEdit(() => c); return !!c; },
  editTrack(sid, track, fn) { this.scoreEdit((x) => { const sc = x.scenes[sid]; const l = fn(sc.tracks[track]); return l === sc.tracks[track] ? x : { ...x, scenes: { ...x.scenes, [sid]: { ...sc, tracks: { ...sc.tracks, [track]: l } } } }; }); },
  blankScore() { this.scoreEdit((x) => ({ ...emptyScore({ bpm: x.bpm, root: x.key.root, mode: x.key.mode, swing: x.swing }), style: x.style })); },
  async takeSong() {
    this.set({ taking: true }); const r = await this.request({ type: 'takeSong' }, 20000); this.set({ taking: false });
    if (!r || !r.plans || !r.plans.length) { this.toast('The machine has no song to give yet: press PLAY first'); return false; }
    this.scoreEdit(() => fromMachine(r.plans, r.info)); this.toast('The song is on your page: verse in A, chorus in B, bridge in C. UNDO brings the old page back'); return true;
  },
  // ---- playing it
  scoreBars(what) { return what === 'song' ? songBars(this.s.score) : sceneBars(this.s.score, (this.focus && this.focus.sid) || 'A'); },
  playScore(what = 'scene') { this.set({ composing: what, lastCompose: what }); this.worker.postMessage({ type: 'source', source: 'arrangement', arrangement: { page: true, bars: this.scoreBars(what) }, from: 0, loop: true, clean: true }); return this.play(); },
  swapScore() { if (this.s.composing && this.worker) this.worker.postMessage({ type: 'swap', arrangement: { page: true, bars: this.scoreBars(this.s.composing) } }); },
  composeFocus(sid, track, vel, oct) { const moved = this.focus && this.focus.sid !== sid; this.focus = { sid, track, vel, oct }; if (moved && this.s.composing === 'scene') this.swapScore(); },
  // ---- hearing and playing notes
  async setBody(agent, value) { await this.act({ type: 'body', agent: agent.id, value }); if (!(this.s.composing && this.s.playing)) this.tryOut(agent.id); },
  preview(track, n, v = 0.8, h = 0) { if (this.s.composing && this.s.playing) return; this.hitCh(track, n, v, h === 3 ? 0.04 : 0.22, h); },
  previewChord(c, track = 'stab') { if (this.s.composing && this.s.playing) return; for (const n of chordNotes(this.s.score.key, c, null, track)) this.hitCh(track, n, 0.75, 0.6); },
  hitCh(track, n, v, sec, h = 0) { if (!this.node) return; if (this.ctx.state !== 'running') this.ctx.resume(); this.node.port.postMessage({ type: 'now', list: [{ c: chOf(track, n), n, v, d: Math.round(this.sr * sec), a: 0, sl: 0, ...(track === 'bass' && handOf(this.s.score, { h }) > 1 ? { x: 1 } : {}), ...(track === 'drums' && padOf(this.s.score, n) ? { k: padOf(this.s.score, n) } : {}) }] }); },
  liveOn(track, n, v = 0.8) {
    if (!this.node) return; this.held = this.held || new Map(); const key = `${track}:${n}`; if (this.held.has(key)) return;
    this.held.set(key, { pos: this.s.composing && this.s.playing ? this.position() : null, v, f: this.clock() }); this.hitCh(track, n, v, track === 'drums' ? 0.12 : 20);
  },
  liveOff(track, n) {
    const key = `${track}:${n}`; const g = this.held && this.held.get(key); if (!g) return; this.held.delete(key); if (track !== 'drums') this.node.port.postMessage({ type: 'off', c: chOf(track, n), n });
    const sec = g.pos && g.pos.b.section; if (!this.s.noteRec || !sec || !sec.scene) return;
    const len = this.s.score.scenes[sec.scene].len * 16, step = 60 / this.s.score.bpm / 4; const t = Math.round(sec.barInSection * 16 + g.pos.step) % len; const l = track === 'drums' ? 1 : Math.max(1, Math.round((this.clock() - g.f) / step));
    this.editTrack(sec.scene, track, (list) => addNote(list, { t, n, l: Math.min(l, len - t), v: g.v }));
  },
  setNoteRec(on) { this.set({ noteRec: on }); if (on) { this.toast('Play A S D F G H J K L, the note names or a MIDI keyboard: it is written on the page'); if (!this.s.playing || !this.s.composing) this.playScore('scene'); } },
  composeKey(e, down) {
    const k = (e.key || '').toLowerCase(); const F = this.focus; if (!F) return;
    if (down && (e.ctrlKey || e.metaKey)) { if (k === 'z') { e.preventDefault(); if (e.shiftKey) this.scoreRedo(); else this.scoreUndo(); } return; }
    this.keyDown = this.keyDown || {};
    if (!down) { const d = this.keyDown[k]; delete this.keyDown[k]; if (d) this.liveOff(d[0], d[1]); return; }
    if (e.repeat || e.altKey) return; let n = null; const i = KEYS.indexOf(k);
    if (F.track === 'drums') n = i >= 0 && i < 8 ? [36, 38, 39, 42, 46, 37, 41, 45][i] : null;
    else { const root = this.s.score.key.root; const sc = scaleNotes(this.s.score.key, VIEW[F.track][0], 108); const r = sc.findIndex((x) => (x - root) % 12 === 0); const q = i >= 0 ? i : SHARP[k]; if (q !== undefined && sc[r + q] !== undefined) n = sc[r + q] + F.oct * 12 + (i >= 0 ? 0 : 1); }
    if (n === null) return; e.preventDefault(); this.keyDown[k] = [F.track, n]; this.liveOn(F.track, n, e.shiftKey ? 1 : F.vel);
  },
  async midiOn() {
    if (!navigator.requestMIDIAccess) { this.toast('This browser has no MIDI: use Chrome or Edge on a computer. The letters A–L play too'); return; }
    try {
      const acc = this.midi || (this.midi = await navigator.requestMIDIAccess());
      const bind = () => { const ins = [...acc.inputs.values()]; for (const i of ins) i.onmidimessage = (ev) => this.onMidi(ev.data); this.set({ midiIn: ins.length ? (ins[0].name || 'KEYBOARD').slice(0, 14).toUpperCase() : null }); return ins.length; };
      acc.onstatechange = bind; if (!bind()) this.toast('No MIDI keyboard found: connect it, it is picked up by itself');
    } catch { this.toast('MIDI was refused: allow it in the browser settings of this page'); }
  },
  onMidi(d) {
    const F = this.focus; if (!F || !d || d.length < 2) return; const cmd = d[0] & 0xf0; const on = cmd === 0x90 && d[2] > 0, off = cmd === 0x80 || (cmd === 0x90 && !d[2]); if (!on && !off) return;
    const n = F.track === 'drums' && DRUM_CH[d[1]] === undefined ? DRUMS[DRUMS.length - 1 - (d[1] % DRUMS.length)][0] : d[1]; this.midiHeld = this.midiHeld || {};
    if (on) { this.midiHeld[d[1]] = [F.track, n]; this.liveOn(F.track, n, Math.max(0.05, +(d[2] / 127).toFixed(2))); } else { const g = this.midiHeld[d[1]]; delete this.midiHeld[d[1]]; if (g) this.liveOff(g[0], g[1]); }
  },
  async nextSound(agent, dir) { await this.act({ type: 'presetStep', agent, dir }); if (!(this.s.composing && this.s.playing)) this.tryOut(agent); },
  // ---- taking it out
  scoreToDaw() {
    if (this.s.daw.length && !confirm('The DAW already holds a recording. Replace it with your page?')) return;
    const bars = songBars(this.s.score); const d = h.emptyDaw(); d.bars = bars.map((b) => ({ bpm: b.bpm, swing: b.swing, notes: b.notes.map(h.compactNote), section: b.section, chord: b.chord, auto: b.auto })); d.length = bars.length;
    bars.forEach((b, i) => d.sections.push({ at: i, type: 'ARR', first: b.section.barInSection === 0 }));
    AGENT_IDS.forEach((_, t) => { let c = null; bars.forEach((b, i) => { if (!b.notes.some((n) => n.ag === t)) { c = null; return; } if (c) c.len++; else { c = { id: d.nextClip++, start: i, src: i, len: 1 }; d.tracks[t].clips.push(c); } }); });
    this.set({ daw: d }); this.toast(`${bars.length} bars sent to the DAW tab (MACHINE → DAW)`);
  },
  scoreMidi() { h.download(h.midiFromArrangement({ bars: songBars(this.s.score) }), `plastic-hell-mine-${h.stamp()}.mid`); },
  async scoreWav() { if (isEmpty(this.s.score)) return; await this.renderEvents({ ...this.arrangementEvents({ bars: songBars(this.s.score) }), params: await this.currentParams() }, `plastic-hell-mine-${h.stamp()}`); },
});
