// PLASTIC HELL — TUNING
// One place for every number that shapes the mix and the amount of simultaneous information.
// Refinement rounds should mostly edit this file, then run:
//   node plastic-hell/tests/mix-report.mjs <label>   and   --compare <before> <after>
// (see plastic-hell/REFINEMENT.md)

// ---------------------------------------------------------------- AUDIO MIX (sent to the worklet as params)
export const MIX = {
  // default channel faders
  vol: { kick: 0.82, snare: 0.7, hat: 0.68, bass: 0.64, acid: 0.6, riff: 0.6, stab: 0.44, noise: 0.38, atmos: 0.34, fx: 0.5, lead: 0.5 },
  // per-channel EQ: high-pass / low-pass corner in Hz (0 = off). Carves a lane for each agent.
  hp: { kick: 28, snare: 150, hat: 0, bass: 52, acid: 110, riff: 230, stab: 320, noise: 380, atmos: 300, fx: 120, lead: 340 },
  lp: { kick: 0, snare: 0, hat: 0, bass: 4500, acid: 7000, riff: 11000, stab: 10000, noise: 0, atmos: 5500, fx: 0, lead: 12000 },
  // send multipliers (0.5 = engine default amount)
  dly: { kick: 0.5, snare: 0.4, hat: 0.4, bass: 0.5, acid: 0.5, riff: 0.45, stab: 0.4, noise: 0.5, atmos: 0.4, fx: 0.5, lead: 0.5 },
  rev: { kick: 0.5, snare: 0.32, hat: 0.4, bass: 0.5, acid: 0.4, riff: 0.35, stab: 0.32, noise: 0.4, atmos: 0.3, fx: 0.45, lead: 0.4 },
  // master: how much of the DISTORTION / SATURATION knobs hit the whole mix (the rest drives instruments)
  masterDrive: 0.3,
  masterSat: 0.5,
  reverbHp: 380, // Hz — keeps the reverb out of the low-mids
};

// ---------------------------------------------------------------- BRAIN: SPACE BUDGET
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
