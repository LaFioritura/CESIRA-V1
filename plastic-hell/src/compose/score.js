// THE SCORE — the music YOU write (COMPOSE). Pure functions: no audio, no UI, no brain.
//   a score has a key, a tempo, four scenes (A B C D) and an order · a scene has 4 or 8 bars, one chord per bar and seven tracks
//   a note is { t: step from the start of the scene, n: midi, l: length in 16ths (as long as you want), v: velocity }
// The machine helps only when asked: propose() writes one track around what is already on the page, harmonise() finds chords for your melody.
import { MODES, NOTE_NAMES, degreeToMidi } from '../brain/theory.js';
import { answer, voicing, RANGES } from '../brain/writer.js';
import { CHARACTERS, play, songChords } from '../brain/songwriter.js';
import { drumBar } from '../brain/crew.js';
import { hash01 } from '../brain/colour.js';
import { acidIdea, voiceIdea, bassIdea, stabIdea, padIdea, drumIdea } from './ideas.js';
import { vary, lift } from '../brain/develop.js';
import { frenchSong } from './french.js';

export const AG = { kick: 0, snare: 1, hat: 2, bass: 3, acid: 4, riff: 5, stab: 6, atmos: 8, lead: 10 };
export const TRACKS = ['drums', 'bass', 'riff', 'stab', 'lead', 'acid', 'atmos'];
export const TRACK_LABEL = { drums: 'DRUMS', bass: 'BASS', riff: 'RIFF', stab: 'CHORD SYNTH', lead: 'LEAD', acid: 'ACID', atmos: 'PAD' };
export const DRUMS = [[49, 'CRASH', 'hat'], [51, 'RIDE', 'hat'], [46, 'OPEN', 'hat'], [42, 'HAT', 'hat'], [45, 'TOM HI', 'snare'], [41, 'TOM LO', 'snare'], [37, 'RIM', 'snare'], [39, 'CLAP', 'snare'], [38, 'SNARE', 'snare'], [36, 'KICK', 'kick']];
const DRUM_AG = Object.fromEntries(DRUMS.map(([n, , id]) => [n, AG[id]]));
export const SCENES = ['A', 'B', 'C', 'D'];
export const STYLES = ['electro', 'house', 'disco', 'techno', 'garage', 'breaks', 'acid', 'downtempo', 'dark'];
export const KINDS = { tri: ['', [0, 2, 4]], 7: ['7', [0, 2, 4, 6]], 9: ['9', [0, 2, 4, 6, 8]], sus2: ['sus2', [0, 1, 4]], sus4: ['sus4', [0, 3, 4]] };
export const VIEW = { bass: [26, 52], acid: [38, 64], riff: [50, 84], stab: [50, 84], lead: [48, 82], atmos: [36, 74] };
const PART = { A: 'VERSE', B: 'CHORUS', C: 'BRIDGE', D: 'CHORUS' };
const mod = (n, m = 12) => ((n % m) + m) % m; const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function emptyScene(len = 4) { return { len, chords: Array.from({ length: len }, () => ({ deg: 0, kind: 'tri' })), tracks: Object.fromEntries(TRACKS.map((t) => [t, []])) }; }
export function emptyScore(o = {}) { return { v: 1, bpm: Math.round(o.bpm || 118), swing: o.swing || 0, key: { root: o.root ?? 9, mode: o.mode || 'aeolian' }, style: 'electro', slap: true, scenes: Object.fromEntries(SCENES.map((s) => [s, emptyScene()])), order: ['A'], mute: {}, tries: {} }; }
export const isEmpty = (score) => SCENES.every((s) => TRACKS.every((t) => !score.scenes[s].tracks[t].length));
export const inKey = (key, n) => (MODES[key.mode] || MODES.aeolian).some((s) => mod(s + key.root) === mod(n));
export const scaleNotes = (key, lo, hi) => { const out = []; for (let n = lo; n <= hi; n++) if (inKey(key, n)) out.push(n); return out; };
export const nearestInKey = (key, n) => { for (let d = 0; d < 4; d++) { if (inKey(key, n - d)) return n - d; if (inKey(key, n + d)) return n + d; } return n; };
export function chordPitches(key, c) { return (KINDS[c.kind] || KINDS.tri)[1].map((t) => mod(degreeToMidi(key, c.deg + t, 0))); }
export function chordLabel(key, c) { // the names musicians use: Am, F, Csus4…
  const M = MODES[key.mode]; const at = (d) => M[mod(c.deg + d, 7)] + (c.deg + d >= 7 ? 12 : 0) - M[mod(c.deg, 7)]; const k = String(c.kind || 'tri'); const third = k.startsWith('sus') ? '' : at(2) === 3 ? (at(4) === 6 ? 'dim' : 'm') : at(4) === 8 ? 'aug' : ''; const seven = (k === '7' || k === '9') && at(6) === 11 ? 'maj' : '';
  return `${NOTE_NAMES[mod(degreeToMidi(key, c.deg, 0))]}${third}${seven}${(KINDS[k] || KINDS.tri)[0]}`;
}
// a chord as three close voices, near the previous one: that is what makes a progression flow
export function chordNotes(key, c, prev, id = 'stab') { const all = chordPitches(key, c); const pcs = all.length > 4 ? [all[1], all[3], all[4]] : all.length > 3 ? all.slice(1) : all; const [lo, hi] = RANGES[id] || RANGES.stab; return voicing(key, { deg: c.deg, pcs }, prev || null, lo, hi); }
const rootLow = (key, c) => { let n = degreeToMidi(key, c.deg, 2); while (n > 47) n -= 12; while (n < 36) n += 12; return n; };

