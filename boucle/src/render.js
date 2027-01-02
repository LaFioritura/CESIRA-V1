// From the model to the engine: events in audio frames. The same code plays live (one beat at a time) and writes the WAV file.
import { beatOf, loopBars } from './music/model.js'; import { TRACKS, soundParams, deskParams, setTrim } from './music/sounds.js'; import { TRIM } from './music/trim.js';
setTrim(TRIM);
export const stepFrames = (bpm, sr) => (60 / bpm / 4) * sr;
export function beatEvents(p, loop, pos, frame, sr, mutes, late) {
  const sf = stepFrames(p.bpm, sr); const { notes, moves } = beatOf(p, loop, pos, mutes, late);
  const events = notes.map((n) => { const s = n.s % 2 === 1 ? n.s + p.swing : n.s; const micro = n.c === 1 ? 0.012 : n.c === 2 ? -0.006 : 0; return { f: Math.max(0, Math.round(frame + (s + micro) * sf)), c: n.c, n: n.n, v: n.v, d: Math.max(32, Math.round(n.l * sf * (n.sl ? 1.02 : 0.94))), a: n.a, sl: n.sl, ...(n.x ? { x: 1 } : {}) }; }).sort((a, b) => a.f - b.f);
  return { events, autos: moves.map((m) => ({ f: Math.round(frame + m.s * sf), key: m.key, to: m.to, dur: Math.round(m.dur * sf) })).sort((a, b) => a.f - b.f), frames: 4 * sf };
}
export const loopParams = (loop) => TRACKS.flatMap((T) => (loop.clips[T.id] ? soundParams(T.id, loop.clips[T.id].snd) : []));
export const startParams = (p, loop) => [...deskParams(p.mix, p.master), ...loopParams(loop || (p.song.length ? p.parts.find((x) => x.id === p.song[0]).loop : p.loop)), { key: 'bpm', value: p.bpm }];
// what must be set again when a clip takes the place of another: its sound, and the knobs the old one was moving
export function changeParams(before, after) { const out = []; for (const T of TRACKS) { const a = before && before.clips[T.id], b = after.clips[T.id]; if (b && a !== b) out.push(...soundParams(T.id, b.snd)); } return out; }
export function partsOf(p) { return p.song.map((id) => p.parts.find((x) => x.id === id)).filter(Boolean); }
export function songEvents(p, sr) {
  const list = p.song.length ? partsOf(p) : [{ bars: Math.max(8, loopBars(p.loop)), loop: p.loop }]; let f = 0.05 * sr; const events = [], autos = []; let was = null;
  for (const x of list) { for (const c of changeParams(was, x.loop)) autos.push({ f: Math.round(f), key: c.key, to: c.value, dur: 0 }); was = x.loop; for (let b = 0; b < x.bars * 4; b++) { const r = beatEvents(p, x.loop, b, f, sr); const end = x.bars * 4 - b; for (const e of r.events) { e.d = Math.min(e.d, Math.round(end * r.frames)); events.push(e); } autos.push(...r.autos); f += r.frames; } }
  events.sort((a, b) => a.f - b.f); return { events, autos, frames: Math.ceil(f) };
}
