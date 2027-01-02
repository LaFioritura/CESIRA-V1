// BOUCLE — the model. Pure functions: no sound, no screen.
//   loop    = the chords (one per bar) + one clip per instrument: what you hear now
//   clip    = { id, name, why, len (bars), notes [{ t, n, l, v, h? }], moves { knob: [one value every half beat] }, snd { body, k }, chords, key }. A clip is never changed in place
//   shelf   = the clips you kept, per instrument · parts = whole loops you kept · song = the order of the parts
import { MODES, NOTE_NAMES, degreeToMidi, mod } from './theory.js';
import { clamp } from './rng.js';
import { baseSound, TRACKS } from './sounds.js';
export { TRACKS };
export const STEP = 2; // steps between two points of a movement
export const DRUMS = [[49, 'CRASH', 2], [51, 'RIDE', 2], [46, 'OPEN', 2], [42, 'HAT', 2], [45, 'TOM HI', 1], [41, 'TOM LO', 1], [37, 'RIM', 1], [39, 'CLAP', 1], [38, 'SNARE', 1], [36, 'KICK', 0]];
export const DRUM_CH = Object.fromEntries(DRUMS.map(([n, , c]) => [n, c]));
export const VIEW = { bass: [26, 52], acid: [38, 64], riff: [48, 82], chords: [50, 82], keys: [42, 88], pad: [38, 79], lead: [48, 86] };
export const KINDS = ['tri', '7', '9', 'sus4', 'sus2']; const STACK = { tri: [0, 2, 4], 7: [0, 2, 4, 6], 9: [0, 2, 4, 6, 8], sus2: [0, 1, 4], sus4: [0, 3, 4] };
export const inKey = (key, n) => MODES[key.mode].includes(mod(n - key.root, 12));
export const scale = (key, lo, hi) => { const o = []; for (let n = lo; n <= hi; n++) if (inKey(key, n)) o.push(n); return o; };
export const pcsOf = (key, c) => (STACK[c.kind] || STACK.tri).map((d) => mod(degreeToMidi(key, c.deg + d, 0), 12));
export function chordLabel(key, c) {
  const M = MODES[key.mode]; const at = (d) => M[mod(c.deg + d, 7)] + (mod(c.deg, 7) + d >= 7 ? 12 : 0) + (mod(c.deg, 7) + d >= 14 ? 12 : 0) - M[mod(c.deg, 7)]; const k = c.kind || 'tri';
  const q = k.startsWith('sus') ? '' : at(2) === 3 ? (at(4) === 6 ? 'dim' : 'm') : at(4) === 8 ? 'aug' : ''; return NOTE_NAMES[mod(degreeToMidi(key, c.deg, 0), 12)] + q + ((k === '7' || k === '9') && at(6) === 11 ? 'maj' : '') + (k === 'tri' ? '' : k);
}
let uid = 0; export const newId = () => `${Date.now().toString(36)}${(uid++).toString(36)}`;
export const sortN = (l) => l.slice().sort((a, b) => a.t - b.t || a.n - b.n);
export const emptyLoop = (chords) => ({ chords: chords || [0, 0, 0, 0].map((deg) => ({ deg, kind: 'tri' })), clips: {} });
export function emptyProject(o = {}) {
  return { v: 1, bpm: 120, swing: 0, key: { root: 9, mode: 'aeolian' }, seed: Math.floor(Math.random() * 1e9), loop: emptyLoop(), mix: Object.fromEntries(TRACKS.map((t) => [t.id, { vol: 0.8, pan: 0, echo: 0.5, room: 0.5, mute: false }])), shelf: {}, parts: [], song: [], tries: {}, seen: {}, master: { vol: 0.8, crush: 0.15, tape: 0, night: 0, dirt: 0.2, glue: 0.55 }, ...o };
}
export const makeClip = (o) => ({ id: newId(), name: 'MINE', why: '', len: 4, notes: [], moves: {}, ...o });

// ---- editing: always a new clip
export const withNotes = (clip, notes) => ({ ...clip, id: newId(), notes: sortN(notes), edited: true });
export function addNote(clip, n) { return withNotes(clip, [...clip.notes.filter((x) => !(x.t === n.t && x.n === n.n)), { ...n, l: Math.max(1, Math.min(n.l, clip.len * 16 - n.t)), v: +clamp(n.v, 0.05, 1).toFixed(2) }]); }
export function setLen(clip, len) {
  if (len === clip.len) return clip; const A = clip.len * 16, E = len * 16; const notes = []; for (let o = 0; o < E; o += A) for (const n of clip.notes) if (n.t + o < E) notes.push({ ...n, t: n.t + o, l: Math.min(n.l, E - n.t - o) });
  const moves = Object.fromEntries(Object.entries(clip.moves || {}).map(([k, l]) => [k, Array.from({ length: E / STEP }, (_, i) => l[i % l.length])])); return { ...clip, id: newId(), len, notes: sortN(notes), moves, edited: true };
}
export function setLane(clip, k, list) { const moves = { ...clip.moves }; if (list) moves[k] = list.map((v) => +clamp(v).toFixed(3)); else delete moves[k]; return { ...clip, id: newId(), moves }; }