// ---------------------------------------------------------------- editing
export const sortNotes = (list) => list.slice().sort((a, b) => a.t - b.t || a.n - b.n);
export function addNote(list, note) { return sortNotes([...list.filter((x) => !(x.t === note.t && x.n === note.n)), { t: note.t, n: note.n, l: Math.max(1, note.l || 1), v: +clamp(note.v ?? 0.8, 0.05, 1).toFixed(2), ...(note.h ? { h: note.h } : {}) }]); }
export function setLen(scene, len) { // longer: the scene is repeated, so nothing you wrote is lost and nothing is left empty; shorter: the second half goes
  if (len === scene.len) return scene; if (len > scene.len) { const k = scene.len * 16; return { len, chords: [...scene.chords, ...scene.chords].slice(0, len).map((c) => ({ ...c })), tracks: Object.fromEntries(Object.entries(scene.tracks).map(([t, l]) => [t, [...l, ...l.map((n) => ({ ...n, t: n.t + k }))]])), ...(scene.moves ? { moves: Object.fromEntries(Object.entries(scene.moves).map(([i, l]) => [i, [...l, ...l]])) } : {}), ...(scene.cuts ? { cuts: Object.fromEntries(Object.entries(scene.cuts).flatMap(([b, x]) => [[b, x], [+b + scene.len * 4, x]])) } : {}) }; }
  return { len, chords: scene.chords.slice(0, len), tracks: Object.fromEntries(Object.entries(scene.tracks).map(([t, l]) => [t, l.filter((n) => n.t < len * 16).map((n) => ({ ...n, l: Math.min(n.l, len * 16 - n.t) }))])), ...(scene.moves ? { moves: Object.fromEntries(Object.entries(scene.moves).map(([i, l]) => [i, l.slice(0, len * 16 / STEP)])) } : {}), ...(scene.cuts ? { cuts: Object.fromEntries(Object.entries(scene.cuts).filter(([b]) => +b < len * 4)) } : {}) };
}
export function setKey(score, key) { // the music moves with the key: same shape, new place
  const d = mod(key.root - score.key.root + 5) - 5; const move = (n) => { const i = MODES[score.key.mode].indexOf(mod(n - score.key.root)); const base = n + d; return i < 0 ? base : base - MODES[score.key.mode][i] + MODES[key.mode][i]; };
  return { ...score, key, scenes: Object.fromEntries(Object.entries(score.scenes).map(([s, sc]) => [s, { ...sc, tracks: Object.fromEntries(Object.entries(sc.tracks).map(([t, l]) => [t, t === 'drums' ? l : l.map((n) => ({ ...n, n: move(n.n) }))])) }])) };
}
export function setChord(score, sid, bar, chord) { // held chords written on the page (STABS, PAD) follow the new harmony; melodies stay as you wrote them
  const sc = score.scenes[sid]; const chords = sc.chords.map((c, i) => (i === bar ? chord : c)); return { ...score, scenes: { ...score.scenes, [sid]: { ...sc, chords } } };
}
export function humanise(list, seed = '') { return list.map((n, i) => ({ ...n, v: +clamp((n.t % 4 === 0 ? 0.9 : n.t % 2 === 0 ? 0.76 : 0.6) + (hash01(`${seed}:${i}:${n.t}:${n.n}`) - 0.5) * 0.18, 0.2, 1).toFixed(2) })); }

