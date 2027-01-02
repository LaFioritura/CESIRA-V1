// Sounds are built here, away from the page and from the audio. Once built they stay on this device (IndexedDB), until the recipes change.
import { forge, nameOf } from './forge.js';
const V = self.location.pathname; const KEEP = import.meta.env.PROD; let db = null;
const ask = (q) => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const opening = !KEEP ? Promise.resolve() : (async () => { const q = indexedDB.open('boucle-sounds', 1); q.onupgradeneeded = () => q.result.createObjectStore('banks'); db = await ask(q); const keys = await ask(db.transaction('banks').objectStore('banks').getAllKeys()); const old = keys.filter((k) => !String(k).startsWith(`${V}:`)); if (old.length) { const s = db.transaction('banks', 'readwrite').objectStore('banks'); for (const k of old) s.delete(k); } })().catch(() => { db = null; }); // a private window has no memory: then they are built every time
onmessage = async ({ data: { id, only } }) => {
  await opening; let b = null; const key = `${V}:${id}`; try { if (db) { if (only && (await ask(db.transaction('banks').objectStore('banks').count(key)))) return postMessage({ id }); if (!only) b = await ask(db.transaction('banks').objectStore('banks').get(key)); } else if (only) return postMessage({ id }); } catch { b = null; }
  try { if (!b) { b = forge(nameOf[id]); try { if (db) db.transaction('banks', 'readwrite').objectStore('banks').put(b, key).onerror = (e) => { e.preventDefault(); e.stopPropagation(); }; } catch { /* no room: it still plays */ } } if (only) postMessage({ id }); else postMessage({ id, bank: b }, b.zones.flatMap((z) => [z.l.buffer, z.r.buffer])); } catch (x) { postMessage({ id, error: String(x) }); }
};