// ---- the same clip under other chords or in another key: it follows, and keeps its shape
const degOf = (key, n) => { const M = MODES[key.mode]; const x = n - key.root; const oct = Math.floor(x / 12), pc = x - 12 * oct; let i = 0; M.forEach((s, q) => { if (Math.abs(s - pc) < Math.abs(M[i] - pc)) i = q; }); return { d: i + 7 * oct, off: pc - M[i] }; };
const fromDeg = (key, d, off) => key.root + 12 * Math.floor(d / 7) + MODES[key.mode][mod(d, 7)] + off;
export function follow(clip, track, chords, key) {
  if (!clip || track === 'drums' || !clip.chords) return clip; const old = clip.chords, k0 = clip.key; const same = k0.root === key.root && k0.mode === key.mode; if (same && old.length === chords.length && old.every((c, i) => c.deg === chords[i].deg && c.kind === chords[i].kind)) return clip;
  const root = mod(key.root - k0.root + 5, 12) - 5; const [lo, hi] = VIEW[track];
  const notes = clip.notes.map((n) => { const b = Math.floor(n.t / 16); const a = old[b % old.length], c = chords[b % chords.length]; const s = mod(c.deg - a.deg + 3, 7) - 3; const x = degOf(k0, n.n); let m = fromDeg({ root: k0.root + root, mode: key.mode }, x.d + s, x.off); while (m < lo) m += 12; while (m > hi) m -= 12; return { ...n, n: m }; });
  return { ...clip, id: newId(), notes: sortN(notes), chords, key };
}
export const followAll = (loop, chords, key) => ({ ...loop, chords, clips: Object.fromEntries(Object.entries(loop.clips).map(([t, c]) => [t, follow(c, t, chords, key)])) });

// ---- playing: what happens in one beat. pos = beats since the start of the loop. Everybody shares this clock, whatever the length of the clip
export function beatOf(p, loop, pos, mutes = {}, late = {}) {
  const notes = [], moves = []; const at = pos * 4;
  for (const T of TRACKS) {
    const c = loop.clips[T.id]; if (!c || p.mix[T.id].mute || mutes[T.id]) continue; const E = c.len * 16; const s0 = at % E;
    c.notes.forEach((n) => { let s = n.t - s0, l = n.l; if (s < 0 && late[T.id] && n.l >= 8 && n.t + n.l > s0) { l = n.t + n.l - s0; s = 0; } if (s < 0 || s >= 4) return; // late: a clip that just came in also plays the long notes that should already be sounding
      const mono = T.id === 'acid' || T.id === 'bass'; const sl = mono && c.notes.some((x) => x !== n && x.t < n.t && x.t + x.l > n.t); notes.push({ track: T.id, c: T.id === 'drums' ? DRUM_CH[n.n] : T.ch, s, n: n.n, v: n.v, l, sl: sl ? 1 : 0, a: T.id === 'acid' && n.v > 0.9 ? 1 : 0, ...(n.h ? { x: 1 } : {}) }); });
    for (const [k, l] of Object.entries(c.moves || {})) { const i = s0 / STEP; const v = (j) => l[((j % l.length) + l.length) % l.length]; const key = T.param(k); moves.push({ s: 0, key, to: T.value(k, v(i)), dur: 0 }); for (let j = 0; j < 4 / STEP; j++) { const a = v(i + j), b = v(i + j + 1); if (Math.abs(b - a) < 0.28 && a !== b) moves.push({ s: j * STEP, key, to: T.value(k, b), dur: STEP }); else if (a !== b) moves.push({ s: (j + 1) * STEP - 0.05, key, to: T.value(k, b), dur: 0.05 }); } }
  }
  return { notes, moves };
}
export const loopBars = (loop) => Math.max(loop.chords.length, ...Object.values(loop.clips).map((c) => (c ? c.len : 1)));
export const songBars = (p) => p.song.reduce((t, id) => t + (p.parts.find((x) => x.id === id)?.bars || 0), 0);

