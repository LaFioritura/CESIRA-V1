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

export function chordAtBar(prog, barInSection) {
  const idx = Math.floor(barInSection / prog.barsPer) % prog.chords.length;
  return prog.chords[idx];
}

// Modulation choices for long-form development
