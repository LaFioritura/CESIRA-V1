// SECTION COLOUR — music needs shades: not every section is drenched in delay, reverb and drive.
// Each section gets a colour: how clean the sound is (auto.clean: 0 = as designed, 1 = no drive / saturation / noise bed)
// and how wet it is (auto.wet: the base send to delay and reverb; DJ throws still pass on top).
// The mix mode weighs the choice; in SONG form the same part of the same song keeps its colour (the chorus sounds like the chorus).
export const COLOURS = {
  dry: { label: 'DRY', clean: 1, wet: 0.12, say: 'no effects, no drive' },
  clear: { label: 'CLEAR', clean: 0.8, wet: 0.5, say: 'a little room, no drive' },
  natural: { label: 'NATURAL', clean: 0.35, wet: 1, say: 'room and a touch of warmth' },
  wide: { label: 'WIDE', clean: 0.45, wet: 1.35, say: 'long reverb and echoes, little drive' },
  raw: { label: 'RAW', clean: 0, wet: 1, say: 'the full machine, drive and effects' },
};
export const COLOUR_IDS = Object.keys(COLOURS);
const MODE_W = {
  clean: { dry: 0.36, clear: 0.42, natural: 0.15, wide: 0.07, raw: 0 },
  pushed: { dry: 0.12, clear: 0.18, natural: 0.25, wide: 0.12, raw: 0.33 },
  destroyed: { dry: 0.04, clear: 0.04, natural: 0.12, wide: 0.1, raw: 0.7 },
};
const SECTION_BIAS = {
  BREAKDOWN: { wide: 2.2, dry: 0.6 }, INTRO: { wide: 1.4, clear: 1.3 }, VALLEY: { wide: 1.6, clear: 1.2 },
  DROP: { raw: 1.5, dry: 0.7 }, BURST: { raw: 2, dry: 0.3 }, RELEASE: { natural: 1.3 },
  GROOVE: { dry: 1.5, clear: 1.3 }, DEVELOPMENT: { clear: 1.3, natural: 1.2 }, TENSION: { raw: 1.3, dry: 0.8 }, BUILD: { natural: 1.3, dry: 0.5 },
};
// a deterministic hash: the colour must not consume the brain's random stream (same seed → same music as before)
export function hash01(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; }
export function pickColour(b, sec) {
  if (b.colourLock && COLOURS[b.colourLock]) return b.colourLock;
  const key = sec.part ? `${b.seed}:${sec.songN}:${sec.part}` : `${b.seed}:${sec.start}`;
  const W = { ...((b.gov && b.gov.colourWeights(b.mixMode)) || MODE_W[b.mixMode] || MODE_W.pushed) }; const bias = SECTION_BIAS[sec.type] || {};
  for (const k of Object.keys(W)) W[k] *= bias[k] ?? 1;
  const tot = Object.values(W).reduce((a, x) => a + x, 0); let r = hash01(key) * tot;
  for (const [k, w] of Object.entries(W)) { r -= w; if (r <= 0) return k; }
  return 'natural';
}
// the automation for a section start: a short ramp so the colour changes on the downbeat without a click
export function colourAuto(b, sec) {
  const id = pickColour(b, sec); const C = COLOURS[id];
  let clean = C.clean; const ut = b.userTouched || {};
  if (['m.distortion', 'm.saturation', 'm.crush'].some((k) => b.bar - (ut[k] ?? -999) < 32)) clean = Math.min(clean, 0.3); /* the human just asked for drive: keep it */
  const changed = id !== b.colour; b.colour = id;
  if (changed) b.say('mix', `Colour → ${C.label}: ${C.say}`);
  return [{ s: 0, key: 'auto.clean', to: clean, dur: 8 }, { s: 0, key: 'auto.wet', to: C.wet, dur: 8 }];
}
