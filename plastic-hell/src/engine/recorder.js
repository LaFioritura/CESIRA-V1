// STREAMING RECORDER — long sessions without RAM accumulation.
// The worklet posts Int16 interleaved chunks; we append them immediately to a file in the browser's
// Origin Private File System (OPFS). If OPFS is unavailable we fall back to IndexedDB chunks.
// Only a small write queue and a waveform overview (min/max per block) stay in memory.
const HEADER = 44;

function wavHeader(dataBytes, sr, ch = 2) {
  const b = new ArrayBuffer(HEADER); const v = new DataView(b);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + dataBytes, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, dataBytes, true);
  return new Uint8Array(b);
}

export class StreamRecorder {
  constructor(sr) { this.sr = sr; this.active = false; this.bytes = 0; this.queue = Promise.resolve(); this.pendingWrites = 0; this.maxPending = 0; this.errors = []; this.peaks = []; this.mode = null; }

  async start() {
    this.bytes = 0; this.peaks = []; this.errors = []; this.maxPending = 0; this.name = `plastic-hell-live-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.wav`;
    try {
      const root = await navigator.storage.getDirectory();
      await this.cleanup(root);
      this.handle = await root.getFileHandle(this.name, { create: true });
      this.writable = await this.handle.createWritable();
      await this.writable.write(wavHeader(0, this.sr)); // placeholder, patched at stop
      this.mode = 'opfs';
    } catch (e) {
      this.errors.push('OPFS unavailable: ' + e.message);
      this.db = await openDb(); this.recId = Date.now(); this.seq = 0; this.mode = 'idb';
    }
    this.active = true;
    return this.mode;
  }

  write(int16) {
    if (!this.active) return;
    // waveform overview: one min/max pair per 2048 frames (bounded: ~85 KB per hour)
    for (let i = 0; i < int16.length; i += 4096) { let lo = 0, hi = 0; for (let j = i; j < Math.min(int16.length, i + 4096); j += 2) { const s = int16[j]; if (s < lo) lo = s; if (s > hi) hi = s; } this.peaks.push(lo / 32768, hi / 32768); }
    this.bytes += int16.byteLength; this.pendingWrites++; this.maxPending = Math.max(this.maxPending, this.pendingWrites);
    const data = int16;
    this.queue = this.queue.then(async () => {
      try {
        if (this.mode === 'opfs') await this.writable.write(data);
        else await idbPut(this.db, [this.recId, this.seq++], new Blob([data]));
      } catch (e) { this.errors.push(e.message); }
      this.pendingWrites--;
    });
  }

  // finalize: flush the queue, patch the header with the true size, return a disk-backed File/Blob
  async stop() {
    if (!this.active) return null; this.active = false;
    await this.queue;
    if (this.mode === 'opfs') {
      try {
        await this.writable.write({ type: 'write', position: 0, data: wavHeader(this.bytes, this.sr) });
        await this.writable.close();
        const file = await this.handle.getFile();
        return { blob: file, name: this.name, bytes: this.bytes, seconds: this.bytes / 4 / this.sr, mode: 'opfs', errors: this.errors, maxPending: this.maxPending };
      } catch (e) { this.errors.push('finalize: ' + e.message); try { await this.writable.close(); } catch {} const file = await this.handle.getFile(); return { blob: file, name: this.name, bytes: this.bytes, seconds: this.bytes / 4 / this.sr, mode: 'opfs-recovered', errors: this.errors }; }
    }
    const parts = await idbAll(this.db, this.recId);
    const blob = new Blob([wavHeader(this.bytes, this.sr), ...parts], { type: 'audio/wav' });
    return { blob, name: this.name, bytes: this.bytes, seconds: this.bytes / 4 / this.sr, mode: 'idb', errors: this.errors, maxPending: this.maxPending };
  }

  async cleanup(root) { // keep only the 3 most recent recordings in OPFS
    try { const names = []; for await (const [n] of root.entries()) if (n.startsWith('plastic-hell-live-')) names.push(n); names.sort(); for (const n of names.slice(0, Math.max(0, names.length - 3))) await root.removeEntry(n); } catch {}
  }

  // a byte-range slice of the recording → a trimmed WAV (no full read into RAM)
  static trim(file, sr, startSec, endSec) {
    const a = HEADER + Math.floor(startSec * sr) * 4, b = HEADER + Math.floor(endSec * sr) * 4;
    const body = file.slice(Math.max(HEADER, a), Math.min(file.size, b));
    return new Blob([wavHeader(body.size, sr), body], { type: 'audio/wav' });
  }
}

function openDb() { return new Promise((res, rej) => { const r = indexedDB.open('plastic-hell-rec', 1); r.onupgradeneeded = () => r.result.createObjectStore('chunks'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function idbPut(db, key, val) { return new Promise((res, rej) => { const t = db.transaction('chunks', 'readwrite'); t.objectStore('chunks').put(val, key); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
function idbAll(db, id) { return new Promise((res, rej) => { const t = db.transaction('chunks', 'readonly'); const r = t.objectStore('chunks').getAll(IDBKeyRange.bound([id, 0], [id, Infinity])); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
