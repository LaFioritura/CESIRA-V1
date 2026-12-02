// Musical personalities. These are not sound presets: every field feeds a
// decision somewhere in the composition engine (see comments for consumers).
export const PERSONALITIES = {
  destroyer: {
    name: 'FRENCH DESTROYER', color: '#ff2bd6',
    bpm: [118, 126], swing: 0.06,
    modes: { aeolian: 1, phrygian: 0.35, dorian: 0.45, harmonic: 0.3 },
    progTags: { destroyer: 1.2, disco: 0.6, pop: 0.3 },
    kickStyles: { four: 1, gallop: 0.25, broken: 0.08, half: 0.05 },
    bassStyles: { octave: 0.9, offbeat: 0.7, rolling: 0.6, syncop: 0.5, sustained: 0.1, pump: 0.6 },
    riffStyles: { octave: 0.8, tresillo: 0.9, sixteenth: 0.7, stutter: 0.4, call: 0.7, pedal: 0.6 },
    hatStyles: { house: 0.9, garage: 0.35, offbeat: 1, sixteen: 0.7, swing: 0.4, broken: 0.1 },
    syncopation: 0.55, octaveJumps: 0.7, chromatic: 0.15, density: 0.65, hypnotic: 0.7,
    breakdownLove: 0.5, chaos: 0.25, aggression: 0.8, acidity: 0.25, noiseLove: 0.35, popness: 0.5,
    abruptness: 0.35, mutationIntensity: 0.4,
    sectionLen: { 8: 0.2, 16: 1, 32: 0.8 },
    sectionBias: { DROP: 1.2, BUILD: 1.1, BREAKDOWN: 1, TENSION: 0.8, DEVELOPMENT: 1, GROOVE: 1, VALLEY: 0.6, BURST: 0.5 },
    focus: { riff: 1, bass: 0.8, stab: 0.75, lead: 0.45, acid: 0.45, noise: 0.6, atmos: 0.4 },
    sound: { distortion: 0.12, saturation: 0.22, crush: 0.01, filter: 0.5, resonance: 0.35, feedback: 0.3, width: 0.55, noise: 0.01, pressure: 0.49 },
  },
  industrial: {
    name: 'INDUSTRIAL DISCO', color: '#00e5ff',
    bpm: [122, 132], swing: 0.02,
    modes: { phrygian: 1, aeolian: 0.6, phrygdom: 0.4, harmonic: 0.3 },
    progTags: { industrial: 1.3, disco: 0.5, noise: 0.4 },
    kickStyles: { four: 0.8, broken: 0.5, gallop: 0.3, half: 0.1 },
    bassStyles: { syncop: 1, offbeat: 0.8, rolling: 0.6, octave: 0.3, pump: 0.5, sustained: 0.1 },
    riffStyles: { stutter: 0.8, sixteenth: 0.7, pedal: 0.9, tresillo: 0.6, octave: 0.3, call: 0.3 },
    hatStyles: { house: 0.3, garage: 0.1, sixteen: 1, broken: 0.6, offbeat: 0.5, swing: 0.1 },
    syncopation: 0.75, octaveJumps: 0.3, chromatic: 0.35, density: 0.7, hypnotic: 0.8,
    breakdownLove: 0.35, chaos: 0.35, aggression: 0.75, acidity: 0.35, noiseLove: 0.7, popness: 0.15,
    abruptness: 0.3, mutationIntensity: 0.45,
    sectionLen: { 8: 0.15, 16: 0.8, 32: 1 },
    sectionBias: { DROP: 0.8, BUILD: 0.8, BREAKDOWN: 0.6, TENSION: 1.3, DEVELOPMENT: 1.1, GROOVE: 1.3, VALLEY: 0.8, BURST: 0.8 },
    focus: { riff: 0.6, bass: 0.9, stab: 0.5, lead: 0.15, acid: 0.4, noise: 1, atmos: 0.5 },
    sound: { distortion: 0.12, saturation: 0.24, crush: 0.03, filter: 0.5, resonance: 0.45, feedback: 0.45, width: 0.4, noise: 0.04, pressure: 0.52 },
  },
  acid: {
    name: 'ACID PSYCHOSIS', color: '#c6ff00',
    bpm: [124, 134], swing: 0.08,
    modes: { phrygian: 0.8, aeolian: 0.6, dorian: 0.6, phrygdom: 0.4 },
    progTags: { acid: 1.4, industrial: 0.3 },
    kickStyles: { four: 1, broken: 0.15, gallop: 0.1, half: 0.05 },
    bassStyles: { sustained: 0.6, offbeat: 0.7, rolling: 0.4, syncop: 0.5, octave: 0.3, pump: 0.4 },
    riffStyles: { pedal: 0.6, sixteenth: 0.6, stutter: 0.5, tresillo: 0.4, call: 0.3, octave: 0.3 },
    hatStyles: { house: 0.6, garage: 0.25, sixteen: 0.9, offbeat: 0.8, swing: 0.6, broken: 0.2 },
    syncopation: 0.6, octaveJumps: 0.5, chromatic: 0.45, density: 0.6, hypnotic: 0.9,
    breakdownLove: 0.3, chaos: 0.45, aggression: 0.6, acidity: 1, noiseLove: 0.3, popness: 0.1,
    abruptness: 0.15, mutationIntensity: 0.6,
    sectionLen: { 8: 0.1, 16: 0.6, 32: 1 },
    sectionBias: { DROP: 0.7, BUILD: 0.7, BREAKDOWN: 0.6, TENSION: 1.2, DEVELOPMENT: 1.5, GROOVE: 1.1, VALLEY: 0.7, BURST: 0.4 },
    focus: { riff: 0.25, bass: 0.5, stab: 0.2, lead: 0.2, acid: 1.4, noise: 0.35, atmos: 0.6 },
    sound: { distortion: 0.12, saturation: 0.18, crush: 0.0, filter: 0.5, resonance: 0.7, feedback: 0.55, width: 0.6, noise: 0.01, pressure: 0.42 },
  },
  pop: {
    name: 'BROKEN POP MACHINE', color: '#ffb300',
    bpm: [112, 122], swing: 0.1,
    modes: { aeolian: 0.8, dorian: 0.8, mixolydian: 0.7, harmonic: 0.2 },
    progTags: { pop: 1.5, destroyer: 0.4, disco: 0.6 },
    kickStyles: { four: 0.7, broken: 0.45, half: 0.3, gallop: 0.2 },
    bassStyles: { octave: 0.8, offbeat: 0.6, syncop: 0.7, rolling: 0.3, pump: 0.4, sustained: 0.3 },
    riffStyles: { call: 1, octave: 0.6, tresillo: 0.6, stutter: 0.5, sixteenth: 0.3, pedal: 0.2 },
    hatStyles: { house: 1.0, garage: 0.6, swing: 0.8, broken: 0.6, offbeat: 0.6, sixteen: 0.4 },
    syncopation: 0.6, octaveJumps: 0.6, chromatic: 0.1, density: 0.55, hypnotic: 0.4,
    breakdownLove: 0.6, chaos: 0.4, aggression: 0.45, acidity: 0.15, noiseLove: 0.25, popness: 1,
    abruptness: 0.75, mutationIntensity: 0.5,
    sectionLen: { 8: 0.5, 16: 1, 32: 0.35 },
    sectionBias: { DROP: 1, BUILD: 0.9, BREAKDOWN: 1.2, TENSION: 0.6, DEVELOPMENT: 0.9, GROOVE: 0.9, VALLEY: 0.6, BURST: 1 },
    focus: { riff: 0.6, bass: 0.6, stab: 0.8, lead: 1.2, acid: 0.15, noise: 0.25, atmos: 0.5 },
    sound: { distortion: 0.12, saturation: 0.18, crush: 0.02, filter: 0.5, resonance: 0.3, feedback: 0.35, width: 0.7, noise: 0.01, pressure: 0.39 },
  },
  noise: {
    name: 'TOTAL NOISE', color: '#ff5a1f',
    bpm: [126, 140], swing: 0.0,
    modes: { phrygian: 1, phrygdom: 0.7, harmonic: 0.4, aeolian: 0.3 },
    progTags: { noise: 1.5, industrial: 0.6 },
    kickStyles: { four: 0.6, broken: 0.8, gallop: 0.3, half: 0.3 },
    bassStyles: { rolling: 0.8, syncop: 0.7, pump: 0.5, octave: 0.3, offbeat: 0.4, sustained: 0.3 },
    riffStyles: { stutter: 1, sixteenth: 0.6, pedal: 0.7, tresillo: 0.4, octave: 0.2, call: 0.1 },
    hatStyles: { house: 0.15, garage: 0.05, broken: 1, sixteen: 0.8, offbeat: 0.2, swing: 0.1 },
    syncopation: 0.8, octaveJumps: 0.4, chromatic: 0.6, density: 0.8, hypnotic: 0.5,
    breakdownLove: 0.4, chaos: 0.75, aggression: 1, acidity: 0.3, noiseLove: 1, popness: 0.0,
    abruptness: 0.8, mutationIntensity: 0.75,
    sectionLen: { 8: 0.7, 16: 1, 32: 0.3 },
    sectionBias: { DROP: 1, BUILD: 0.6, BREAKDOWN: 0.5, TENSION: 1.4, DEVELOPMENT: 0.8, GROOVE: 0.8, VALLEY: 0.5, BURST: 1.8 },
    focus: { riff: 0.5, bass: 0.7, stab: 0.3, lead: 0.1, acid: 0.4, noise: 1.6, atmos: 0.5 },
    sound: { distortion: 0.3, saturation: 0.32, crush: 0.08, filter: 0.5, resonance: 0.5, feedback: 0.5, width: 0.45, noise: 0.06, pressure: 0.63 },
  },
};

