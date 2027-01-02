// THE SONGWRITER — a song, not a row of patterns (SONGWRITER: ON, STYLE: FRENCH ELECTRO, and COMPOSE).
//   1. every song has a CHARACTER: its own tempo, chords, drums, bass, kind of tune, sounds and form. Eight songs pass before one comes back
//   2. every song has ONE THEME of two bars, and everything is made of it: the intro hints at it, the verse answers with its first
//      notes, the pre-chorus climbs with them, the bridge sings it slowly, the chorus says it whole
//   3. the chorus is one sentence of sixteen bars: said, said again, broken up and pushed to its highest note, landed
//   4. the parts listen: the chords play where the theme rests, the bass leans on it or drives under it, a second line moves in long notes
// Pure functions of (seed, song, part): no random stream, so a song that comes back is the same song.
import { Rng, clamp } from './rng.js';
import { hash01 } from './colour.js';
import { chordPcs, degreeToMidi, MODES } from './theory.js';
import { voicing, bassCell, RANGES } from './writer.js';
import { thirds } from './develop.js';
import { SHADOWS, lightAt, isDark, darkOf, darkChords, darkness, playDark } from './shadows.js';

const mod12 = (n) => ((n % 12) + 12) % 12; const r3 = (x) => +x.toFixed(3);
const rngOf = (key) => new Rng(Math.floor(hash01(key) * 4294967295) + 1);
const cells = (t) => t.trim().split(/\s+/).map((x) => { const [s, l] = x.split(':'); return [+s, +(l || 1)]; });
const two = (...a) => a.map((t) => t.split('|').map(cells));