// ---------------------------------------------------------------- the machine helps
const BEAT = { // x = hit, o = soft hit. Several bars of each: another PROPOSE, another beat
  electro: { k: ['x...x...x...x...', 'x..x..x...x..x..', 'x...x..xx...x...'], s: ['....x.......x...', '....x.......x..o', '....x..o....x...'], h: ['..x...x...x...x.', '', 'x.x.x.x.x.x.x.x.'], o: ['', '..............x.', '..x.......x.....'] },
  house: { k: ['x...x...x...x...'], s: ['....x.......x...', '....x..o....x...'], h: ['o.oxo.oxo.oxo.ox', 'x.o.x.o.x.o.x.o.'], o: ['..x...x...x...x.'] },
  disco: { k: ['x...x...x...x...'], s: ['....x.......x...'], h: ['x.o.x.o.x.o.x.o.', 'xoo.xoo.xoo.xoo.'], o: ['..x...x...x...x.'] },
  techno: { k: ['x...x...x...x...'], s: ['............x...', ''], h: ['..x...x...x...x.', 'oooooooooooooooo'], o: ['', '..........x.....'] },
  garage: { k: ['x.........x.....', 'x.....x...x.....'], s: ['....x.......x...', '....x..o....x.o.'], h: ['..x..ox...x..ox.', 'x.xo..x.x.xo..x.'], o: ['..............x.'] },
  breaks: { k: ['x.x.......xx....', 'x..x......x.....'], s: ['....x..o.o..x..o', '....x....o..x...'], h: ['x.x.x.x.x.x.x.x.'], o: ['..............x.', ''] },
  acid: { k: ['x...x...x...x...'], s: ['....x.......x...', ''], h: ['oooooooooooooooo', '..x...x...x...x.'], o: ['..x...x...x...x.'] },
  downtempo: { k: ['x.........x.....', 'x......x..x.....'], s: ['........x.......', '....x.......x...'], h: ['x...o...x...o...', '..o...o...o...o.'], o: [''] },
  dark: { k: ['x.....x...x.....', '..x...x..x......', 'x..x..x.....x...'], s: ['....x.......x...', '........x.......'], h: ['', 'x....x....x....x', 'x.....x.....x...'], o: ['', '..............x.'] },
};
function beat(style, len, key) {
  const B = BEAT[style] || BEAT.house; const pick = (l, k) => l[Math.floor(hash01(`${key}:${k}`) * l.length)]; const K = pick(B.k, 'k'), Sn = pick(B.s, 's'), H = pick(B.h, 'h'), O = pick(B.o, 'o'); const out = []; const put = (str, n, b, v) => [...str].forEach((c, i) => { if (c !== '.') out.push({ t: b * 16 + i, n, l: 1, v: +(c === 'o' ? v * 0.5 : v).toFixed(2) }); });
  for (let b = 0; b < len; b++) { const last = b === len - 1; put(last ? K.slice(0, 12) + '....' : K, 36, b, 1); put(last ? Sn.slice(0, 12) + 'x.xx' : Sn, 38, b, 0.9); put([...H].map((c, i) => (O[i] === 'x' ? '.' : c)).join(''), 42, b, 0.7); put(O, 46, b, 0.75); } return sortNotes(out);
}
// THE SONGWRITER on the page: every idea (k) is another character with another theme, and the same k in two scenes is the same song.
const POOL = { electro: ['anthem', 'slapfunk', 'organ', 'stomp', 'disco', 'cutup', 'race', 'slow'], house: ['disco', 'anthem', 'slapfunk'], disco: ['disco', 'slapfunk', 'anthem'], techno: ['race', 'organ', 'stomp'], garage: ['cutup', 'slapfunk', 'disco'], breaks: ['cutup', 'stomp', 'slapfunk'], acid: ['race', 'stomp', 'organ'], downtempo: ['slow', 'cutup', 'anthem'], dark: ['iron', 'crypt', 'panic', 'requiem', 'limp', 'vertigo'] };
const idea = (score, k) => { const P = POOL[score.style] || POOL.electro; return { name: P[k % P.length], seedKey: `mine:${k}` }; };
const toList = (bars) => sortNotes(bars.flatMap((b, i) => b.map((n) => ({ t: i * 16 + Math.round(n.s), n: n.n, l: Math.max(1, Math.round(n.l + 0.15)), v: +clamp(n.v, 0.05, 1).toFixed(2) }))));
const toBarList = (list, len) => Array.from({ length: len }, (_, b) => list.filter((n) => n.t >= b * 16 && n.t < (b + 1) * 16).map((n) => ({ s: n.t - b * 16, n: n.n, l: n.l, v: n.v })));
// FRENCH ELECTRO: kick, bass, riff and chords share one skeleton of accents (french.js). One press out of four is still the songwriter of before
const FRENCH = ['drums', 'bass', 'riff', 'stab']; const FIRST = [1, 5, 2]; // the three that were chosen by ear come first
function french(score, sid, track, k) {
  if (score.style !== 'electro' || PART[sid] === 'BRIDGE' || k % 4 === 3 || !FRENCH.includes(track)) return null; const sc = score.scenes[sid]; if (track === 'riff' && ['lead', 'acid'].some((t) => sc.tracks[t].length)) return null; // next to another voice it listens, as before
  const o = { key: score.key, chords: sc.chords.map((c) => ({ deg: c.deg })), L: sc.len, seed: FIRST[k] ?? k + 10, part: PART[sid], again: sid === 'D' ? ':D' : '' }; let x = frenchSong(o); const mine = sc.tracks.drums.filter((n) => n.n === 36 && n.t < 32).map((n) => n.t);
  if (track !== 'drums' && mine.length > 2 && mine.join() !== x.drums.filter((n) => n.n === 36 && n.t < 32).map((n) => n.t).join()) x = frenchSong({ ...o, page: mine });
  if (track !== 'stab') return x[track]; let prev = null; const V = sc.chords.map((c) => (prev = chordNotes(score.key, c, prev))); return sortNotes(x.stab.flatMap((h) => V[h.bar].map((n) => ({ t: h.t, n, l: h.l, v: h.v }))));
}
// one track, written around what is on the page. k = which idea (every PROPOSE is another one)
export function propose(score, sid, track, k = 0) { // two presses out of three are ideas that belong to the instrument (ideas.js), the others come from the songwriter
  const others = ['lead', 'riff', 'acid'].filter((t) => t !== track && score.scenes[sid].tracks[t].length); const only = track === 'atmos' || (others.length && ['lead', 'riff', 'acid'].includes(track)); // here the songwriter has one idea and no more
  const fr = score.style === 'electro' && PART[sid] !== 'BRIDGE' && FRENCH.includes(track) && !(track === 'riff' && others.length); // here the metre comes first: two presses out of three
  return k > 0 && (only || (fr ? k % 3 === 2 : k % 3)) ? own(score, sid, track, k, others[0]) : songIdea(score, sid, track, k);
}
function own(score, sid, track, k, other) {
  const sc = score.scenes[sid]; const L = sc.len; const key = score.key; const o = { key, chords: sc.chords, L, k: k - 1, seed: `idea:${sid}:${track}:${score.style}:${k}`, other: other ? toBarList(sc.tracks[other], L) : null }; const make = { drums: () => drumIdea({ ...o, style: score.style }), bass: () => bassIdea(o), acid: () => (other && k % 3 === 0 ? voiceIdea({ ...o, id: track }) : acidIdea(o)), stab: () => stabIdea({ ...o, chord: (b, prev) => chordNotes(key, sc.chords[b], prev) }), atmos: () => padIdea({ ...o, low: (b) => rootLow(key, sc.chords[b]), pitches: (b) => chordPitches(key, sc.chords[b]) }) }[track];
  if (!make && !other) return songIdea(score, sid, track, k); return sortNotes(make ? make() : voiceIdea({ ...o, id: track }));
}
function songIdea(score, sid, track, k) {
  const fr = french(score, sid, track, k); if (fr) return fr;
  const sc = score.scenes[sid]; const key = score.key; const L = sc.len; const chords = sc.chords.map((c) => ({ deg: c.deg, seventh: c.kind === '7' || c.kind === '9' })); const seedKey = `mine:${sid}:${k}`;
  const me = idea(score, k); const part = PART[sid];
  if (track === 'drums') { // the drummer of that character: two-bar groove, a turn, a fill at the end. Every fourth idea is the plain beat of the style
    if (k % 4 === 3) return beat(score.style, L, seedKey); const kit = ['electro', 'dark'].includes(score.style) ? CHARACTERS[me.name].kit[part === 'CHORUS' ? 'CHORUS' : 'VERSE'] : score.style; const sn = 38; /* a snare: the CLAP lane is yours */
    return sortNotes(Array.from({ length: L }, (_, b) => { const d = drumBar({ seedKey: `${me.seedKey}:${sid}`, genre: kit, part: part === 'CHORUS' ? 'CHORUS' : 'VERSE', occ: 0, bis: b, len: L }); return [...d.kick, ...d.snare.map((n) => ({ ...n, n: sn })), ...d.hat].map((n) => ({ t: b * 16 + n.s, n: n.n, l: Math.max(1, Math.round(n.l)), v: +clamp(n.v, 0.05, 1).toFixed(2) })); }).flat());
  }
  const o = { seedKey, genre: score.style, part, id: track, key, chords }; const voice = ['lead', 'riff', 'acid'].find((t) => sc.tracks[t].length); const M = voice || 'riff'; const w = { ...me, key, chords, hookChords: chords, part, occ: 0, last: false, M, L, main: voice ? toBarList(sc.tracks[voice], L) : null }; /* bass and chords listen to the melody that is on the page */
  if (track === 'bass') return toList(play({ ...w, id: 'bass', role: 'B' }));
  if (track === 'atmos') { let prev = null; const out = []; for (let i = 0; i < L;) { let j = i + 1; while (j < L && sc.chords[j].deg === sc.chords[i].deg && sc.chords[j].kind === sc.chords[i].kind) j++; prev = chordNotes(key, sc.chords[i], prev, 'atmos'); for (const n of new Set([rootLow(key, sc.chords[i]), ...prev])) out.push({ t: i * 16, n, l: (j - i) * 16, v: n < 48 ? 0.5 : 0.6 }); i = j; } return sortNotes(out); } // one long chord until the harmony changes
  if (track === 'stab') { // your chords, with the colour you chose, on the rhythm of the style
    const hits = toBarList(toList(play({ ...w, id: 'stab', role: 'A' })), L); let prev = null; const out = []; hits.forEach((bar, b) => { prev = chordNotes(key, sc.chords[b], prev); for (const s of [...new Set(bar.map((n) => n.s))]) { const h = bar.find((n) => n.s === s); for (const n of prev) out.push({ t: b * 16 + s, n, l: h.l, v: h.v }); } }); return sortNotes(out);
  }
  const other = ['lead', 'riff', 'acid'].find((t) => t !== track && sc.tracks[t].length); // there is already a voice: this one listens and answers
  return toList(other ? answer(o, toBarList(sc.tracks[other], L)) : play({ ...w, id: track, role: 'M', M: track, main: null }));
}
// each scene has its own cast: a verse is thin, the chorus is full, the bridge breathes. It never piles up everything it can.
const CAST = { A: ['drums', 'bass', 'riff'], B: ['drums', 'bass', 'riff', 'stab'], C: ['atmos', 'bass', 'lead'], D: ['drums', 'bass', 'lead', 'stab'] };
export function fillRest(score, sid, k = 0) { let s = score; for (const t of CAST[sid]) { const sc = s.scenes[sid]; if (sc.tracks[t].length) continue; s = { ...s, scenes: { ...s.scenes, [sid]: { ...sc, tracks: { ...sc.tracks, [t]: songIdea(s, sid, t, k) } } } }; } return s; } // one song: everybody takes the same idea
export function proposeChords(score, sid, k = 0) { const me = idea(score, k); const eight = songChords(me.name, score.key.mode, PART[sid], `${me.seedKey}${sid === 'D' ? ':D' : ''}`); const four = new Set(eight.slice(0, 4).map((c) => c.deg)).size > 2 ? eight.slice(0, 4) : [0, 2, 4, 6].map((i) => eight[i]); const M = MODES[score.key.mode]; const L = score.scenes[sid].len; const list = L <= 4 ? four : eight; const colour = hash01(`mine:${sid}:${k}:c`); const dim = (d) => mod(M[(d + 4) % 7] - M[d]) === 6; return Array.from({ length: L }, (_, i) => { const deg = list[i % list.length].deg; return { deg: dim(deg) ? (deg + 5) % 7 : deg, kind: colour > 0.66 ? '7' : colour > 0.5 && i % 4 === 3 ? 'sus4' : 'tri' }; }); }
// chords for a melody you wrote: for every bar the triad that contains most of it (long and strong notes count more), moving when it can
export function harmonise(score, sid) {
  const sc = score.scenes[sid]; const key = score.key; const M = MODES[key.mode]; const src = ['lead', 'riff', 'acid'].map((t) => sc.tracks[t]).find((l) => l.length); if (!src) return null; let prev = -1;
  return sc.chords.map((old, b) => { const w = new Array(12).fill(0); for (const n of src) { const a = Math.max(n.t, b * 16), z = Math.min(n.t + n.l, b * 16 + 16); if (z > a) w[mod(n.n)] += (z - a) * (n.t % 8 === 0 ? 1.6 : n.t % 4 === 0 ? 1.2 : 1); } const tot = w.reduce((x, y) => x + y, 0); if (!tot) { const deg = prev < 0 ? 0 : prev; prev = deg; return { ...old, deg }; }
    let best = 0, top = -1; for (let d = 0; d < 7; d++) { if (mod(M[(d + 4) % 7] - M[d]) === 6) continue; const p = [0, 2, 4].map((t) => mod(degreeToMidi(key, d + t, 0))); const x = (w[p[0]] * 1.15 + w[p[1]] + w[p[2]]) / tot + (d === 0 && (b === 0 || b === sc.len - 1) ? 0.18 : 0) + ([0, 3, 4, 5].includes(d) ? 0.05 : 0) - (d === prev ? 0.06 : 0); if (x > top) { top = x; best = d; } } prev = best; return { deg: best, kind: 'tri' }; });
}

