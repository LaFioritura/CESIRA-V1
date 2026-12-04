# PLASTIC HELL: clean sounds, section colours, noise that really turns off

* **Before:** commit `6835272`. **Restore:** `git checkout 6835272 -- plastic-hell`
* **User feedback:** "it never seems to compose with sounds free of effects… even when I choose CLEAN it is never clean"; "I hear noise even when I remove all the noise".

## 1. Where the noise came from

With CLEAN KIT selected, the noise instrument still played. In the 3-minute test render (seed 23) it was active in 14–18 half-second windows. The paths were:

| Path | What happened |
|---|---|
| Negotiation | NOISE "proposes an interruption" to the director. Once accepted, it cut the drums and played a noise chop, often in the first intro. |
| Song plan | Clean kit or not, the plan gave noise a role in 10 % of sections (destroyer). |
| Tension | The "noise wall" before a drop only checked the plan, not the NOISE option. |
| FX | Risers, downlifters and reverse swells were white noise, whatever the option. |

**What changed**

* **NOISE OFF is the default** (button "OFF · CLEAN KIT"). A single gate on the final notes keeps the noise instrument silent, whatever asked for it.
* **Exceptions:** the NOISE personality, NOISE ON, or the human playing it (pads, steps, pattern).
* The negotiation and its random choices are untouched, so the composition follows the same path as before. An accepted interruption becomes a clean stop with no chop.
* No noise wall either.
* With the clean kit, risers, downlifters and swells are **tonal sweeps** (saw/sine), not white noise. The impact keeps only a little noise.

**Result:** noise instrument active in 18 → **0** windows (default), and 14 → **0** (CLEAN + clean kit). Over 5 seeds × 400 bars, 0 noise notes. The NOISE personality still plays it (729 notes).

## 2. Why CLEAN was never clean

CLEAN only lowered the master drive a little. Delay and reverb sends, the DJ's reverb and delay throws, the synths' own drive (riff, acid, bass, lead, stabs), the parallel saturation bus and the DJ's drive swells were all the same in every mode. Every section therefore had the same amount of effects.

**What changed: a colour for every section**

The machine now chooses a **colour** for every section, as part of the composition:

| Colour | Sound | Delay/reverb |
|---|---|---|
| **DRY** | no drive, no saturation, synths' own drive −80 % | 12 % |
| **CLEAR** | almost no drive | 50 % |
| **NATURAL** | a little warmth | 100 % |
| **WIDE** | little drive | 135 % (long tails) |
| **RAW** | the full machine, as before | 100 % |

* **The mix mode weighs the choice:**
  * CLEAN is mostly DRY or CLEAR and never RAW;
  * PUSHED has every colour, RAW 40 %;
  * DESTROYED is ~70 % RAW.
* **The section type weighs it too:** breakdowns lean WIDE, grooves DRY, drops RAW.
* **SONG form:** a part keeps its colour when it comes back, so the chorus always sounds like the chorus (40/40 measured).
* **The colour never changes the notes:** same seed, DRY locked vs AUTO, 0 different bars out of 300.
* **New COLOUR row in the left column:** AUTO (the machine chooses) · DRY · CLEAR · WIDE · RAW (locks every section).
* **When you choose CLEAN, it is heard immediately**, not at the next section.
* **Your choices win:**
  * if you turn DISTORTION, SATURATION or CRUSH up, the colour keeps some drive for 32 bars;
  * your DELAY and REVERB THROWs have their own send, so they pass at full strength even in a DRY section, then fade back after a minute.

**Audio measurements** (240 s, seed 23, SONG form). Stereo side/mid is the "air" from reverb and delay: the lower it is, the drier. Crest is the dynamics.

| | Side/mid | Crest |
|---|---|---|
| CLEAN before | −18.9 dB | 9.9 dB |
| CLEAN now (AUTO) | **−23.8 dB** | **10.9 dB** |
| CLEAN + DRY locked | **−24.2 dB** | **11.1 dB** |
| CLEAN + RAW locked | −18.9 dB (= CLEAN before) | 9.9 dB |
| CLEAN + WIDE locked | −17.3 dB | 10.3 dB |
| PUSHED before | −14.2 dB | 7.8 dB |
| PUSHED now (AUTO) | −17.1 dB | 9.9 dB |

* RAW is identical to the old sound, so nothing is lost: it is one colour among five.
* Renders: 0 s of clipping in all of them.

## 3. Tests

`npm test`: **178 PASS**, 0 FAIL (brain, voices, e2e, layout, DAW, silence). No existing test was changed.

**New test V** (6 checks):

| Check | Result |
|---|---|
| No noise with the clean kit; the NOISE personality keeps it | 0 notes / 729 notes |
| CLEAN mostly dry/clear, DESTROYED mostly raw, PUSHED mixes | clean 70 % dry+clear · destroyed 69 % raw |
| A song part keeps its colour | 40/40 |
| DRY changes the sound, not the notes | 0 different bars |
| Your DISTORTION is respected | clean ≤ 0.3 |
| The colour survives save/restore | ok |

* **Browser:** DELAY THROW, REVERB THROW and MOOG CUTOFF still follow your hand. The COLOUR buttons work, with no page errors.
* **Scripts:**
  * `tests/clean-report.mjs` measures noise and cleanliness for 4 setups;
  * `render-offline.mjs` takes `[mixMode] [colour]`.
