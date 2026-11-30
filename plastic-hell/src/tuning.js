// PLASTIC HELL — TUNING
// One place for every number that shapes the mix and the amount of simultaneous information.
// Refinement rounds should mostly edit this file, then run:
//   node plastic-hell/tests/mix-report.mjs <label>   and   --compare <before> <after>
// (see plastic-hell/REFINEMENT.md)

// ---------------------------------------------------------------- AUDIO MIX (sent to the worklet as params)
export const MIX = {
  // default channel faders
  vol: { kick: 0.78, snare: 0.9, hat: 0.75, bass: 0.76, acid: 0.78, riff: 0.9, stab: 0.62, noise: 0.3, atmos: 0.46, fx: 0.42, lead: 0.64 },
  // per-channel EQ: high-pass / low-pass corner in Hz (0 = off). Carves a lane for each agent.
  hp: { kick: 28, snare: 120, hat: 0, bass: 52, acid: 110, riff: 230, stab: 320, noise: 380, atmos: 300, fx: 120, lead: 340 },
  lp: { kick: 0, snare: 0, hat: 15500, bass: 4500, acid: 6500, riff: 9000, stab: 9000, noise: 7500, atmos: 5500, fx: 9000, lead: 10000 },
  // send multipliers (0.5 = engine default amount)
  dly: { kick: 0.5, snare: 0.08, hat: 0.4, bass: 0.5, acid: 0.5, riff: 0.45, stab: 0.4, noise: 0.5, atmos: 0.4, fx: 0.5, lead: 0.5 },
  rev: { kick: 0.5, snare: 0.14, hat: 0.4, bass: 0.5, acid: 0.4, riff: 0.35, stab: 0.32, noise: 0.4, atmos: 0.3, fx: 0.45, lead: 0.4 },
  // master: how much of the DISTORTION / SATURATION knobs hit the whole mix (the rest drives instruments)
  masterDrive: 0.3,
  masterSat: 0.35,
  reverbHp: 380, // Hz — keeps the reverb out of the low-mids
};

// ---------------------------------------------------------------- BRAIN: SPACE BUDGET
// ---------------------------------------------------------------- SNARE BEHAVIOUR (the snare must behave like a snare)
export const SNARE = {
  dry: true, // one dry snare voice: clap lanes are played by the snare (no clap layering)
  strictBackbeat: true, // always on 2 and 4 (steps 4 and 12) when the groove plays; nothing else loud in between
  ghosts: false, // random ghost notes
  perc: 0.15, // probability scale of the metallic perc lane
  fillAtSectionEnd: true, // fills only on the last bar of a section (builds keep their roll)
  phraseFillChance: 0.2, // occasional small fill at the end of an 8-bar phrase
};

export const LIBRARY_BIAS = 0.9; // share of new parts taken from the hand-written library (the rest is generated)

export const SPACE = {
  // maximum simultaneous non-drum layers (bass, acid, riff, stab, lead, atmos, noise) by section energy
  budget: [[0.4, 2], [0.65, 3], [0.85, 3], [1.01, 4]],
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
  atmosOutsideRoom: -4, // pad when it is not in INTRO/BREAKDOWN/VALLEY
  hatEnergySlope: 3, // hats: dB per unit of energy away from 0.7 (quieter in calm sections)
  breakdownKick: -4,
  lowEndYield: -3, // acid under a leading bass (and vice versa: -1.5)
  rampSteps: 8, // gain moves glide over half a bar
  clamp: [-12, 3],
};
