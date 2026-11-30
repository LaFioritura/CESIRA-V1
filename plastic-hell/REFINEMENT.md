# PLASTIC HELL — Refinement workflow

The machine works. What remains is taste. Each refinement round follows the same loop, so that we are always comparing measured results rather than impressions alone.

```
listen (human) ──▶ write the problem in plain words ──▶ change numbers in src/tuning.js (or a rule in the brain)
      ▲                                                                     │
      └── A/B mp3 (same seed) ◀── mix-report --compare ◀── brain tests stay green
```

## Tools

| Command | What it gives you |
|---|---|
| `node plastic-hell/tests/mix-report.mjs <label> [sec] [seed] [personality]` | Renders the full mix and each of the 11 agents soloed, all with the same seed. Reports how many layers play at once, per-agent level and spectrum, the most masking pairs, the master's band balance and its crest factor. Saved to `plastic-hell/reports/<label>.json`. |
| `node plastic-hell/tests/mix-report.mjs --compare <a> <b>` | Before → after table for two rounds. |
| `plastic-hell/tests/listen.sh <label> [sec] [seed] [personality]` | MP3 for listening (`reports/<label>.mp3`). Use the same seed for A/B: the brain is deterministic, so the structure stays comparable as long as the rules don't change. |
| `npm run test:brain` / `npm run test:e2e` | Guard rails. Taste changes must not break memory, interdependence, recovery or scheduling. |

## Where to turn the screws

* **`src/tuning.js` → `MIX`**: faders, per-channel high-pass and low-pass (each agent gets its own frequency lane), delay and reverb sends, how much of DISTORTION and SATURATION hits the master versus the instruments, and the reverb high-pass.
* **`src/tuning.js` → `SPACE`**: the layer budget by energy, the maximum number of mid-band voices, which sections may contain the pad, how much background agents keep, and backbeat ownership.
* **Brain rules**:
  * `director.js`: the `PRESENCE` table, the section graph and `automationFor`, which sets the level, filter and brightness narrative per section.
  * `brain.js`: `enforceBudget` and `arbitrate` (who speaks on each step).
* **Sounds**: one voice class per agent in `src/audio/plastic-worklet.js`, with default timbres in `TIMBRE` in `brain.js`.

## Round log

| Round | Change | Avg layers | % time > 5 layers | Crest dB | Worst masking pairs |
|---|---|---|---|---|---|
| r0 baseline | – | 5.12 | 62 % | 6.8 | snare/stab 35, snare/riff 34, riff/stab 29, riff/atmos 26 |
| r1 space | Layer budget, max 2 mid voices (only 1 in front), pad only in intro/breakdown/valley, background agents thinned, backbeat owned by the snare, mid-band step arbitration, per-channel EQ lanes, less master distortion/saturation, reverb kept out of the low-mids | 3.67 | 19 % | 8.1 | kick/bass 23, snare/riff 21, riff/atmos 11 |
| m1 mix | Stacked distortion removed (gentler channel drive, bass voice, timbre drives), softer hats & noise agent, low-pass on harsh channels, crusher & noise bed almost off by default, less master saturation; **mix engineer** in the brain: role-based auto gain per agent (`<agent>.again`, background −5 dB, front +1, noise/fx/pad tucked, hats follow energy) on top of human faders | 3.87 | 14 % | 8.5 | kick/bass 20, snare/riff 19 — AIR band 6 % → 2 % |
| m2 drums | Hats rebuilt (wider band, more body), new CRASH voice used by the brain on every real arrival + ride in drops, snare with more crack and level, less sidechain on hats/snare, compressor detector high-passed so the kick no longer squashes snare & hats | 3.95 | 15 % | 8.4 | snare ≈ kick level (−16.8 vs −16.6 dB), hats −21 dB (were −26) |

Notes per 3 minutes (seed 23): 4465 → 2693.

### Composition rounds (`node plastic-hell/tests/composition-report.mjs [min] [seed] [personality]`)

| Round | Change | Motifs / 10 min | Bass stretch (avg / max bars) | Riff pitches per bar |
|---|---|---|---|---|
| c0 | – | 46 | 27 / 72 | 3.3 (random contour) |
| C1 grammar | Hooks built from repeated cells (A A A A′) with a 2–3-note palette; idiomatic basslines; slower harmony (2–4 bars per chord); one riff + bass theme per act that returns in almost every section; longer sections; far fewer new motifs / mutations; hypnotic holds | 27 | 33 / 80 | 1.9 |

### Library rounds

| Round | Change |
|---|---|
| L1 library | `src/library/parts.js`: **231 hand-written parts** (20 kick, 20 snare/clap, 22 hat, 45 bass, 54 riff, 16 stab, 16 lead, 16 acid, 22 progressions) in compact notation (`notation.js`). Agents take 90 % of new parts from it (`LIBRARY_BIAS` in tuning.js), picked by personality, energy and novelty, then varied by the brain. `src/library/sounds.js`: **352 named sounds** (88 archetypes × 4 variants) on new voice parameters (wave, sub, glide, octave layer, attack/release, LP/BP filter, kick pitch, snare snap). The brain picks a palette per act and evolves it; the human browses ◀ ▶ 🎲 in SOUND LAB. Reference track: `tests/reference.mjs`. |

| R1 rig | **PH-2001 RIG**: new Moog-style monosynth on the bass channel (3 drifting oscillators, soft drive, nonlinear 2× oversampled ladder, filter envelope, glide); cleaner drum-machine presets; clean master by default (distortion/saturation/crush/noise near zero). The rig plays drum machine + Moog + rare chords (+ one signature voice per personality); the other agents start off. **PERFORMER** agent rides the knobs (Moog cutoff journeys, resonance swells, envelope/decay tweaks, hat-decay rides, DJ filter dips, delay/reverb throws, bass kill before drops), visible in the DJ tab. Mix: avg layers 3.06, never > 5, crest 10.3 dB, low-mids 9 %. |

To grow the library, add lines to `parts.js` / `sounds.js`: every entry is parsed at start-up and validated by `npm run test:brain`.

## Backlog (proposed order, to confirm by ear)

1. **Kick ↔ bass.** Still the top masking pair. Options:
   * tune the kick and the bass root so they don't sit on the same fundamental;
   * a stronger, shorter sidechain on the bass;
   * a "bass enters after the kick" rule (an offbeat preference in the bass styles).
2. **Brightness and air.** The highs dropped after round 1. Options:
   * hats with more body and less harsh air;
   * riff and stab brighter in the drops only (automation already exists, the amounts need tuning);
   * a controlled noise layer for sparkle.
3. **The riff as the protagonist.** In French electro one motif must dominate. Options:
   * longer *hypnotic* stretches with filter movement instead of new notes;
   * fewer new motifs per section (the `newMotif` / `develop` weights in `phraseDecision`).
4. **Dynamics between sections.** More contrast:
   * true drops after a pause;
   * breakdowns with only 1–2 elements.
5. **Per-instrument sound quality.** Go through each voice soloed: kick (punch versus tail), clap, bass (Justice-style distorted saw), stab (disco chord), lead.
6. **Personality-specific tuning.** Each personality could carry its own `SPACE` and `MIX` overrides. For example, TOTAL NOISE could tolerate 5 layers while BROKEN POP stays at 3.

Each item becomes one round: one change at a time, measured and heard.
