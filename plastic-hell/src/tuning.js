// PLASTIC HELL — TUNING
// One place for every number that shapes the mix and the amount of simultaneous information.
// Refinement rounds should mostly edit this file, then run:
//   node plastic-hell/tests/mix-report.mjs <label>   and   --compare <before> <after>
// (see plastic-hell/REFINEMENT.md)

// ---------------------------------------------------------------- AUDIO MIX (sent to the worklet as params)
export const MIX = {
  // default channel faders
  vol: { kick: 0.8, snare: 0.76, hat: 0.6, bass: 0.95, acid: 0.62, riff: 0.86, stab: 0.95, noise: 0.42, atmos: 0.62, fx: 0.3, lead: 0.76 }, // pad, bass and drums in front; acid, hats and snare lower
  // per-channel EQ: high-pass / low-pass corner in Hz (0 = off). Carves a lane for each agent.
  hp: { kick: 28, snare: 170, hat: 0, bass: 45, acid: 110, riff: 260, stab: 320, noise: 300, atmos: 240, fx: 120, lead: 340 },
  lp: { kick: 0, snare: 0, hat: 15500, bass: 9000, acid: 6500, riff: 9000, stab: 9000, noise: 7500, atmos: 5500, fx: 9000, lead: 10000 },
  // stereo fingerprint: each agent has its own place (riff and stabs are stereo voices, the low end stays centred)
  pan: { kick: 0, snare: 0, hat: 0.12, bass: 0, acid: 0.2, riff: 0, stab: 0, noise: -0.12, atmos: 0, fx: 0, lead: -0.24 },
  // send multipliers (0.5 = engine default amount)
  dly: { kick: 0.5, snare: 0.08, hat: 0.4, bass: 0.5, acid: 0.5, riff: 0.45, stab: 0.4, noise: 0.5, atmos: 0.4, fx: 0.5, lead: 0.5 },
  rev: { kick: 0.5, snare: 0.14, hat: 0.4, bass: 0.5, acid: 0.4, riff: 0.35, stab: 0.32, noise: 0.4, atmos: 0.3, fx: 0.45, lead: 0.4 },
  // master: how much of the DISTORTION / SATURATION knobs hit the whole mix (the rest drives instruments)
  masterDrive: 0.12,
  masterSat: 0.35,
  reverbHp: 380, // Hz — keeps the reverb out of the low-mids
};

// ---------------------------------------------------------------- BRAIN: SPACE BUDGET
// ---------------------------------------------------------------- MUSICAL IDENTITY per personality
// core agents establish the identity immediately; support agents enter by musical context.
export const IDENTITY = {
  destroyer: { core: ['kick', 'snare', 'hat', 'bass', 'riff', 'stab'], support: ['acid', 'noise', 'lead', 'fx', 'atmos'], mixMode: 'pushed' },
  industrial: { core: ['kick', 'snare', 'hat', 'bass', 'noise', 'riff'], support: ['stab', 'acid', 'fx', 'atmos', 'lead'], mixMode: 'pushed' },
  acid: { core: ['kick', 'snare', 'hat', 'bass', 'acid'], support: ['riff', 'noise', 'stab', 'fx', 'atmos', 'lead'], mixMode: 'pushed' },
  pop: { core: ['kick', 'snare', 'hat', 'bass', 'lead', 'stab'], support: ['riff', 'acid', 'fx', 'atmos', 'noise'], mixMode: 'clean' },
  noise: { core: ['kick', 'snare', 'hat', 'bass', 'noise', 'riff'], support: ['acid', 'stab', 'fx', 'atmos', 'lead'], mixMode: 'destroyed' },
};
export const RIG = {
  moogPlaysHooks: 0.3, // in drops/releases the bass may play a riff from the library instead of a bassline
};

// ---------------------------------------------------------------- MIX BEHAVIOURS (context-sensitive, not fixed limits)
// tone = the worklet's low-end intelligence + mid identity bus (see plastic-worklet.js): sub level (dB), generated bass harmonics,
// low-band compressor threshold/ratio, parallel mid saturation mix/drive, formant amount, 290 Hz mud cut (dB). noise = noise role weight.
// budget = max simultaneous non-drum layers by section energy, scaled by the DENSITY macro (×0.55 … ×1.45)
export const MIX_MODES = {
  clean: { label: 'CLEAN', budget: [[0.45, 2], [0.75, 3], [1.01, 3]], maxMid: 2, bgKeep: 0.5, avoidSnare: ['stab', 'riff'], midArbitration: 'strict', atmosSections: ['INTRO', 'BREAKDOWN', 'VALLEY'], masterDrive: 0.1, masterSat: 0.25, driveMul: 0.8, pressure: 0.45, crush: 0, distortion: 0.1, saturation: 0.2, gainDb: 0,
    tone: { subGain: -1.5, bassHarm: 0.3, lowThr: 0.12, lowRatio: 3.5, kickTail: 0.45, midMix: 0.14, midDrive: 0.25, formant: 0.25, mud: -3 }, noise: 0.8 },
  pushed: { label: 'PUSHED', budget: [[0.45, 3], [0.75, 4], [1.01, 5]], maxMid: 3, bgKeep: 0.72, avoidSnare: ['stab'], midArbitration: 'soft', atmosSections: ['INTRO', 'BREAKDOWN', 'VALLEY', 'DEVELOPMENT'], masterDrive: 0.32, masterSat: 0.5, driveMul: 1.25, pressure: 0.62, crush: 0, distortion: 0.42, saturation: 0.5, gainDb: 2.5,
    tone: { subGain: -2.5, bassHarm: 0.55, lowThr: 0.09, lowRatio: 4.5, kickTail: 0.6, midMix: 0.34, midDrive: 0.5, formant: 0.45, mud: -2.5 }, noise: 1.15 },
  destroyed: { label: 'DESTROYED', budget: [[0.45, 4], [0.75, 6], [1.01, 7]], maxMid: 4, bgKeep: 0.9, avoidSnare: [], midArbitration: 'off', atmosSections: ['INTRO', 'BREAKDOWN', 'VALLEY', 'DEVELOPMENT', 'TENSION', 'GROOVE'], masterDrive: 0.7, masterSat: 0.85, driveMul: 1.8, pressure: 0.8, crush: 0.1, distortion: 0.78, saturation: 0.8, gainDb: 5,
    tone: { subGain: -3, bassHarm: 0.8, lowThr: 0.08, lowRatio: 5, kickTail: 0.55, midMix: 0.6, midDrive: 0.85, formant: 0.6, mud: -1.5 }, noise: 1.5 },
};