// ---------------------------------------------------------------- your idea, developed
const chordsOf = (sc) => sc.chords.map((c) => ({ deg: c.deg, seventh: false }));
// the same part told again: the first half stays exactly as you wrote it. k = which variation
export function varyTrack(score, sid, track, k = 0) {
  const sc = score.scenes[sid]; const list = sc.tracks[track]; const L = sc.len; if (!list.length) return list;
  if (track === 'drums') { const at = (L - 1) * 16; const F = ['....x.....o.xxxx', '....x..x..x..x..', '........x.x.xxxx', '....x..oo.x.x.xx']; const f = F[Math.floor(hash01(`${sid}:${k}:fill`) * F.length + k) % F.length]; const sn = [39, 38].find((n) => list.some((x) => x.n === n)) || 38; return sortNotes([...list.filter((n) => n.t < at || (n.t < at + 8 && n.n !== sn) || (n.n === 36 && n.t < at + 10)), ...[...f].flatMap((c, i) => (c === '.' ? [] : [{ t: at + i, n: sn, l: 1, v: c === 'o' ? 0.4 : +(0.7 + i * 0.015).toFixed(2) }]))]); } // the beat stays, the last bar becomes a fill
  const [lo, hi] = VIEW[track]; const H = Math.floor(L / 2); const bars = toBarList(list, L); const keep = list.filter((n) => n.t < H * 16); if (keep.length && !bars.slice(H).some((b) => b.length)) for (let i = H; i < L; i++) bars[i] = bars[i - H].map((n) => ({ ...n })); /* nothing written there yet: the idea is said again, and then it changes */
  const make = (q) => vary(bars, { key: score.key, chords: chordsOf(sc), lo, hi, seed: `mine:${sid}:${track}:${k}${q ? `:${q}` : ''}`, depth: 2, tune: ['riff', 'lead', 'acid'].includes(track), ...(track === 'bass' ? { ops: ['pickup', 'breath'] } : {}) });
  const say = JSON.stringify(list.map((n) => [n.t, n.n])); let out = list; for (let q = 0; q < 8; q++) { out = sortNotes([...keep, ...toList(make(q)).filter((n) => n.t >= H * 16).map((n) => ({ ...n, l: Math.min(n.l, L * 16 - n.t) }))]); if (JSON.stringify(out.map((n) => [n.t, n.n])) !== say) break; } return out; // a press always changes something
}
export const voiceOf = (sc) => ['lead', 'riff', 'acid'].find((t) => sc.tracks[t].length) || null;
// a chorus out of the melody of this scene, into another scene: your tune, higher and easier to remember, with its own chords and a full band
export function chorusFrom(score, sid, to, k = 0) {
  const src = score.scenes[sid]; const track = voiceOf(src); if (!track) return null; const L = src.len; const [lo, hi] = VIEW[track]; let s = { ...score, scenes: { ...score.scenes, [to]: { ...emptyScene(L), chords: proposeChords(score, to, k) } } }; s.scenes[to].chords = Array.from({ length: L }, (_, i) => s.scenes[to].chords[i % s.scenes[to].chords.length] || { deg: 0, kind: 'tri' });
  const up = toList(lift(toBarList(src.tracks[track], L), { key: score.key, chords: chordsOf(s.scenes[to]), lo, hi: Math.min(hi, 81) })).map((n) => ({ ...n, l: Math.min(n.l, L * 16 - n.t) })); const put = (t, l) => { s = { ...s, scenes: { ...s.scenes, [to]: { ...s.scenes[to], tracks: { ...s.scenes[to].tracks, [t]: l } } } }; }; put(track, up);
  for (const t of ['drums', 'bass', 'stab']) put(t, songIdea(s, to, t, k)); return s;
}

