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
// 24 bits: what a studio asks for
export function wav24([L, R], rate) { const n = L.length, b = new ArrayBuffer(44 + n * 6), v = new DataView(b); header(v, n * 6, rate, 2); v.setUint32(28, rate * 6, true); v.setUint16(32, 6, true); v.setUint16(34, 24, true); let o = 44; for (let i = 0; i < n; i++) for (const c of [L, R]) { const s = Math.round(Math.max(-1, Math.min(1, c[i])) * 8388607); v.setUint8(o, s & 255); v.setUint8(o + 1, (s >> 8) & 255); v.setUint8(o + 2, (s >> 16) & 255); o += 3; } return new Blob([b], { type: 'audio/wav' }); }
export function wav16([L, R], rate) { const d = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { d[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; d[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; } return wavFromInt16Chunks([d], rate, 2); }
export function mp3([L, R], rate, kbps, onStep) { return new Promise((ok, no) => { const w = new Worker(new URL('./mp3.worker.js', import.meta.url), { type: 'module' }); w.onmessage = ({ data: d }) => { if (d.blob) { w.terminate(); ok(d.blob); } else if (d.error) { w.terminate(); no(new Error(d.error)); } else onStep?.(d.at); }; w.onerror = (e) => { w.terminate(); no(new Error(e.message || 'mp3')); }; w.postMessage({ L, R, rate, kbps }); }); }
// several files in one, not compressed (sound does not compress)
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export async function zipOf(files) { const parts = [], dir = []; let at = 0; for (const [name, blob] of files) { const d = new Uint8Array(await blob.arrayBuffer()); let c = ~0; for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); c = ~c >>> 0; const nm = new TextEncoder().encode(name); const head = (sig, central) => { const b = new Uint8Array((central ? 46 : 30) + nm.length), v = new DataView(b.buffer); v.setUint32(0, sig, true); let o = 4; if (central) { v.setUint16(o, 20, true); o += 2; } v.setUint16(o, 20, true); v.setUint16(o + 8, 0x21, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, d.length, true); v.setUint32(o + 18, d.length, true); v.setUint16(o + 22, nm.length, true); if (central) v.setUint32(42, at, true); b.set(nm, central ? 46 : 30); return b; }; dir.push(head(0x02014b50, true)); const h = head(0x04034b50, false); parts.push(h, d); at += h.length + d.length; } const size = dir.reduce((s, x) => s + x.length, 0); const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, dir.length, true); e.setUint16(10, dir.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true); return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' }); }