// ---------------------------------------------------------------- SNARE BEHAVIOUR (the snare must behave like a snare)
export const SNARE = {
  dry: true, // one dry snare voice: clap lanes are played by the snare (no clap layering)
  strictBackbeat: true, // always on 2 and 4 (steps 4 and 12) when the groove plays; nothing else loud in between
  ghosts: false, // random ghost notes
  perc: 0.15, // probability scale of the metallic perc lane
  fillAtSectionEnd: true, // fills only on the last bar of a section (builds keep their roll)
  phraseFillChance: 0.2, // occasional small fill at the end of an 8-bar phrase
};

// ---------------------------------------------------------------- MOTIF OBSESSION
export const OBSESSION = {
  promoteBars: 16, // foreground bars needed before an idea becomes a theme
  decay: 0.0012, // importance lost per bar
  retirePlays: 260, // a theme retires after this many bars heard
  absence: [24, 96], // bars of absence before a theme is due to return (important themes return sooner)
  maxThemes: 16,
};

export const LIBRARY_BIAS = 0.9; // legacy (kept for fromLibrary); the brain now uses SOURCES below

// ---------------------------------------------------------------- CREATIVE SOURCES (relative weights, modulated by context)
export const SOURCES = {
  base: { library: 1, procedural: 0.9, developed: 1, human: 1.2 },
  establishBars: 48, // the vocabulary dominates while the identity is being established
}; // share of new parts taken from the hand-written library (the rest is generated)

export const SPACE = {
  // maximum simultaneous non-drum layers (bass, acid, riff, stab, lead, atmos, noise) by section energy
  budget: [[0.5, 1], [0.8, 2], [1.01, 2]],
  // at most this many mid-band voices (riff / stab / lead) at once, and only one of them in the foreground
  maxMid: 2,
  // ATMOS only lives where there is room
  atmosSections: ['INTRO', 'BREAKDOWN', 'VALLEY'],
  // background agents keep only this share of their notes
  bgKeep: 0.5,
  // rhythmic arbitration: lower-priority mid voices drop notes that collide with these
  avoidSnare: ['stab', 'riff'], // never stack a stab/riff hit on the backbeat
  midPriority: ['riff', 'lead', 'stab'], // default order when nobody is in the foreground
};

// ---------------------------------------------------------------- BRAIN: MIX ENGINEER (role-based gain, dB)
// Applied as an automatic offset on top of the human faders (`<agent>.again` in the worklet).
export const MIXENG = {
  background: -5, // a background layer sits this far under the front
  drumBackground: -1,
  frontBoost: 1, // the leading mid voice
  noise: -3, // NOISE agent outside BURST/TENSION
  noiseBurst: 0,
  fx: -1.5,
  atmosOutsideRoom: -2, // pad when it is not in INTRO/BREAKDOWN/VALLEY
  // BALANCE (dB, after the role offsets): pad, bass and drums carry the music; acid, hats and snare noise sit lower
  balance: { snare: -4.5, hat: -2.5, bass: 4.5, atmos: 7, acid: -3.5, riff: -3, lead: -2.5 },
  hatEnergySlope: 3, // hats: dB per unit of energy away from 0.7 (quieter in calm sections)
  breakdownKick: -4,
  lowEndYield: -3, // acid under a leading bass (and vice versa: -1.5)
  rampSteps: 8, // gain moves glide over half a bar
  clamp: [-12, 3],
};

// ---------------------------------------------------------------- PERSONALITY SOUND PROFILES
// Each personality bends the engine's tone (added to MIX_MODES[mode].tone) and the weight of its instruments (dB, added
// by the mix engineer). The personality decides what the machine sounds like, not only what it plays.
export const PERSONA_MIX = {
  destroyer: { tone: { midMix: 0.05, formant: 0.05 }, gain: { riff: 1, stab: 0.5 } },
  industrial: { tone: { bassHarm: 0.15, formant: 0.15, midDrive: 0.1, mud: -0.5 }, gain: { noise: 3, hat: -1.5, snare: 0.5, riff: -1, acid: -1 } },
  acid: { tone: { midMix: -0.06 }, gain: { acid: 3, riff: -2, stab: -1.5 } },
  pop: { tone: { midDrive: -0.2, formant: -0.15, subGain: 1 }, gain: { lead: 2.5, stab: 1, noise: -3, acid: -2 } },
  noise: { tone: { midDrive: 0.2, bassHarm: 0.2 }, gain: { noise: 4, fx: 2, hat: -1 } },
};