// ---------------------------------------------------------------- MOVEMENT: a line drawn with the finger, one point every half beat. 0..1, null = not used
export const STEP = 2;
export const LANES = { cut: ['FILTER', 'this sound: down is dark, up is bright'], filter: ['FILTER · ALL', 'the whole mix: down takes the highs away, up takes the lows away'], dirt: ['DIRT · ALL', 'more distortion on the whole mix'], echo: ['ECHO · ALL', 'more echo on the whole mix'] };
export const REST = { cut: 0.5, filter: 0.5, dirt: 0, echo: 0 }; // where a lane changes nothing
export const laneId = (kind, track) => (kind === 'cut' ? `cut.${track}` : kind);
const laneKind = (id) => id.split('.')[0];
const laneKey = (id) => (id.startsWith('cut.') ? `${id.slice(4)}.acut` : { filter: 'auto.filter', dirt: 'auto.drive', echo: 'auto.delay' }[id]);
const laneValue = (id, x) => +({ cut: (v) => (v - 0.5) * 0.9, filter: (v) => { const y = (v - 0.5) * 2; return Math.abs(y) < 0.05 ? 0 : y * 0.7; }, dirt: (v) => v * 0.7, echo: (v) => 0.1 + v * 0.9 }[laneKind(id)](x)).toFixed(3);
export const laneOf = (sc, id) => (sc.moves && sc.moves[id]) || null;
export function setLane(sc, id, list) { const moves = { ...(sc.moves || {}) }; const flat = !list || list.every((v) => Math.abs(v - REST[laneKind(id)]) < 0.02); if (flat) delete moves[id]; else moves[id] = list; const out = { ...sc, moves }; if (!Object.keys(moves).length) delete out.moves; return out; }
export const blankLane = (id, len) => new Array(len * 16 / STEP).fill(REST[laneKind(id)]);
export const laneKeys = (score) => [...new Set(SCENES.flatMap((s) => Object.keys(score.scenes[s].moves || {})))].map((id) => [laneKey(id), laneValue(id, REST[laneKind(id)])]);
function laneAuto(sc, b, keys) {
  const out = []; if (!keys.length) return out; const used = new Map(Object.entries(sc.moves || {}).map(([id, l]) => [laneKey(id), [id, l]])); const n = 16 / STEP;
  for (const [key, rest] of keys) { const u = used.get(key); if (!u) { out.push({ s: 0, key, to: rest, dur: 0 }); continue; } const [id, l] = u; const at = (i) => laneValue(id, l[b * n + i] ?? REST[laneKind(id)]); let was = at(0); out.push({ s: 0, key, to: was, dur: 0 }); for (let i = 1; i < n; i++) { const v = at(i); if (v !== was) out.push({ s: (i - 1) * STEP, key, to: v, dur: STEP }); was = v; } }
  return out;
}
// ---------------------------------------------------------------- CUTS: where the music jumps, beat by beat. Drums go on under SLICE, STICK and ROLL
export const CUTS = { slice: ['SLICE', 'the start of the bar comes back here'], roll: ['ROLL', 'the first hit of this beat, four times'], stick: ['STICK', 'the whole mix gets stuck'], stop: ['STOP', 'silence for one beat'] };
export function setCut(sc, beat, kind) { const cuts = { ...(sc.cuts || {}) }; if (!kind || cuts[beat] === kind) delete cuts[beat]; else cuts[beat] = kind; const out = { ...sc, cuts }; if (!Object.keys(cuts).length) delete out.cuts; return out; }
export function proposeCuts(sc, k = 0) { const L = sc.len; const sets = [{ 7: 'slice', 15: 'stick' }, { 3: 'slice', 7: 'roll', 14: 'slice', 15: 'stop' }, { 7: 'stop', 11: 'slice', 15: 'roll' }, { 6: 'slice', 7: 'slice', 15: 'stick' }]; const p = sets[k % sets.length]; const cuts = {}; for (let q = 0; q < L * 4; q += 16) for (const [b, x] of Object.entries(p)) cuts[q + +b] = x; return { ...sc, cuts }; }
function cutBar(notes, auto, cuts, b) {
  for (let q = 0; q < 4; q++) { const kind = cuts[b * 4 + q]; if (!kind) continue; const a = q * 4, z = a + 4; if (kind === 'stick') { auto.push({ s: a, key: 'fx.stutter', to: 2, dur: 0 }, { s: z - 0.05, key: 'fx.stutter', to: 0, dur: 0 }); continue; }
    const drum = (n) => n.ag < 3; const src = notes.filter((n) => !drum(n)); const from = kind === 'slice' ? (a ? 0 : 8) : a; const len = kind === 'slice' ? 4 : 1; let grab = src.filter((n) => n.s >= from && n.s < from + len); if (kind === 'roll' && !grab.length) { const f = src.filter((n) => n.s >= a && n.s < z); const m = Math.min(...f.map((n) => n.s)); grab = f.filter((n) => n.s === m).map((n) => ({ ...n, s: a })); }
    if (kind !== 'stop' && !grab.length) continue;
    notes = notes.flatMap((n) => { const mine = kind === 'stop' || !drum(n); if (!mine) return [n]; if (n.s >= a && n.s < z) return []; return n.s < a && n.s + n.l > a ? [{ ...n, l: Math.max(0.5, a - n.s) }] : [n]; });
    if (kind === 'slice') notes.push(...grab.map((n) => ({ ...n, s: n.s - from + a, l: Math.min(n.l, z - (n.s - from + a)) }))); if (kind === 'roll') for (let i = 0; i < 4; i++) notes.push(...grab.map((n) => ({ ...n, s: a + i, l: 0.7, v: +clamp(n.v * (0.8 + i * 0.07), 0.05, 1).toFixed(2) }))); }
  return notes;
}