// theme = two bars, step:length · verse / chorus bass = two bars, the tokens of writer.js · comp = where the chords fall
// kit = whose drummer plays · hold = how much of a note is held · leap = how wide the theme opens · penta = five notes only
export const CHARACTERS = {
  anthem: { label: 'ANTHEM', bpm: [116, 122], modes: ['aeolian'], hook: ['stab', 'riff'], kit: { VERSE: 'electro', CHORUS: 'electro' }, hold: 0.9, leap: 4, slap: 0.2,
    theme: two('0:3 3:3 6:4 12:2 14:2|0:6 8:4', '0:4 6:2 8:4 12:4|2:2 4:6', '3:3 6:2 8:6|0:3 3:3 6:6', '0:6 6:2 8:3 11:5|0:8 12:2'),
    verse: ['0R/2 2R 4R/2 6R 8R/2 10R 12R/2 14O|0R/2 2R 4R/2 6R 8R/2 10F 12O/2 14N/2', '0R/3 4R 6R/2 10R/2 13r|0R/3 4R 6O/2 10F/2 12S/2 14N/2'],
    chorus: ['0R 2R 4R 6R 8R 10R 12R 14O|0R 2R 4R 6R 8R 10F 12O 14N'], comp: ['2 5', '4 12', '3 6 11', '7 10 14'],
    prog: { VERSE: [[0, 0, 5, 5, 3, 3, 4, 4], [0, 0, 2, 2, 5, 5, 6, 6]], CHORUS: [[5, 6, 0, 0, 5, 6, 2, 4], [0, 5, 2, 6, 0, 5, 3, 4], [5, 2, 6, 0, 5, 2, 3, 4]], BRIDGE: [[3, 3, 0, 0, 5, 5, 6, 6]] },
    forms: [[['INTRO', 8], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['BRIDGE', 8], ['CHORUS', 16], ['OUTRO', 8]]] },
  slapfunk: { label: 'SLAP FUNK', bpm: [110, 118], modes: ['dorian', 'aeolian'], hook: ['riff'], kit: { VERSE: 'house', CHORUS: 'disco' }, hold: 0.55, leap: 3, slap: 1, penta: true,
    theme: two('0:1 2:1 3:2 6:2 10:1 11:2|0:1 2:1 3:3', '2:1 3:2 6:1 7:2 11:1 12:2|2:1 3:2 6:3', '0:2 3:1 4:2 7:1 8:2|3:1 4:2 7:1 8:4', '3:1 4:1 6:2 11:1 12:1 14:2|3:1 4:1 6:4'),
    verse: ['0R 1r 3O 4R 6R 7r 10O 11R 14S/2|0R 1r 3O 4R 6F 8T 10F 11O 14N', '0R/2 3r 4O 6R/2 8r 11O 12R 14S|0R/2 3r 4O 6R 8F 10S 11O 13F 14N', '0R 2r 3R 6O 7r 8R/2 11R 12O 14r|0R 2r 3R 6O 8F 9r 10S 12O 13S 14F'],
    chorus: ['0R 2O 3r 4R 6O 8R 10O 11r 12R 14O|0R 2O 3r 4R 6O 8F 10O 12S 14N', '0R 1r 3O 4R 6R 7r 8R 10O 11R 14F|0R 1r 3O 4R 6O 8F 10T 11F 12O 14N'], comp: ['4 7', '2 10', '6 14', '4 11 14'],
    prog: { VERSE: [[0, 0, 0, 0, 3, 3, 0, 0], [0, 0, 3, 3, 0, 0, 5, 6]], CHORUS: [[0, 3, 0, 3, 5, 6, 0, 0], [3, 3, 0, 0, 5, 6, 0, 4], [0, 6, 3, 5, 0, 6, 3, 4]], BRIDGE: [[5, 5, 4, 4, 3, 3, 4, 4]] },
    forms: [[['INTRO', 8], ['VERSE', 16], ['CHORUS', 16], ['VERSE', 16], ['CHORUS', 16], ['BRIDGE', 8], ['VERSE', 8], ['CHORUS', 16], ['OUTRO', 8]]] },
  organ: { label: 'ORGAN DRAMA', bpm: [118, 126], modes: ['harmonic'], hook: ['riff', 'stab'], kit: { VERSE: 'techno', CHORUS: 'electro' }, hold: 0.95, leap: 5, slap: 0.1, arp: true,
    theme: two('0:4 4:4 8:4 12:4|0:6 6:2 8:8', '0:6 6:2 8:4 12:4|0:4 4:4 8:6', '0:3 3:3 6:2 8:6|0:3 3:3 6:8'),
    verse: ['0R/4 4R/4 8R/4 12R/4|0R/4 4R/4 8F/4 12N/4', '0R/2 2R/2 4O/2 6R/2 8R/2 10R/2 12O/2 14R/2|0R/2 2R/2 4O/2 6R/2 8F/2 10T/2 12S/2 14N/2'],
    chorus: ['0R/2 2R 3R 4O/2 6R/2 8R/2 10R 11R 12O/2 14R/2|0R/2 2R 3R 4O/2 6R/2 8F/2 10T/2 12S/2 14N/2'], comp: ['0', '0 8', '0 6 12'],
    prog: { VERSE: [[0, 0, 4, 4, 0, 0, 3, 4], [0, 0, 3, 3, 0, 0, 4, 4]], CHORUS: [[0, 4, 5, 3, 0, 3, 4, 4], [0, 3, 4, 0, 5, 3, 4, 4], [5, 3, 0, 4, 5, 3, 4, 4]], BRIDGE: [[3, 3, 0, 0, 5, 5, 4, 4]] },
    forms: [[['INTRO', 8], ['CHORUS', 8], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['BRIDGE', 16], ['CHORUS', 16], ['OUTRO', 8]]] },
  stomp: { label: 'STOMP', bpm: [102, 110], modes: ['aeolian', 'phrygian'], hook: ['riff'], kit: { VERSE: 'electro', CHORUS: 'breaks' }, hold: 0.8, leap: 3, slap: 0.5, penta: true, lock: true,
    theme: two('0:2 3:3 6:2 10:2 12:2|0:2 3:5', '0:3 4:2 6:2 11:2 13:3|0:3 4:4', '0:1 1:1 3:3 8:2 11:3|0:1 1:1 3:4 14:2', '0:2 6:2 8:2 10:4|0:2 6:6'),
    verse: ['0R/3 6R/2 10S 11R/3|0R/3 6R/2 8T/2 10S/2 12R/2', '0R/2 3R/2 8R 10O 11R/2|0R/2 3R/2 8F/2 10T/2 12S/3'],
    chorus: ['lock|lock'], comp: ['4', '12', '4 12', '14'],
    prog: { VERSE: [[0, 0, 0, 0, 0, 0, 5, 6], [0, 0, 0, 0, 3, 3, 0, 0]], CHORUS: [[0, 0, 5, 6, 0, 0, 3, 4], [0, 0, 2, 5, 0, 0, 6, 4], [0, 5, 0, 6, 0, 5, 3, 6]], BRIDGE: [[5, 5, 5, 5, 3, 3, 4, 4]] },
    forms: [[['INTRO', 4], ['CHORUS', 8], ['VERSE', 16], ['CHORUS', 16], ['BRIDGE', 8], ['VERSE', 8], ['PRE', 4], ['CHORUS', 16], ['OUTRO', 8]]] },
  disco: { label: 'NIGHT DISCO', bpm: [116, 123], modes: ['dorian', 'aeolian'], hook: ['lead', 'stab'], kit: { VERSE: 'disco', CHORUS: 'disco' }, hold: 0.95, leap: 5, slap: 0.15, seventh: true,
    theme: two('0:3 3:1 4:4 10:2 12:4|0:6 8:2 10:6', '2:2 4:2 6:6 12:4|0:2 2:2 4:10', '0:6 6:2 8:2 10:6|2:2 4:4 8:8', '4:2 6:2 8:4 12:4|0:10 12:2'),
    verse: ['0R/2 2O 4R/2 6O 8R/2 10O 12R/2 14O|0R/2 2O 4R/2 6O 8F/2 10O 12S/2 14N/2', '0R/2 3R 4O 6R/2 8R/2 11R 12O 14F|0R/2 3R 4O 6R/2 8F/2 10T/2 12F 14N/2'],
    chorus: ['0R/2 2O 3O 4R/2 6O 8R/2 10O 11O 12R/2 14O|0R/2 2O 3O 4T/2 6O 8F/2 10O 12S/2 14N/2'], comp: ['2 6 10', '2 5 10 13', '6 14', '3 6 11 14'],
    prog: { VERSE: [[0, 0, 3, 3, 0, 0, 6, 6], [0, 0, 5, 5, 3, 3, 6, 6]], CHORUS: [[3, 6, 2, 5, 3, 6, 0, 0], [5, 4, 0, 2, 5, 4, 3, 6], [0, 3, 6, 2, 5, 3, 6, 4]], BRIDGE: [[5, 5, 4, 4, 3, 3, 6, 6]] },
    forms: [[['INTRO', 8], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['BRIDGE', 16], ['CHORUS', 16], ['OUTRO', 8]]] },
  slow: { label: 'SLOW BURN', bpm: [92, 102], modes: ['aeolian', 'dorian'], hook: ['lead'], kit: { VERSE: 'downtempo', CHORUS: 'downtempo' }, hold: 1, leap: 5, slap: 0, seventh: true,
    theme: two('0:6 6:2 8:8|2:2 4:4 8:8', '4:4 8:2 10:6|0:4 4:12', '0:4 4:2 6:10|4:2 6:2 8:8', '2:6 8:4 12:4|0:14'),
    verse: ['0R/7 10F/4|0R/6 8T/2 10F/2 12S/2 14N/2', '0R/5 6O/2 10R/5|0R/6 10S/3 13N/3'], chorus: ['0R/5 6R/2 8O/2 10R/5|0R/5 6T/2 8F/3 12S/2 14N/2'], comp: ['4 14', '6 12', '0 10', '4'],
    prog: { VERSE: [[0, 0, 5, 5, 2, 2, 6, 6], [0, 0, 3, 3, 5, 5, 4, 4]], CHORUS: [[5, 2, 0, 6, 5, 2, 3, 4], [0, 4, 5, 2, 3, 0, 3, 4], [3, 0, 5, 6, 3, 0, 5, 4]], BRIDGE: [[5, 5, 6, 6, 3, 3, 4, 4]] },
    forms: [[['INTRO', 8], ['VERSE', 16], ['CHORUS', 16], ['VERSE', 8], ['BRIDGE', 8], ['CHORUS', 16], ['OUTRO', 8]]] },
  cutup: { label: 'CUT-UP', bpm: [106, 114], modes: ['dorian', 'aeolian'], hook: ['stab'], kit: { VERSE: 'breaks', CHORUS: 'breaks' }, hold: 0.45, leap: 4, slap: 0.8, seventh: true, cut: true,
    theme: two('0:1 3:1 6:2 11:1 14:2|0:1 3:1 6:3', '0:2 5:1 6:1 10:3|2:1 5:1 6:4', '3:2 7:1 8:2 13:2|3:2 6:1 7:4', '0:1 2:1 7:2 10:1 12:3|0:1 2:1 7:4'),
    verse: ['0R/3 6O 7R/2 11S 12R/2|0R/3 6O 8F/2 10T 11F 14N/2', '0R/2 5R 6O 10R/3 14S|0R/2 5R 6O 8F 10O 12T/2 14N/2'], chorus: ['0R/2 3R/2 6O 8R/2 11R/2 14S|0R/2 3R/2 6O 8F/2 10T 11F 14N/2'], comp: ['4 12', '10', '4', '12 15'],
    prog: { VERSE: [[0, 0, 3, 3, 0, 0, 6, 5], [0, 0, 5, 5, 0, 0, 3, 3]], CHORUS: [[5, 4, 0, 2, 5, 4, 0, 0], [0, 2, 3, 5, 0, 2, 5, 4], [3, 4, 0, 5, 3, 4, 0, 0]], BRIDGE: [[3, 3, 5, 5, 4, 4, 4, 4]] },
    forms: [[['INTRO', 8], ['VERSE', 16], ['PRE', 4], ['CHORUS', 16], ['BRIDGE', 8], ['VERSE', 16], ['PRE', 4], ['CHORUS', 16], ['CHORUS', 8], ['OUTRO', 8]]] },
  race: { label: 'NIGHT RACE', bpm: [126, 133], modes: ['aeolian', 'harmonic'], hook: ['riff', 'lead'], kit: { VERSE: 'techno', CHORUS: 'techno' }, hold: 0.7, leap: 5, slap: 0, arp: true,
    theme: two('0:2 2:2 4:2 6:4 12:2 14:2|0:2 2:2 4:8', '0:6 8:2 10:2 12:4|0:6 6:2 8:4', '0:3 3:3 6:2 8:3 11:3 14:2|0:8 10:4'),
    verse: ['2R 3R 6R 7R 10R 11R 14R 15R|2R 3R 6R 7R 10F 11F 14S 15N', '0R 2R 3R 4R 6R 7R 8R 10R 11R 12R 14R 15R|0R 2R 3R 4R 6R 7R 8F 10F 11F 12S 14N 15N'],
    chorus: ['0R 2R 3R 4R 6R 7O 8R 10R 11R 12R 14O 15R|0R 2R 3R 4R 6R 7O 8F 10F 11O 12S 14N 15N'], comp: ['3 6', '6 14', '3 11'],
    prog: { VERSE: [[0, 0, 0, 0, 5, 5, 5, 5], [0, 0, 0, 0, 3, 3, 4, 4]], CHORUS: [[0, 0, 5, 5, 3, 3, 4, 4], [5, 5, 3, 3, 0, 0, 4, 4], [0, 5, 3, 4, 0, 5, 4, 4]], BRIDGE: [[5, 5, 3, 3, 0, 0, 4, 4]] },
    forms: [[['INTRO', 16], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['BRIDGE', 16], ['PRE', 8], ['CHORUS', 32], ['OUTRO', 8]]] },
};
export const NAMES = Object.keys(CHARACTERS); // the eight in the light
Object.assign(CHARACTERS, SHADOWS); // the dark ones are found by name, but nobody meets them unless MOOD says so
// the songs of a session walk through all the characters before one returns
export const characterOf = (seed, n, mood) => isDark(seed, n, mood) ? darkOf(seed, n, mood) : mood === 'mixed' ? characterOf(seed, lightAt(seed, n)) : NAMES[(Math.floor(hash01(`${seed}:character`) * NAMES.length) + (n - 1) * 3) % NAMES.length];
// the next songs of the same seed: same side (light or dark), but only characters that live at the tempo of the first one. At least three, so that they are not always the same
export function companion(seed, n, mood, bpm, prev) {
  const own = characterOf(seed, n, mood); const far = (k) => { const R = [...CHARACTERS[k].bpm, ...(mood === 'mixed' || mood === 'dark' ? RUN[k] || [] : [])]; return Math.max(0, Math.min(...R) - bpm, bpm - Math.max(...R)); };
  const side = Object.keys(CHARACTERS).filter((k) => !!CHARACTERS[k].dark === !!CHARACTERS[own].dark).sort((a, b) => far(a) - far(b)); const pool = side.filter((k, i) => i < 3 || far(k) <= 4).filter((k) => k !== prev); return pool.includes(own) ? own : pool[Math.floor(hash01(`${seed}:${n}:companion`) * pool.length)];
}
// MOOD: MIXED and DARK also have a wider tempo: two songs out of three may run. CLASSIC keeps the old one
const RUN = { anthem: [120, 134], slapfunk: [114, 126], organ: [122, 138], stomp: [108, 124], disco: [118, 130], slow: [94, 106], cutup: [114, 130], race: [134, 150], iron: [110, 126], vertigo: [130, 146], panic: [126, 144], limp: [92, 106] };
export function songForm(name, key, mood) { const C = CHARACTERS[name]; const fast = (mood === 'mixed' || mood === 'dark') && RUN[name] && hash01(`${key}:run`) < 0.67 ? RUN[name] : C.bpm; return { name: C.label.toLowerCase(), parts: C.forms[C.dark ? Math.floor(hash01(`${key}:form`) * C.forms.length) : 0].map((x) => x.slice()), bpm: Math.round(fast[0] + (fast[1] - fast[0]) * hash01(`${key}:bpm`)) }; }

