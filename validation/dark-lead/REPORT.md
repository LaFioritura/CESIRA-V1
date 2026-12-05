# PLASTIC HELL: dark lead (dragged, polyphonic, atmospheric)

* **Before:** commit `0f7f896`. **Restore:** `git checkout 0f7f896 -- plastic-hell`, or simply press **LEAD → CLASSIC** in the app.
* **User request:** "darker, more atmospheric, dragged and polyphonic leads"; "don't break it".

## How it was done without touching the composition

The brain composes exactly as before. It listens, decides, and writes the lead melody.

The new voicing is applied **after** every decision, on the final lead notes only. It uses no randomness and changes no decision. **Measured:** same seed, DARK vs CLASSIC, 400 bars × 2 seeds: **0 bars** where any other voice differs.

## What the dark lead does

**Notes** (`src/brain/leadvoice.js`):

* **Dragged:** each note is held into the next one (legato). The last one spills over the bar line. Average length 2.8 → **5.4 steps**.
* **Polyphonic:** long notes get one or two chord tones **under** the melody, so the melody always stays on top. Busy hooks stay single, to avoid mud. There were 500 chord tones for 439 melody notes.
* **Lower register** (second round, "lower notes for the leads in general"): the melody moves down an octave and stays between C3 and A#4. Seeds 77, 23 and 101 × 400 bars: CLASSIC averages A#5 (A4–A#6); DARK averages **E4** (A3–A#4). Chord tones never go below E3 (fourth round; A2 before), where the bass lives, and a low melody gets only one.

**Sound** (worklet, `LeadVoice`, `lead.dark` = 1):

* closed filter (max ~8 kHz instead of ~18 kHz) that **opens slowly with the note**, like a breath rather than a pluck;
* FM softened by 45 %;
* slower attack (~50 ms) and a **long tail** (~0.9 s instead of 0.12 s);
* slower glide;
* two saws detuned in opposite directions, one per side: a wide, slow chorus;
* slower, later vibrato;
* more reverb (+70 %) and delay (+30 %) on the lead;
* 10 voices instead of 3, for chords plus tails.

## Measurements

Seed 77, SONG form, PUSHED mode, 240 s.

| | CLASSIC | DARK |
|---|---|---|
| Lead alone: spectral centroid | 379 Hz | **237 Hz** (first round) → **209 Hz** (lower register) |
| Lead alone: energy above 2.5 kHz | 0.6 % | **0.2 %** |
| Lead voice alone: stereo width (side/mid) | −13.1 dB | **−8.8 dB** |
| Lead voice alone: tail 0.2–0.7 s after release | −10.5 dB | **−7.8 dB** |
| Full mix: centroid | 731 Hz | 670 Hz |
| Full mix: side/mid | −14.3 dB | −12.1 dB |
| Full mix: peak / clipping | 0.897 / 0 s | 0.897 / 0 s |

## Control

New row **LEAD** in the left column: **DARK · POLY** (default) or **CLASSIC** (the original bright lead). The choice is saved with the session.

## Tests

`npm test`: **180 PASS**, 0 FAIL. No existing test was changed.

**New test W** (2 checks):

* Other voices are identical, notes are dragged, chord tones sit under the melody, and nothing is above F5.
* CLASSIC brings back the original lead and survives save/restore.

**Browser:** the LEAD buttons work, with no page errors.

## Third round: recover what the dark lead had lost

A general check against `0f7f896` showed two costs of the dark, lower lead. First, it had become **legato everywhere**: 52 % of the melody notes were detached before, 0 % after, so rhythmic hooks lost their articulation. Second, it now sat in the **pad's register**: lead 84 % LOWMID, pad 68 % LOWMID.

* **Articulation:** only slow phrases are dragged now. A note whose next note comes within 2 steps keeps its original length (test: 229/229 fast notes unchanged). Detached notes went 0 % → 13 %, which are the fast hook notes. Average length 2.4 → 4.3 steps.
* **Room:** while the dark lead plays, the pad makes room. It is 2.5 dB lower and thinner, with a high-pass up to 520 Hz, and comes back over one bar when the lead stops. Measured on the pad stem: rms −15.2 → −17.6 dB, LOW 19 → 11 %.
* **Unchanged:**
  * the other voices: 0 bars different over 3000;
  * loudness −13.2 dB and dynamics 7.9 dB;
  * no clipping;
  * CPU: audio renders ~10.7× realtime.