// ---------------------------------------------------------------- THE INSTRUMENTS OF THE RACK
// a drum has its own tuning, length and dirt (0.5 = as designed) · a bass note can say which hand plays it
export const PAD_KNOBS = ['tune', 'decay', 'drive'];
export function setPad(score, n, key, v) { const kit = { ...(score.kit || {}) }; const p = { ...(kit[n] || {}), [key]: +clamp(v, 0, 1).toFixed(3) }; if (Math.abs(p[key] - 0.5) < 0.01) delete p[key]; if (Object.keys(p).length) kit[n] = p; else delete kit[n]; const out = { ...score, kit }; if (!Object.keys(kit).length) delete out.kit; return out; }
export const padOf = (score, n) => { const p = score.kit && score.kit[n]; return p ? PAD_KNOBS.map((k) => +((p[k] ?? 0.5) - 0.5).toFixed(3)) : null; };
export const HANDS = [[1, 'FINGER', 'the string is plucked: round'], [2, 'SLAP', 'the string is hit by the thumb'], [3, 'MUTE', 'a dead note: only the knock of the string']];
export const handOf = (score, n) => n.h || (score.slap ? 2 : 1);
const played = (score, n) => { const h = handOf(score, n); return h === 3 ? { x: 1, l: 0.35, v: +(n.v * 0.7).toFixed(3) } : h === 2 ? { x: 1 } : {}; };
// ACID: one note at a time. Each step has a note, an accent and a slide into the next one
export const ACCENT = 0.9; export const slides = (list, i) => !!list[i + 1] && list[i].t + list[i].l > list[i + 1].t;
export function toggleSlide(list, t) { const i = list.findIndex((n) => n.t === t); if (i < 0 || !list[i + 1]) return list; const gap = list[i + 1].t - t; return list.map((n, k) => (k === i ? { ...n, l: slides(list, i) ? Math.max(1, Math.min(2, gap)) : gap + 1 } : n)); }
export const toggleAccent = (list, t) => list.map((n) => (n.t === t ? { ...n, v: n.v > ACCENT ? 0.7 : 1 } : n));
// a chord from the pads: WHOLE at once, BROKEN one note after the other, STAB short
export const SHAPES = [['whole', 'WHOLE', 'all the notes together'], ['broken', 'BROKEN', 'one note after the other'], ['stab', 'STAB', 'together, as short as possible']];
export function chordShape(notes, shape, t, l, v, end) { return notes.map((n, i) => { const at = shape === 'broken' ? t + i * Math.max(1, Math.floor(l / 8)) : t; return at < end ? { t: at, n, l: Math.max(1, Math.min(shape === 'stab' ? 1 : t + l - at, end - at)), v } : null; }).filter(Boolean); }