// chords of a song. A diminished chord becomes the chord a third below, which contains it
const dimSafe = (mode, d) => { const M = MODES[mode]; return mod12(M[(d + 4) % 7] - M[d]) === 6 ? (d + 5) % 7 : d; };
export function songChords(name, mode, part, key) { const C = CHARACTERS[name]; if (C.dark) return darkChords(name, mode, part, key); const r = rngOf(`${key}:chords:${part}`); const PRE = [[3, 3, 5, 5, 6, 6, 4, 4], [5, 5, 3, 3, 4, 4, 4, 4], [3, 4, 5, 6, 3, 4, 4, 4]]; return r.pick(part === 'PRE' ? PRE : C.prog[part] || C.prog.CHORUS).map((d) => ({ deg: dimSafe(mode, d), seventh: !!C.seventh })); }
export function songHarmony(name, key, tonic, harmony = 0.45) {
  const mode = rngOf(`${key}:mode`).pick(CHARACTERS[name].modes); const one = (part) => { let chords = songChords(name, mode, part, key); if (harmony < 0.2) chords = chords.map((c, i) => (i < 6 ? { ...c, deg: 0 } : c)); return { id: `s:${chords.map((c) => c.deg + 1).join('-')}`, chords, barsPer: 1 }; };
  const progs = Object.fromEntries(['VERSE', 'PRE', 'CHORUS', 'BRIDGE'].map((p) => [p, one(p)])); progs.INTRO = progs.VERSE; progs.OUTRO = progs.CHORUS; return { key: { root: tonic, mode }, progs };
}

