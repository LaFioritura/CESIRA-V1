// WAV encoding (16-bit PCM) — from Int16 interleaved chunks or an AudioBuffer.
export function wavFromInt16Chunks(chunks, sampleRate, channels = 2) {
  const total = chunks.reduce((s, c) => s + c.length, 0);
  const buf = new ArrayBuffer(44 + total * 2); const v = new DataView(buf);
  header(v, total * 2, sampleRate, channels);
  let o = 44; const out = new Int16Array(buf, 44, total);
  let k = 0; for (const c of chunks) { out.set(c, k); k += c.length; }
  void o;
  return new Blob([buf], { type: 'audio/wav' });
}
export function wavFromAudioBuffer(ab) {
  const ch = ab.numberOfChannels; const n = ab.length; const data = new Int16Array(n * ch);
  const chans = Array.from({ length: ch }, (_, i) => ab.getChannelData(i));
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, chans[c][i])); data[i * ch + c] = s < 0 ? s * 32768 : s * 32767; }
  return wavFromInt16Chunks([data], ab.sampleRate, ch);
}
function header(v, dataLen, sr, ch) {
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + dataLen, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, dataLen, true);
}
// the song as MIDI: one track per instrument, for any other program
import { songEvents } from './render.js'; import { TRACKS } from './music/sounds.js';
export function midiOf(p) {
  const PPQ = 96, sr = 48000; const ev = songEvents({ ...p, swing: 0 }, sr); const tick = (f) => Math.max(0, Math.round(((f / sr - 0.05) * p.bpm) / 60 * PPQ)); const vl = (n) => { const b = [n & 127]; while ((n >>= 7)) b.unshift((n & 127) | 128); return b; }; const chunk = (id, d) => [...[...id].map((c) => c.charCodeAt(0)), (d.length >>> 24) & 255, (d.length >>> 16) & 255, (d.length >>> 8) & 255, d.length & 255, ...d]; const us = Math.round(6e7 / p.bpm);
  const list = [[0, 255, 81, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255, 0, 255, 47, 0]]; for (const T of TRACKS) { const ch = T.id === 'drums' ? 9 : TRACKS.indexOf(T) - 1; const mine = ev.events.filter((e) => (T.id === 'drums' ? e.c < 3 : e.c === T.ch)); if (!mine.length) continue; const m = mine.flatMap((e) => [[tick(e.f), 1, 0x90 | ch, e.n, Math.max(1, Math.round(e.v * 127))], [Math.max(tick(e.f) + 1, tick(e.f + e.d)), 0, 0x80 | ch, e.n, 0]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); const name = [...T.name].map((c) => c.charCodeAt(0)); const d = [0, 255, 3, name.length, ...name]; let t = 0; for (const [at, , ...b] of m) { d.push(...vl(at - t), ...b); t = at; } d.push(0, 255, 47, 0); list.push(d); }
  return new Blob([new Uint8Array([...chunk('MThd', [0, 1, 0, list.length, 0, PPQ]), ...list.flatMap((d) => chunk('MTrk', d))])], { type: 'audio/midi' });
}