export const PERSONALITY_IDS = Object.keys(PERSONALITIES);

function blendValue(values, weights) {
  const first = values[0];
  if (typeof first === 'number') return values.reduce((s, v, i) => s + v * weights[i], 0);
  if (Array.isArray(first)) return first.map((_, k) => values.reduce((s, v, i) => s + v[k] * weights[i], 0));
  if (first && typeof first === 'object') {
    const keys = new Set(values.flatMap((v) => Object.keys(v)));
    const out = {};
    for (const k of keys) out[k] = values.reduce((s, v, i) => s + (v[k] || 0) * weights[i], 0);
    return out;
  }
  return first;
}

// mix: { destroyer: 1, acid: 0.4, ... } -> blended personality object
export function blendPersonality(mix) {
  const ids = PERSONALITY_IDS.filter((id) => (mix[id] || 0) > 0.001);
  if (!ids.length) ids.push('destroyer');
  const raw = ids.map((id) => mix[id] || (ids.length === 1 ? 1 : 0));
  const total = raw.reduce((a, b) => a + b, 0) || 1;
  const w = raw.map((r) => r / total);
  const profiles = ids.map((id) => PERSONALITIES[id]);
  const out = {};
  for (const k of Object.keys(PERSONALITIES.destroyer)) {
    if (k === 'name' || k === 'color') continue;
    out[k] = blendValue(profiles.map((p) => p[k]), w);
  }
  const dominant = ids[w.indexOf(Math.max(...w))];
  out.name = ids.length === 1 ? PERSONALITIES[dominant].name : ids.map((id) => PERSONALITIES[id].name.split(' ').pop()).join(' × ');
  out.dominant = dominant;
  out.mix = Object.fromEntries(ids.map((id, i) => [id, w[i]]));
  out.color = PERSONALITIES[dominant].color;
  return out;
}