// ---------------------------------------------------------------- playing it
export function sceneBars(score, sid) {
  const sc = score.scenes[sid]; const bars = Array.from({ length: sc.len }, (_, b) => ({ bpm: score.bpm, swing: score.swing, notes: [], auto: [], chord: chordLabel(score.key, sc.chords[b]), section: { type: 'ARR', barInSection: b, len: sc.len, scene: sid } }));
  for (const t of TRACKS) { if (score.mute[t]) continue; for (const n of sc.tracks[t]) { const b = Math.floor(n.t / 16); if (b >= sc.len) continue; bars[b].notes.push({ ag: t === 'drums' ? DRUM_AG[n.n] ?? 1 : AG[t], s: n.t - b * 16, n: n.n, v: n.v, l: n.l, a: t === 'acid' && n.v > 0.9 ? 1 : 0, sl: t === 'acid' && sc.tracks.acid.some((x) => x.t < n.t && x.t + x.l > n.t) ? 1 : 0, /* ACID: a note that runs into the next one slides */ ...(t === 'bass' ? played(score, n) : {}), ...(t === 'drums' && padOf(score, n.n) ? { k: padOf(score, n.n) } : {}) }); } }
  const keys = laneKeys(score); if (keys.length || sc.cuts) bars.forEach((x, b) => { x.auto = laneAuto(sc, b, keys); if (sc.cuts) x.notes = cutBar(x.notes, x.auto, sc.cuts, b); x.auto.sort((p, q) => p.s - q.s); }); return bars;
}
export const songBars = (score) => (score.order.length ? score.order : ['A']).flatMap((s, i) => sceneBars(score, s).map((b) => ({ ...b, section: { ...b.section, at: i } })));