// ---------------------------------------------------------------- tools
const near = (list, m) => list.reduce((b, x) => (Math.abs(x - m) < Math.abs(b - m) ? x : b), list[0]);
function box(key, [lo, hi], penta) {
  const M = MODES[key.mode] || MODES.aeolian; const scale = [], thin = []; for (let m = lo; m <= hi; m++) { const i = M.indexOf(mod12(m - key.root)); if (i < 0) continue; scale.push(m); if ([0, 2, 3, 4, 6].includes(i)) thin.push(m); }
  const tones = (c) => { const p = chordPcs(key, { deg: c.deg }); const t = scale.filter((m) => p.includes(mod12(m))); return t.length ? t : scale; }; return { scale: penta ? thin : scale, full: scale, tones };
}
const heavy = (s, l) => l >= 3 || (s % 8 === 0 && l >= 2);
const chordAt = (o, b) => o.chords[b % o.chords.length];

// ---------------------------------------------------------------- the theme: two bars, a shape with one leap and its answer. steps = places in the scale, counted from the first note
function shape(r, C, count) {
  const kind = r.pick(['arch', 'fall', 'climb', 'wave', 'hammer']); const at = r.int(1, Math.min(3, count - 2)); const w = r.int(2, C.leap); const out = [0]; let k = 0;
  for (let i = 1; i < count; i++) {
    const t = i / (count - 1); let d = { arch: t < 0.5 ? 1 : -1, fall: -1, climb: 1, wave: i % 4 < 2 ? 1 : -1, hammer: t < 0.6 ? 0 : -1 }[kind];
    if (i === at) d = (kind === 'fall' || kind === 'hammer' || r.chance(0.7) ? 1 : -1) * w; else if (i === at + 1) d = -Math.sign(k - out[i - 2]) || -1; else if (r.chance(C.penta ? 0.35 : 0.2)) d = 0; else if (r.chance(0.18)) d *= 2;
    k += d; out.push(k);
  }
  return out;
}
export function theme(name, key) { const C = CHARACTERS[name]; const r = rngOf(`${key}:theme`); const [a, b] = r.pick(C.theme); return { a, b, take: r.int(0, 9999), C }; }