// ---- a file from another day: what is wrong is repaired, never trusted
const num = (x, a, b, d) => (Number.isFinite(x) ? clamp(x, a, b) : d);
export function clean(o) {
  if (!o || typeof o !== 'object' || !o.loop) return null; const e = emptyProject(); const key = o.key && MODES[o.key.mode] && Number.isInteger(o.key.root) ? { root: mod(o.key.root, 12), mode: o.key.mode } : e.key;
  const chords = (l) => { const c = (Array.isArray(l) ? l : []).slice(0, 8).filter((x) => x && Number.isInteger(x.deg)).map((x) => ({ deg: mod(x.deg, 7), kind: KINDS.includes(String(x.kind)) ? String(x.kind) : 'tri' })); return c.length ? c : e.loop.chords; };
  const same = new Map(); const clip = (c, t) => { const x = read(c, t); if (!x) return x; const k = t + JSON.stringify(x); if (!same.has(k)) same.set(k, x); return same.get(k); }; // a loop used by two parts is one loop: it does not start again between them
  const read = (c, t) => { if (!c || !Array.isArray(c.notes)) return null; const len = [1, 2, 4, 8].includes(c.len) ? c.len : 4; const notes = c.notes.filter((n) => n && Number.isInteger(n.t) && n.t >= 0 && n.t < len * 16 && Number.isFinite(n.n) && n.n >= 20 && n.n <= 108 && (t !== 'drums' || DRUM_CH[n.n] !== undefined)).slice(0, 1200).map((n) => ({ t: n.t, n: Math.round(n.n), l: num(n.l, 1, len * 16 - n.t, 1), v: num(n.v, 0.05, 1, 0.8), ...(n.h ? { h: 1 } : {}) })); const T = TRACKS.find((x) => x.id === t); const moves = Object.fromEntries(Object.entries(c.moves || {}).filter(([k, l]) => T.knobs.some(([q]) => q === k) && Array.isArray(l) && l.length === len * 16 / STEP).map(([k, l]) => [k, l.map((v) => num(v, 0, 1, 0.5))])); const B = baseSound(t, c.snd && c.snd.body); return { id: String(c.id || newId()), name: String(c.name || 'MINE').slice(0, 40), why: String(c.why || '').slice(0, 200), len, notes: notes.sort((a, b) => a.t - b.t), moves, chords: chords(c.chords), key: c.key && MODES[c.key.mode] ? c.key : key, snd: { body: B.body, k: Object.fromEntries(Object.entries({ ...B.k, ...Object.fromEntries(['echo', 'room'].filter((k) => t !== 'drums' && Number.isFinite(c.snd?.k?.[k])).map((k) => [k, 0.5])) }).map(([k, v]) => [k, num(c.snd && c.snd.k && c.snd.k[k], 0, 1, v)])), ...(c.snd && c.snd.locked ? { locked: true } : {}) }, ...(c.edited ? { edited: true } : {}) }; };
  const loop = (l) => ({ chords: chords(l.chords), clips: Object.fromEntries(TRACKS.map((t) => [t.id, clip((l.clips || {})[t.id], t.id)]).filter(([, c]) => c)) });
  const parts = (Array.isArray(o.parts) ? o.parts : []).slice(0, 40).filter((x) => x && x.loop).map((x) => ({ id: String(x.id || newId()), name: String(x.name || 'PART').slice(0, 24), why: String(x.why || '').slice(0, 200), bars: [1, 2, 4, 8, 12, 16, 24, 32].includes(x.bars) ? x.bars : 8, loop: loop(x.loop), key: x.key && MODES[x.key.mode] ? x.key : key }));
  return { ...e, ...(typeof o.id === 'string' && o.id && typeof o.title === 'string' && o.title.trim() ? { id: o.id.slice(0, 40), title: o.title.trim().slice(0, 32) } : {}), bpm: num(o.bpm, 70, 180, 120), swing: num(o.swing, 0, 0.4, 0), key, seed: num(o.seed, 0, 1e9, 1), loop: loop(o.loop), mix: Object.fromEntries(TRACKS.map((t) => { const m = (o.mix || {})[t.id] || {}; return [t.id, { vol: num(m.vol, 0, 1, 0.8), pan: num(m.pan, -1, 1, 0), echo: num(m.echo, 0, 1, 0.5), room: num(m.room, 0, 1, 0.5), mute: !!m.mute }]; })), shelf: Object.fromEntries(TRACKS.map((t) => [t.id, (Array.isArray((o.shelf || {})[t.id]) ? o.shelf[t.id] : []).slice(0, 12).map((c) => clip(c, t.id)).filter(Boolean)])), parts, song: (Array.isArray(o.song) ? o.song : []).filter((id) => parts.some((x) => x.id === id)).slice(0, 64), tries: Object.fromEntries(Object.entries(o.tries || {}).filter(([, v]) => Number.isInteger(v))), seen: Object.fromEntries(Object.entries(o.seen || {}).filter(([, l]) => Array.isArray(l)).map(([k, l]) => [k, l.filter((x) => x && typeof x.r === 'string').slice(-24)])), master: Object.fromEntries(Object.entries(e.master).map(([k, v]) => [k, num((o.master || {})[k], 0, 1, v)])) };
}