// ---------------------------------------------------------------- a song of the machine becomes a page you can edit
// plans = consecutive bars of the brain: { part, prog chord, notes, start of section }
export function fromMachine(plans, info) {
  const score = emptyScore({ bpm: info.bpm, swing: info.swing, root: info.key.root, mode: info.key.mode }); score.style = STYLES.includes(info.style) ? info.style : 'electro'; const BACK = Object.fromEntries(Object.entries(AG).map(([k, v]) => [v, k])); const secs = []; for (const p of plans) { const l = secs[secs.length - 1]; if (l && l.id === p.id) l.bars.push(p); else secs.push({ id: p.id, part: p.part, bars: [p] }); }
  const kind = (p) => (p === 'VERSE' ? 'A' : p === 'CHORUS' ? 'B' : p === 'BRIDGE' ? 'C' : 'D'); const done = {}; score.order = []; let slaps = 0, basses = 0;
  for (const s of secs) { const sid = kind(s.part); if (s.bars.length < 4) continue; for (let k = 0; k < Math.max(1, Math.floor(s.bars.length / 8)); k++) score.order.push(sid); if (done[sid]) continue; done[sid] = true;
    const len = s.bars.length >= 8 ? 8 : 4; let at = 0, top = -1; for (let i = 0; i + len <= s.bars.length; i += 4) { const x = s.bars.slice(i, i + len).reduce((t, b) => t + b.notes.length, 0); if (x > top) { top = x; at = i; } } // the fullest passage of that part
    const sc = emptyScene(len); s.bars.slice(at, at + len).forEach((b, i) => { sc.chords[i] = { deg: b.chord.deg, kind: b.chord.seventh ? '7' : 'tri' }; for (const n of b.notes) { const id = BACK[n.ag]; if (!id) continue; const t = ['kick', 'snare', 'hat'].includes(id) ? 'drums' : id; if (t === 'drums' && DRUM_AG[n.n] === undefined) continue; if (t === 'bass') { basses++; if (n.x === 1) slaps++; } const st = Math.min(15, Math.round(n.s)); sc.tracks[t] = addNote(sc.tracks[t], { t: i * 16 + st, n: n.n, l: Math.max(1, Math.round(n.l || 1)), v: n.v }); } }); score.scenes[sid] = sc; }
  if (!score.order.length) score.order = ['A']; score.slap = slaps > basses / 2; return score;
}
export function clean(o) { // a score read from a file or from an old session: whatever is wrong is repaired, never trusted
  if (!o || typeof o !== 'object' || !o.scenes) return null; const e = emptyScore(o.key ? { root: +o.key.root || 0, mode: MODES[o.key.mode] ? o.key.mode : 'aeolian', bpm: clamp(+o.bpm || 118, 60, 190), swing: clamp(+o.swing || 0, 0, 0.4) } : {}); e.style = STYLES.includes(o.style) ? o.style : 'electro'; e.slap = !!o.slap; e.mute = { ...(o.mute || {}) }; e.tries = { ...(o.tries || {}) }; for (const [n, p] of Object.entries(o.kit || {})) if (DRUM_AG[n] !== undefined && p) for (const k of PAD_KNOBS) if (Number.isFinite(p[k])) { const q = setPad(e, n, k, p[k]); if (q.kit) e.kit = q.kit; }
  for (const s of SCENES) { const x = o.scenes[s]; if (!x) continue; const len = x.len === 8 ? 8 : 4; const sc = emptyScene(len); sc.chords = sc.chords.map((c, i) => { const y = (x.chords || [])[i]; return y ? { deg: mod(+y.deg || 0, 7), kind: KINDS[y.kind] ? String(y.kind) : 'tri' } : c; }); for (const t of TRACKS) sc.tracks[t] = sortNotes(((x.tracks || {})[t] || []).filter((n) => n && Number.isFinite(n.t) && Number.isFinite(n.n) && n.t >= 0 && n.t < len * 16).slice(0, 2000).map((n) => ({ t: Math.round(n.t), n: clamp(Math.round(n.n), 12, 108), l: clamp(Math.round(n.l) || 1, 1, 128), v: clamp(+n.v || 0.8, 0.05, 1), ...(t === 'bass' && [1, 2, 3].includes(n.h) ? { h: n.h } : {}) })));
    for (const [id, l] of Object.entries(x.moves || {})) { if (!laneKey(id) || (id.startsWith('cut.') ? !VIEW[id.slice(4)] : !LANES[id]) || !Array.isArray(l)) continue; const all = blankLane(id, len).map((d, i) => (Number.isFinite(l[i]) ? +clamp(l[i], 0, 1).toFixed(2) : d)); Object.assign(sc, setLane(sc, id, all)); }
    const cuts = Object.entries(x.cuts || {}).filter(([b, k]) => CUTS[k] && Number.isInteger(+b) && +b >= 0 && +b < len * 4); if (cuts.length) sc.cuts = Object.fromEntries(cuts); e.scenes[s] = sc; }
  e.order = (Array.isArray(o.order) ? o.order : ['A']).filter((s) => SCENES.includes(s)).slice(0, 64); if (!e.order.length) e.order = ['A']; return e;
}
