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