// the sentence. L = 4, 8 or 16 bars. Tries many shapes and keeps the first that sings (not the best one: the best ones all look alike)
function sentence(o, T, tag, occ = 0) {
  const { C } = T; const { scale, tones } = box(o.key, o.range, C.penta); const L = o.L; let best = null, top = -99, chosen = 0;
  const ref = o.ref || (tag === 'hook' ? { ...o, chords: o.hookChords || o.chords, L: 8, close: true } : null); // the theme is chosen once, on the chords of the chorus: short or long, today or when it comes back, it is the same theme
  if (ref && !o.ref) { chosen = sentence({ ...ref, ref }, T, tag).q; }
  for (let q = chosen; q < (o.ref || !ref ? 60 : chosen + 1); q++) {
    const r = rngOf(`${o.seedKey}:${tag}:${T.take}:${q}`); const steps = shape(r, C, T.a.length + T.b.length); const span = [Math.min(...steps), Math.max(...steps)];
    const home = clamp(scale.indexOf(near(scale, near(tones(chordAt(ref || o, 0)), o.centre + r.int(-3, 3)))), -span[0], Math.max(-span[0], scale.length - 3 - span[1]));
    const put = (list, st, b, up = 0, free = false) => list.map(([s, l], i) => { let n = scale[clamp(home + st[i] + up, 0, scale.length - 1)]; if (!free && heavy(s, l)) n = near(tones(chordAt(o, b)), n); return { s, l, n }; });
    const A = (b, up) => put(T.a, steps, b, up), B = (b, up) => put(T.b, steps.slice(T.a.length), b, up);
    const head = T.a.filter(([s]) => s < 8); const h = head.length > 1 ? head : T.a.slice(0, 3); const h0 = h[0][0]; const frag = (b, up, up2) => [...put(h.map(([s, l]) => [Math.min(s - h0, 7), Math.min(l, 4)]), steps, b, up), ...put(h.map(([s, l]) => [Math.min(s - h0, 7) + 8, Math.min(l, 4)]), steps, b, up2)].filter((n, i, all) => all.findIndex((x) => x.s === n.s) === i);
    const goal = (b, root) => { const c = chordAt(o, b); const t = tones(c); const rt = mod12(degreeToMidi(o.key, c.deg, 4)); const p = t.filter((m) => (mod12(m) === rt) === root); return p.length ? p : t; };
    const run = r.pick([[0, 2, 4, 6, 8, 12], [0, 3, 6, 8, 11, 14], [0, 4, 6, 8, 12], [0, 2, 6, 8, 10, 14]]);
    const walk = (b, from, to) => { const f = scale.indexOf(near(scale, from)), g = scale.indexOf(near(scale, to)); return run.map((s, i) => { const l = (run[i + 1] ?? 16) - s; const x = f + (g - f) * (i / run.length) + (i % 2 && Math.abs(g - f) < 4 ? 1 : 0); let n = scale[clamp(Math.round(x), 0, scale.length - 1)]; if (heavy(s, l)) n = near(tones(chordAt(o, b)), n); return { s, l, n }; }); }; // the line walks down to where it lands
    const land = (b, last, pick, n0) => { const n = near(goal(b, last), n0); const out = [{ s: 0, l: pick ? 9 : 12, n }]; if (pick) { const f = scale.indexOf(near(scale, A(0)[0].n)); out.push({ s: 12, l: 2, n: scale[clamp(f - 2, 0, scale.length - 1)] }, { s: 14, l: 2, n: scale[clamp(f - 1, 0, scale.length - 1)] }); } return out; };
    const topOf = (x) => Math.max(...x.map((n) => n.n)); const lift = r.int(1, 2); const bars = [];
    const eight = (off, closing) => { // said · said again · broken up and pushed · landed
      const push = off ? lift + 1 : lift; bars.push(A(off), B(off + 1), A(off + 2, off ? 1 : 0), B(off + 3, off ? 1 : occ ? 1 : 0)); const f1 = frag(off + 4, push, push), f2 = frag(off + 5, push + 1, push + 2); bars.push(f1, f2); const w = walk(off + 6, topOf(f2), near(goal(off + 7, closing), o.centre + (closing ? -3 : 1))); bars.push(w, land(off + 7, closing, !closing, w[w.length - 1].n)); };
    if (L <= 4) { bars.push(A(0), B(1), A(2, lift)); const w = near(goal(3, true), bars[2][bars[2].length - 1].n); bars.push([...put(h.map(([s, l]) => [Math.min(s - h0, 5), Math.min(l, 3)]), steps, 3, 0).filter((n) => n.s < 6), { s: 6, l: 8, n: w }]); } else if (L <= 8) eight(0, o.close ?? true); else { eight(0, false); eight(8, true); }
    for (const b of bars) { b.sort((x, y) => x.s - y.s); for (let i = 0; i < b.length - 1; i++) b[i].l = Math.min(b[i].l, b[i + 1].s - b[i].s); }
    const score = sings(bars, o, tones); if (score > top) { top = score; best = Object.assign(bars, { q }); } if (score > 2.1) break;
  }
  return best;
}
function sings(bars, o, tones) {
  const seq = bars.flatMap((b, i) => b.map((n) => ({ ...n, b: i }))); let step = 0, wild = 0, same = 0, open = 0; for (let i = 1; i < seq.length; i++) { const d = seq[i].n - seq[i - 1].n, a = Math.abs(d); if (!a) same++; else if (a <= 3) step++; if (a > 9 || a === 6) wild++; if (a > 5 && seq[i + 1] && Math.sign(seq[i + 1].n - seq[i].n) === Math.sign(d)) open++; }
  const N = seq.length - 1, hi = Math.max(...seq.map((x) => x.n)), lo = Math.min(...seq.map((x) => x.n)); const peak = new Set(seq.filter((x) => x.n === hi).map((x) => x.b)); const late = [...peak].some((b) => [4, 5, 6].includes(b % 8)) || bars.length < 8; const H = seq.filter((x) => heavy(x.s, x.l)); const on = H.filter((x) => tones(chordAt(o, x.b)).includes(x.n)).length / Math.max(1, H.length); const first = bars[0].concat(bars[1]).map((x) => x.n);
  return 2 * on - 2 * Math.abs(step / N - 0.6) - 2 * Math.max(0, same / N - 0.28) - 0.35 * wild - 0.2 * open + (late ? 0.5 : -0.4) - 0.2 * Math.max(0, peak.size - 2) - 0.12 * Math.max(0, 9 - (hi - lo)) - 0.12 * Math.max(0, hi - lo - 17) - (new Set(first).size < 4 ? 1.2 : 0) + (Math.max(...first) - Math.min(...first) >= 5 ? 0.4 : 0);
}
const dress = (bars, C, soft = 1) => bars.map((b, i) => b.map((n) => ({ s: n.s, n: n.n, l: r3(Math.max(0.5, n.l * C.hold)), v: r3(clamp((n.s % 8 === 0 ? 0.92 : n.l >= 4 ? 0.88 : n.s % 4 === 0 ? 0.84 : 0.74) * [0.95, 0.97, 0.97, 0.95, 1.02, 1.06, 1.02, 0.96][i % 8] * soft, 0.1, 1)) })));
// under a chord voice the melody stays on top and two notes of the chord hang from it
const block = (bars, o, tones) => bars.map((b, i) => b.flatMap((n) => { const T = tones(chordAt(o, i)).filter((m) => m < n.n - 2).slice(-2); return [n, ...T.map((m) => ({ ...n, n: m, v: r3(n.v * 0.82) }))].sort((x, y) => x.n - y.n); }));

