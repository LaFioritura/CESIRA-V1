# PLASTIC HELL: pad / bass / drums in front, and interventions that follow the song

* **Before:** commit `0924c93` (app identical to `1285b6f`).
* **Restore:** `git checkout 0924c93 -- plastic-hell package.json`
* **User feedback:** "still too much noise and too much acid, we should favour pads, bass and drums"; "overall it composes well, but when I step in it falls apart and stops composing".

## 1. Why there was more and more acid: a self-reinforcing loop

At every section change the machine updated its "identity": **if the acid had played, its preference for acid went up** (`acidity → 1`). The same happened with noise. That preference then made the acid more likely in the next sections, and so on. The identity is saved in the browser and survives even NEW, so **the app became more acidic the more it was used**.

* The loop is removed: playing acid or noise no longer increases their preference.
* An identity that had already drifted is **brought back into range** on load (acidity and noise ≤ 0.4, density ≤ 0.65).

## 2. Sound balance

**What changed**

| Area | Change |
|---|---|
| Acid | 0.4× weight as protagonist, 0.45× as support, "no role" 2.2× more likely, rarely the chorus hook. With the ACID personality, everything is as before. |
| DJ automation | The resonance swells on the bass that sounded like acid are tamed: swell 0.65–0.8 → 0.42–0.52, build 0.68 → 0.45, tension 0.72 → 0.5, and they are less frequent. Less distortion during builds and drops. No beat repeat or rhythmic gate in SONG form. |
| Noise | No noise intro with the clean kit, and no noise in the first intro: noise is now 0 %. |
| Pads | They come in much more often, in every section type including choruses. The pad is warmer (high-pass 450 → 240 Hz). |
| Mix | Pad +7 dB, bass +4.5 dB, snare −3.5 dB, hats −2.5 dB, acid −3.5 dB, riff −3 dB, lead −2.5 dB. Faders: acid 0.82 → 0.62, pad 0.36 → 0.62, hats 0.70 → 0.60, snare 0.85 → 0.76. |
| Saved sessions | They get the new faders. |

**Measurements**

Brain notes, SONG form, 4 seeds × 600 bars:

| Bars where it plays | Before | After |
|---|---|---|
| Acid | 28 % | **16 %** |
| Acid as protagonist | 17 % | **10 %** |
| Noise | 0–1 % | **0 %** |
| Pad | 12 % | **21 %** (a long pad is counted only in the bar where it starts) |
| Kick / bass | 73 / 82 % | **81 / 85 %** |

Audio, `mix-report` SONG, destroyer seed 23, 240 s:

| | Before | After |
|---|---|---|
| Pad (time / level when it plays) | 35 % / −28.3 dB | **48 % / −17.2 dB** |
| Snare / hats | −12.7 / −16.0 dB | **−13.7 / −17.7 dB** |
| Master SUB + LOW (bass and kick) | 48 % | **58 %** |
| Master MID | 26 % | 20 % |
| Master HIGH + AIR (where the drum noise lives) | 15 % | **10 %** |

## 3. Interventions: from "breaking" to "accompanying"

**Measured problem** (`tests/intervene.mjs`, 6 seeds × 2 moments, 160 bars after the intervention):

* A forced section put the music **outside the song** for 15–23 bars and lost parts.
* A user making 6 edits **kept the voices locked** for 79 agent-bars: the brain could not compose on them. A single drum edit locked them for 38.

**What changed**

| Intervention | Before | After |
|---|---|---|
| Force a section (ARRANGE) in SONG form | A section outside the song | It becomes **a part of the song**. DROP → the next chorus, BREAKDOWN → the bridge, BUILD → the pre-chorus, GROOVE → the verse. If the song has no such part left, one is inserted before the outro. "NOW" lands on the phrase (even bar), not mid-phrase. |
| An idea of yours (pattern, steps, tap) in a verse or chorus | It stayed locked and pushed itself to the front | It **becomes the idea of that part** and comes back in the next verse or chorus. |
| Default policy | PERSIST (edits locked the brain out for ~30 bars) | **TEMP**: the edit lives in the current part; after that the brain composes again. PERSIST and LEARNED are still in the panel. Saved sessions also switch to TEMP. |
| MUTATE button (and key M) | Chaos mutation of **all** voices at 55 % | **VARY**: a gentle variation of the voice that is leading. The full mutations are still in the MUTATE grid. |
| DJ · DELAY THROW / REVERB THROW | Dead | They work. |
| DJ knobs | They jumped back after 3 s | They stay where you put them (they are yours for a minute). |
| PERSONALITY sliders | They did nothing without INJECT BLEND | They apply on their own half a second after you let go. |

**Measurements** (same experiment):

| Scenario | Locked agent-bars | Bars outside the song | Song parts |
|---|---|---|---|
| Drum step edit | 38 → **10** | 0 → 0 | 13.3 → 12.7 |
| Tap inject | 39 → **8** | 0 → 0 | 13.5 → 13.0 |
| Force DROP (next) | 7 → 5 | 22.7 → **0** | 11.3 → **12.9** |
| Force BREAKDOWN (now) | 7 → 3 | 14.7 → **0** | 11.6 → **12.5** |
| Busy user (6 edits) | 79 → **26** | 22.2 → **0** | 11.6 → **13.3** |

## 4. Tests

`npm test` passes: **167 PASS**, 0 FAIL, with voices, e2e, layout, DAW and silence all passing.

**New test U** (6 checks, all passing):

| Check | Result |
|---|---|
| A forced section lands on the requested part and never leaves the song | 9/9 requests; 0 bars outside |
| "NOW" lands on the phrase | 6/6 |
| Your idea in a chorus becomes the hook and comes back in the next chorus | 4/4 |
| After a burst of edits the brain keeps composing | 20 locked agent-bars |
| Balance: kick 83 %, bass 84 %, pad 21 %, acid 16 %, noise 0 % | passes |
| A drifted identity is tamed on load and acid no longer reinforces itself | passes |

**Adapted tests.** They checked quantities that the user asked to reduce, or the old default:

* **Test M (human motif) and test O (obsession):** they now explicitly use PERSIST, because TEMP is the default. They verify that PERSIST still keeps a human idea alive.
* **Test N (acid in destroyer):** at least 8 % of bars instead of 25 %.
* **Test N (new noise roles):** at least 1 instead of 2.
* **Test P (noise interruption):** one extra run with the NOISE personality, because noise is now exceptional elsewhere.
* **Test B (FOLLOW bass):** a "tight" bass that speaks ≤ 1/4 step after the kick counts as locked onto it.

**Browser:** `tests/controls-recheck.mjs` confirms that DELAY THROW, REVERB THROW and MOOG CUTOFF follow your hand and stay put.

**Render:** `plastic-hell-destroyer-23-song.wav`, 360 s, 0 s of clipping, peak 0.897, 1 silent second (the end of a song). The WAV is not committed.
