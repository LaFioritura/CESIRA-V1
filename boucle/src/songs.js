// MY SONGS: every page is a song with its own name, and it is kept by itself. The song on the page also lives in localStorage, as before: if this shelf cannot be opened, nothing is lost.
import { newId, songBars, loopBars, DRUMS } from './music/model.js'; import { TRACKS } from './music/sounds.js'; import { NOTE_NAMES } from './music/theory.js';
const A = ['VELOURS', 'BÉTON', 'NÉON', 'ACIER', 'MINUIT', 'CUIR', 'VERRE', 'ORAGE', 'ASPHALTE', 'MIRAGE', 'CHROME', 'SATIN', 'TUNNEL', 'GRENAT', 'MIROIR', 'MÉTAL', 'SOLEIL', 'PARKING', 'MOTEUR', 'VERTIGE'], B = ['NOIR', 'BRÛLÉ', 'FROID', 'ROUGE', 'FANTÔME', 'NU', 'SECRET', 'PERDU', 'VIOLENT', 'SAUVAGE', 'LENT', 'CASSÉ', 'PÂLE', 'PROFOND', 'AVEUGLE'];
const one = (l) => l[Math.floor(Math.random() * l.length)];
export function nameFor(used = []) { let t = ''; for (let i = 0; i < 40; i++) { t = `${one(A)} ${one(B)}`; if (!used.includes(t)) return t; } return again(t, used); }
export function again(t, used) { const r = t.replace(/ \d+$/, ''); for (let n = 2; ; n++) if (!used.includes(`${r} ${n}`)) return `${r} ${n}`; }
export const named = (p, used) => (p.id && p.title ? p : { ...p, id: p.id || newId(), title: p.title || nameFor(used) });
export const filled = (p) => !!p && (Object.keys(p.loop.clips).length > 0 || p.parts.length > 0 || Object.values(p.shelf).some((l) => l.length > 0));
// what the list shows, without opening the song. art = its first two bars: [instrument, step, height, length]
export function cardOf(p, at = Date.now()) {
  const loops = [p.loop, ...p.parts.map((x) => x.loop)]; const loop = Object.keys(p.loop.clips).length ? p.loop : loops.reduce((a, b) => (Object.keys(b.clips).length > Object.keys(a.clips).length ? b : a)); const art = [];
  TRACKS.forEach((T, i) => { const c = loop.clips[T.id]; if (!c || !c.notes.length) return; const H = T.id === 'drums' ? DRUMS.map((d) => d[0]) : null; const y = (n) => (H ? 9 - H.indexOf(n) : n); const ys = c.notes.map((n) => y(n.n)); const lo = Math.min(...ys), hi = Math.max(...ys); const E = c.len * 16; for (let o = 0; o < 32; o += E) for (const n of c.notes) if (n.t + o < 32) art.push([i, n.t + o, +(hi === lo ? 0.5 : (y(n.n) - lo) / (hi - lo)).toFixed(2), Math.min(n.l, 32 - n.t - o)]); });
  const bars = p.song.length ? songBars(p) : loopBars(loop); return { id: p.id, title: p.title, at, bpm: p.bpm, key: `${NOTE_NAMES[p.key.root]}`, mode: p.key.mode, secs: Math.round((bars * 240) / p.bpm), song: p.song.length > 0, art: art.slice(0, 260) };
}
const done = (q) => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
export class Songs {
  db() { return (this.d ??= new Promise((ok, no) => { const q = indexedDB.open('boucle-songs', 1); q.onupgradeneeded = () => { q.result.createObjectStore('songs', { keyPath: 'id' }); q.result.createObjectStore('cards', { keyPath: 'id' }); }; q.onsuccess = () => { const d = q.result; d.onversionchange = () => d.close(); d.onclose = () => { this.d = null; }; ok(d); }; q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked')); }).catch((e) => { this.d = null; throw e; })); }
  async put(p, card) { const d = await this.db(); return new Promise((ok, no) => { const t = d.transaction(['songs', 'cards'], 'readwrite'); t.objectStore('songs').put(p); t.objectStore('cards').put(card); t.oncomplete = () => ok(card); t.onerror = t.onabort = () => no(t.error); }); } // both or neither
  async get(id) { return done((await this.db()).transaction('songs').objectStore('songs').get(id)); }
  async all() { return done((await this.db()).transaction('songs').objectStore('songs').getAll()); }
  async cards() { return done((await this.db()).transaction('cards').objectStore('cards').getAll()); }
  async drop(id) { const d = await this.db(); return new Promise((ok, no) => { const t = d.transaction(['songs', 'cards'], 'readwrite'); t.objectStore('songs').delete(id); t.objectStore('cards').delete(id); t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); }); }
}