// ---------------------------------------------------------------- the parts. o = { name, seedKey, key, chords, part, occ, last, id, L, role: M C A B P }
const CENTRE = { riff: 64, stab: 69, lead: 69, acid: 50 }; const WIDE = { riff: [53, 77], stab: [60, 81], lead: [59, 81], acid: [41, 64] }; // written here; LEAD: DARK then plays the lead an octave lower
export function sing(o0) { // the theme, in every part of the song
  const T = theme(o0.name, o0.seedKey); const { C } = T; const o = { ...o0, range: WIDE[o0.id] || WIDE.riff, centre: CENTRE[o0.id] || 65 }; const { scale, tones } = box(o.key, o.range, C.penta); const chordal = o.id === 'stab'; const out = (bars, soft) => { const d = dress(bars, C, soft); return chordal ? block(d, o, tones) : d; };
  const hook = sentence({ ...o, chords: o.hookChords || o.chords, L: 8, close: true }, T, 'hook'); const fit = (list, b, d = 0) => list.map((n) => { let k = scale[clamp(scale.indexOf(near(scale, n.n)) + d, 0, scale.length - 1)]; if (heavy(n.s, n.l)) k = near(tones(chordAt(o, b)), k); return { ...n, n: k }; }); const head = hook[0].filter((n) => n.s < 8); const h = (head.length > 1 ? head : hook[0].slice(0, 3)); const h0 = h[0].s; const hd = h.map((n) => ({ ...n, s: Math.min(n.s - h0, 7), l: Math.min(n.l, 3) }));
  if (o.part === 'CHORUS') { let bars = o.L <= 8 ? sentence({ ...o, L: Math.max(4, o.L), close: true }, T, 'hook') : sentence({ ...o, L: 16 }, T, 'hook'); if (C.arp && !chordal) bars = arpeggio(bars, o, tones, scale); let d = out(bars, 1); if (o.last && !chordal && !C.arp) d = d.map((b, i) => (i >= o.L / 2 ? thirds(b, o.key, o.range[0], o.range[1] + 3) : b)); return d; }
  if (o.part === 'BRIDGE') { // the theme sung slowly, twice as long, with air around it
    const slow = (src, half) => src.filter((n) => (half ? n.s >= 8 : n.s < 8)).map((n) => ({ ...n, s: (n.s % 8) * 2, l: Math.min(n.l * 2, 16 - (n.s % 8) * 2) })); return out(Array.from({ length: o.L }, (_, b) => { const q = b % 8; if (q === 3 || q === 7 && b !== o.L - 1) return []; if (q === 6 || b === o.L - 1) return [{ s: 0, l: 14, n: near(tones(chordAt(o, b)), o.centre + 2) }]; return fit(slow(hook[q < 3 ? q >> 1 : 0], q % 2 === 1), b, q > 3 ? 1 : 0); }), 0.86);
  }
  if (o.part === 'PRE') return out(Array.from({ length: o.L }, (_, b) => { const up = Math.floor((b * 5) / o.L); if (b === o.L - 1) return fit([{ s: 0, l: 4, n: hd[0].n }], b, up); const once = fit(hd, b, up); return b < o.L / 2 ? once : [...once, ...fit(hd.map((n) => ({ ...n, s: n.s + 8 })), b, up + 1)]; }), 0.9);
  if (o.part === 'INTRO') return out(Array.from({ length: o.L }, (_, b) => (b % 4 === 0 ? fit(hd, b) : b % 4 === 2 ? fit(hd, b, -1) : [])), 0.8);
  if (o.part === 'OUTRO') return out(hook.map((b, i) => (i % 4 < 2 ? fit(b, i) : [])), 0.85);
  // a verse with a voice of its own: another tune, lower, with every fourth bar left to the others
  const V = { ...T, a: T.b, b: T.a.filter(([s]) => s >= 4).length > 1 ? T.a.filter(([s]) => s >= 4) : T.a, take: T.take + 7 }; const t = sentence({ ...o, centre: o.centre - 4, L: o.L }, V, 'verse'); return out(t.map((b, i) => (i % 4 === 3 && i !== o.L - 1 || o.L > 8 && i % 8 === 5 ? [] : b)), 0.88);
}
// broken chords whose top notes are the tune
function arpeggio(bars, o, tones) { const r = rngOf(`${o.seedKey}:arp`); const fig = r.pick([[0, 1, 2, 1], [0, 2, 1, 2], [2, 1, 0, 1], [0, 1, 2, 3, 2, 1]]); return bars.map((b, i) => { if (!b.length || i % 4 === 3) return b; const T = tones(chordAt(o, i)); const out = []; let cur = b[0]; for (let s = 0; s < 16; s += 1) { const hit = b.find((n) => n.s === s); if (hit) { cur = hit; out.push({ s, l: 1, n: hit.n }); continue; } if (s % 4 === 1 && i % 2) continue; const below = T.filter((m) => m < cur.n); if (below.length) out.push({ s, l: 1, n: below[Math.max(0, below.length - 1 - fig[s % fig.length])] }); } return out; }); }

