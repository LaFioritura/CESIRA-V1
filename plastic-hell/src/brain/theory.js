// Music theory primitives: scales, degrees, chords, progressions.
export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export const MODES = {
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  phrygdom: [0, 1, 4, 5, 7, 8, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
};
export const MODE_LABEL = {
  aeolian: 'MINOR', phrygian: 'PHRYGIAN', dorian: 'DORIAN', harmonic: 'HARM.MIN', phrygdom: 'PHRYG.DOM', mixolydian: 'MIXO',
};
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

export const mod = (n, m) => ((n % m) + m) % m;

export function degreeToMidi(key, degree, octave = 3) {
  const scale = MODES[key.mode] || MODES.aeolian;
  const o = Math.floor(degree / 7);
  const pc = scale[mod(degree, 7)];
  return 12 * (octave + 1) + key.root + pc + 12 * o;
}

export function midiToName(m) { return NOTE_NAMES[mod(m, 12)] + (Math.floor(m / 12) - 1); }
export const keyName = (key) => `${NOTE_NAMES[key.root]} ${MODE_LABEL[key.mode] || key.mode}`;

export function chordPcs(key, chord) {
  const tones = chord.seventh ? [0, 2, 4, 6] : [0, 2, 4];
  return tones.map((t) => mod(degreeToMidi(key, chord.deg + t, 0), 12));
}

export function chordName(key, chord) {
  const scale = MODES[key.mode] || MODES.aeolian;
  const a = scale[mod(chord.deg, 7)], b = scale[mod(chord.deg + 2, 7)] + (chord.deg + 2 >= 7 ? 12 : 0);
  const third = mod(b - a, 12);
  const fifth = mod(scale[mod(chord.deg + 4, 7)] - a, 12);
  let r = ROMAN[mod(chord.deg, 7)];
  if (third === 3) r = r.toLowerCase();
  if (fifth === 6) r += '°';
  if (chord.seventh) r += '7';
  return r;
}

export function chordRootName(key, chord) {
  return NOTE_NAMES[mod(key.root + (MODES[key.mode] || MODES.aeolian)[mod(chord.deg, 7)], 12)];
}

// Is a pitch class a chord tone / scale tone / chromatic?
export function pitchRelation(key, chord, midi) {
  const pc = mod(midi, 12);
  if (chordPcs(key, chord).includes(pc)) return 'chord';
  const scale = (MODES[key.mode] || MODES.aeolian).map((s) => mod(s + key.root, 12));
  if (scale.includes(pc)) return 'scale';
  return 'chromatic';
}

// Nearest chord tone (in midi) to a given midi note.
export function nearestChordTone(key, chord, midi) {
  const pcs = chordPcs(key, chord);
  for (let d = 0; d < 7; d++) {
    if (pcs.includes(mod(midi - d, 12))) return midi - d;
    if (pcs.includes(mod(midi + d, 12))) return midi + d;
  }
  return midi;
}

// Progression vocabulary (scale degrees, 0 = tonic). Tagged so personalities can weight them.
export const PROGRESSIONS = [
  { id: 'pedal', degs: [0], tags: ['industrial', 'acid', 'noise', 'destroyer'] },
  { id: 'i-VI-III-VII', degs: [0, 5, 2, 6], tags: ['destroyer', 'pop'] },
  { id: 'i-VII-VI-VII', degs: [0, 6, 5, 6], tags: ['destroyer', 'disco'] },
  { id: 'i-i-iv-v', degs: [0, 0, 3, 4], tags: ['destroyer', 'industrial'] },
  { id: 'i-iv', degs: [0, 3], tags: ['acid', 'industrial', 'disco'] },
  { id: 'i-bII', degs: [0, 1], tags: ['noise', 'industrial', 'acid'], modes: ['phrygian', 'phrygdom'] },
  { id: 'i-VI-iv-v', degs: [0, 5, 3, 4], tags: ['pop', 'destroyer'] },
  { id: 'VI-VII-i-i', degs: [5, 6, 0, 0], tags: ['pop', 'destroyer'] },
  { id: 'i-v-VI-iv', degs: [0, 4, 5, 3], tags: ['pop'] },
  { id: 'i-VII', degs: [0, 6], tags: ['disco', 'acid', 'destroyer'] },
  { id: 'i-III-VII-iv', degs: [0, 2, 6, 3], tags: ['pop', 'disco'] },
  { id: 'i-i-VI-VII', degs: [0, 0, 5, 6], tags: ['destroyer', 'disco'] },
  { id: 'i-bII-i-VII', degs: [0, 1, 0, 6], tags: ['noise', 'industrial'], modes: ['phrygian', 'phrygdom'] },
];

import { pickPart } from '../library/index.js';

export function buildProgression(rng, key, personality, harmony, avoidId) {
  if (rng.chance(0.88)) {
    const phryg = key.mode === 'phrygian' || key.mode === 'phrygdom';
    const short = rng.chance((1 - harmony) * 0.5);
    const e = pickPart('prog', rng, { mix: personality.mix || { [personality.dominant || 'destroyer']: 1 }, energy: 0.6, filter: (x) => x.id !== `prog:${avoidId}` && x.name !== avoidId && (phryg || !x.degs.includes(1)) && (!short || x.degs.length <= 2) });
    if (e) return { id: e.name, chords: e.degs.map((d) => ({ deg: d, seventh: harmony > 0.55 && rng.chance(harmony - 0.3) })), barsPer: e.barsPer };
  }
  const w = {};
  for (const p of PROGRESSIONS) {
    if (p.modes && !p.modes.includes(key.mode)) continue;
    if (p.id === avoidId) continue;
    let weight = 0.3;
    for (const t of p.tags) weight += personality.progTags[t] || 0;
    // harmony macro: low = static/pedal, high = more movement
    const motion = new Set(p.degs).size;
    weight *= motion === 1 ? 1.6 - harmony * 1.4 : 0.4 + harmony * (0.4 + motion * 0.25);
    w[p.id] = Math.max(0.01, weight);
  }
  const id = rng.weighted(w);
  const p = PROGRESSIONS.find((x) => x.id === id);
  // bars per chord: 4 chords over 4 or 8 bars, 2 chords over 2/4, pedal any.
  const barsPer = p.degs.length >= 4 ? rng.weighted([[1, 0.25], [2, 0.75]]) : rng.weighted([[1, 0.1], [2, 0.5], [4, 0.4]]);
  return {
    id: p.id,
    chords: p.degs.map((d) => ({ deg: d, seventh: harmony > 0.55 && rng.chance(harmony - 0.3) })),
    barsPer,
  };
}

export function chordAtBar(prog, barInSection) {
  const idx = Math.floor(barInSection / prog.barsPer) % prog.chords.length;
  return prog.chords[idx];
}

// Modulation choices for long-form development
export function modulate(rng, key, personality) {
  const moves = [
    ['up2', 0.25], ['down5', 0.2], ['relmode', 0.25], ['up3', 0.12], ['upsemi', 0.08 + (personality.chromatic || 0) * 0.3],
  ];
  const m = rng.weighted(moves);
  let { root, mode } = key;
  if (m === 'up2') root = mod(root + 2, 12);
  if (m === 'down5') root = mod(root + 5, 12); // down a fifth == up a fourth
  if (m === 'up3') root = mod(root + 3, 12);
  if (m === 'upsemi') root = mod(root + 1, 12);
  if (m === 'relmode') mode = rng.pick(Object.keys(personality.modes).filter((x) => x !== mode));
  return { key: { root, mode }, move: m };
}