const firstVoice = (o, part = o.part) => o.main || sing( /* main = a melody that is already on the page (COMPOSE) */ { ...o, id: o.M || 'riff', part, role: 'M' });
export function bass(o) {
  const T = theme(o.name, o.seedKey); const { C } = T; const r = rngOf(`${o.seedKey}:bass`); const verse = C.verse[r.int(0, C.verse.length - 1)], other = C.verse[(C.verse.indexOf(verse) + 1) % C.verse.length]; const loud = o.part === 'CHORUS' || o.part === 'OUTRO'; const chorus = r.pick(C.chorus); const at = (b) => chordAt(o, b);
  const lock = loud && chorus === 'lock|lock' ? firstVoice(o, 'CHORUS') : null;
  return Array.from({ length: o.L }, (_, b) => { const c = at(b), nx = at(b + 1); const go = (cell) => bassCell(cell, o, c, nx);
    if (o.part === 'BRIDGE') return go(b % 4 === 3 ? '0R/8 8F/4 12N/4' : '0R/14'); // the floor, held
    if (o.part === 'PRE') { const v = 0.72 + (0.24 * b) / Math.max(1, o.L - 1); return go(b === o.L - 1 ? '0R/2 2R/2 4R/2 6R/2' : b < o.L / 2 ? '0R/2 4R/2 8R/2 12R/2' : '0R 2R 4R 6R 8R 10R 12R 14R').map((n) => ({ ...n, v: r3(v) })); }
    if (lock) { const hits = [...new Set((lock[b] || []).map((n) => n.s))]; const base = go('0R')[0]; const M = lock[b].slice().sort((x, y) => x.s - y.s); return b % 4 === 3 ? go('0R/2 3R/2 6O/2 8F/2 10T/2 12S/2 14N/2') : hits.map((s, i) => { const l = (hits[i + 1] ?? 16) - s; const m = M.find((n) => n.s === s); let n = m.n; while (n > 45) n -= 12; return { s, n: i === 0 || o.part === 'OUTRO' ? base.n : n, l: r3(Math.min(3, l) * 0.9), v: s % 4 === 0 ? 0.95 : 0.86 }; }); } // riff and bass are one instrument
    const [q, a] = (loud ? chorus : b >= 8 && o.L > 8 && o.occ % 2 ? other : verse).split('|'); return go(b % 4 === 3 || b % 4 === 1 && !loud ? a : q); });
}
// the chords: where the theme rests. In a verse few of them, in a chorus a figure of two bars
export function comp(o) {
  const T = theme(o.name, o.seedKey); const { C } = T; const r = rngOf(`${o.seedKey}:comp:${o.part === 'CHORUS'}`); const main = firstVoice(o); const busy = (s) => main.reduce((t, b) => t + (b.some((n) => Math.abs(n.s - s) < 1) ? 1 : 0), 0) / main.length; const cost = (p) => cells(p).reduce((t, [s]) => t + busy(s), 0) / cells(p).length + r.next() * 0.25; const [p1, p2] = C.comp.map((p) => [cost(p), p]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const [lo, hi] = [54, 74]; let prev = null; const V = Array.from({ length: o.L }, (_, b) => (prev = voicing(o.key, chordAt(o, b), prev, lo, hi))); const long = o.part === 'BRIDGE' ? 14 : C.hold > 0.85 ? 2.6 : 0.8;
  return V.map((v, b) => { if (o.part === 'BRIDGE') return b % 2 ? [] : v.map((n) => ({ s: 0, n, l: long, v: 0.62 })); if (o.part === 'PRE') { const k = b < o.L / 2 ? [0, 8] : b === o.L - 1 ? [0] : [0, 4, 8, 12]; return k.flatMap((s) => v.map((n) => ({ s, n, l: 1.6, v: r3(0.6 + (0.25 * b) / o.L) }))); }
    if (o.part !== 'CHORUS' && b % 4 === 2) return []; const hits = cells(b % 2 && p2 ? p2 : p1); return hits.flatMap(([s], i) => v.map((n) => ({ s, n, l: long, v: i ? 0.66 : 0.76 }))); });
}
// the second line. In a verse it answers with the first notes of the theme; in a chorus it is one long note per chord, moving against the tune
export function second(o0) {
  const o = { ...o0, range: WIDE[o0.id] || WIDE.riff, centre: CENTRE[o0.id] || 65 }; const T = theme(o.name, o.seedKey); const { tones, scale } = box(o.key, o.range, false); const chordal = o.id === 'stab';
  if (o.part === 'CHORUS' || o.part === 'PRE' || o.part === 'OUTRO') { const main = firstVoice(o); const mid = main.flat(); const m0 = mid.reduce((t, n) => t + n.n, 0) / Math.max(1, mid.length); let cur = clamp(m0 + (m0 > 70 ? -7 : 7), o.range[0] + 2, o.range[1] - 4); const bars = main.map((b, i) => { const c = chordAt(o, i); const mel = new Set(b.filter((n) => heavy(n.s, n.l)).map((n) => mod12(n.n))); const ts = tones(c).filter((n) => !mel.has(mod12(n))); const n = near(ts.length ? ts : tones(c), cur); cur = n; const end = b.length ? Math.max(...b.map((x) => x.s + x.l)) : 0; const line = [{ s: 0, n, l: i % 4 === 3 && end <= 12 ? 8 : 14.5, v: 0.56 }]; if (i % 4 === 3 && end <= 12) { const k = scale.indexOf(near(scale, n)); line.push({ s: 10, n: scale[clamp(k + 1, 0, scale.length - 1)], l: 1.8, v: 0.6 }, { s: 12, n: scale[clamp(k + 2, 0, scale.length - 1)], l: 3.5, v: 0.62 }); } return line; }); return chordal ? bars.map((b, i) => b.map((n) => ({ ...n, l: Math.min(n.l, 6) }))) : bars; }
  const hook = sing({ ...o, chords: o.hookChords || o.chords, part: 'CHORUS', last: false, id: chordal ? 'riff' : o.id, L: 8 }); const src = hook[0].filter((n, i, all) => all.findIndex((x) => x.s === n.s) === i); const h = src.slice(0, 5).filter((n) => n.s - src[0].s < 8); const taken = o.M && o.M !== 'bass' ? sing({ ...o, id: o.M, part: o.part }) : null;
  const bars = Array.from({ length: o.L }, (_, b) => { const free = taken ? !taken[b].length : b % 2 === 1; if (!free) return []; const at = taken ? 0 : 8; const wide = b % 4 === 3 || taken; const use = wide ? h : h.slice(0, Math.max(2, h.length - 2)); return use.map((n, i) => { let k = n.n; if (i === use.length - 1 || heavy(n.s, n.l)) k = near(tones(chordAt(o, b)), k + (b % 8 === 7 ? -3 : 0)); return { s: n.s - h[0].s + at, n: k, l: r3(Math.min(n.l, 16 - at - (n.s - h[0].s))), v: 0.7 }; }); });
  return chordal ? block(bars, o, tones) : bars;
}
export function pads(o) { let prev = null; return Array.from({ length: o.L }, (_, b) => (prev = voicing(o.key, chordAt(o, b), prev, ...RANGES.atmos)).map((n) => ({ s: 0, n, l: 16, v: 0.45 }))); }
export function play(o) { if (CHARACTERS[o.name].dark) return playDark(o); const f = { B: bass, M: sing, C: second, A: comp, P: pads }[o.role]; const bars = f({ ...o, occ: o.occ || 0 }); return bars.map((b) => b.filter((n) => n.s < 16).map((n) => ({ ...n, l: r3(Math.min(n.l, o.role === 'P' ? 16 : 16 - n.s)) }))); }

// ---------------------------------------------------------------- who plays, four bars at a time. K H S drums · B bass · M theme · C second line · A chords · P pad
export function arrangement(part, { occ, last, bassLeads, len, name, key, first }) {
  if (name && CHARACTERS[name].dark) return darkness(part, { occ, last, bassLeads, len, key, first, name });
  const T = { INTRO: ['PM', 'KSB'], VERSE: bassLeads ? (occ ? ['KSBC', 'KSHBC', 'KSBAC', 'KSHBAC'] : ['KSB', 'KSBC', 'KSHBA', 'KSHBAC']) : (occ ? ['KSBM', 'KSHBMC', 'KSBAM', 'KSHBAMC'] : ['KSB', 'KSBM', 'KSHBM', 'KSHBAM']),
    PRE: ['KBA', 'SBAM'], CHORUS: last ? ['KSHBAMC', 'KSHBAM', 'KSHBAMC', 'KSHBAMC'] : occ ? ['KSHBAM', 'KSHBAMC', 'KSBAM', 'KSHBAMC'] : ['KSHBM', 'KSHBAM', 'KSBAM', 'KSHBAMC'], BRIDGE: ['PM', 'PB', 'PMB', 'PMBA'], OUTRO: ['KSBAM', 'BP'] }[part] || ['KSHBA'];
  const nb = Math.max(1, Math.ceil(len / 4)); if (part === 'CHORUS' && nb > 4) return Array.from({ length: nb }, (_, i) => T[i % 4]); return Array.from({ length: nb }, (_, i) => T[nb === 1 ? 0 : Math.floor((i * T.length) / nb)]);
}
