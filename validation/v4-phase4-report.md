# PLASTIC HELL v4 — Phase 4 (Compositional Intelligence 2.0): report

To restore the end of Phase 3: `git checkout 740a885 -- plastic-hell`

## Certification of this phase

| Status | Verdict |
|---|---|
| **Technically verified** | ✅ All suites pass: brain A–Q (including 8 new Phase 4 checks), e2e, layout, daw. Live 12-minute run: 0 clipping, 0 silence, 0 dropouts, 0 late events out of 17 700, 0 page errors, heap 11–42 MB. |
| **Measured on notes** | ✅ Drop entries, negative space, micro → section, harmonic instability and openings are all checked on the notes actually played (tests Q). |
| **Musically validated** | ❌ Not certified — it needs listening. |

## What was wrong

* **The drop always needed a build.** `planSection` inserted a BUILD before any drop that did not follow a preparing section. In the section graph the DROP was reachable only from sections that already prepare it, so abrupt drops, drops after silence and false drops could not happen.
* **Openings were always the same:** 8–32 bars of slow layering.
* **Negative space was limited:** v3's subtract, minimal and strip.
* **Small events never influenced large decisions.**
* **Gaps did not silence everyone:** several agents ignored the gap flag. The acid in the background, for example, returned before applying it.

## What changed

**1. Drop entries** (`director.js`, `antiformula.js`)

When the director heads toward a drop from a section that does not prepare it, it chooses **how** to enter, preferring the entry it has used least recently:

| Entry | What happens |
|---|---|
| **prepared** | the classic build, still the most common |
| **abrupt** | no preparation at all: no tension plan, no fill, no impact |
| **after silence** | the last bar before the drop is silent |
| **false drop** | build → a 4-bar empty VALLEY where the impact never comes → the real drop |
| **incomplete build** | a 2-bar build, then the drop arrives early |

The tension engine, the performer and the flags respect the entry.

**2. New motivated strategies** (`antiformula.js` → `brain.applyStrategy`)

| Strategy | What it does | Chosen when |
|---|---|---|
| **isolate** | one agent alone (the obsessed theme's carrier, or the riff) | the arrangement has been dense |
| **pause** | an unresolved pause, almost a full bar of silence in mid-section, then a **return after silence** with an impact | there has been no silence |
| **bassOut** | the bass withdraws for half the section, then returns with an impact | — |
| **oldReturn** | an old idea returns unexpectedly | old or dormant themes exist |
| **displace** | the whole groove shifts against the kick (riff and stabs; the bass too only when it is free) | — |
| **unstable** | a different chord every bar for up to 8 bars | the harmony has been static |
| **falseDrop** | the strategy behind the false-drop entry | — |

**3. Several timescales** (micro → section)

A counter-rhythm, a tension move, an interruption or a drum mutation is remembered as a "seed". When the director plans a section, a seed from the last 32 bars can grow into its decision:

| Seed | Becomes |
|---|---|
| counter-rhythm | that agent leads the section |
| acid tension | harmonic instability |
| interruption | a structural pause |
| drum mutation | the groove shifts |

Every growth is logged with the bar of its origin.

**4. Openings** (`brain.openingStrategy`)

Eight ways to begin, weighted by personality:
* riff alone
* kick and bass
* noise-led
* percussion only
* isolated acid
* riff fragment (the full riff then arrives in the next section, so the fragment cannot become the main riff)
* full arrangement at once
* minimal

A ninth option, a fragment of a remembered idea, is available when a learned vocabulary exists. Lengths go from 4 to 16 bars.

**5. Negative space enforced on the final notes**

A gap silences every agent (the FX may sound inside it: a reverse, a riser). An isolated section contains one voice only.

**Bugs fixed along the way** (found by the tests):
* the bass `hold` flag set by the tension engine was not saved. This was a v3 gap, and it broke deterministic restore once the new strategies made it visible;
* a pending pause (gap and impact) was not saved;
* the groove-displacement strategy moved the bass onto the kicks, against the Phase 1 rule. The bass is now displaced only when it is free.

## Tests (`npm run test:brain` → Q, 6 seeds × 900 bars, checked on notes)

| Check | Result |
|---|---|
| drops entered in several ways, BUILD no longer mandatory | prepared / early / after false / abrupt / after silence; 32 of 49 drops after a BUILD (v3: 81 %) |
| "after silence": the bar before is really silent | 3 of 3 |
| abrupt: really no preparation and no impact | 3 of 3 |
| isolated sections really have one voice | 30 of 30 bars |
| pause almost silent, then a return with an impact | 13 of 14 |
| micro → section: the agent that started it leads | 4 of 4 |
| instability: a new chord almost every bar | 71 of 72 bars |
| openings sound as announced in their first bars | 11 of 12 (7 different kinds across 12 starts) |

**Structure** (`tests/structure.mjs`, 6 × 900 bars):

| | v3 baseline | Now |
|---|---|---|
| Repeated section trigrams | 28 % | **14 %** |
| Distinct transitions | 23.5 | 29 |
| Drops per 30 min | 10.2 | 8.5 |

## Live run (real app, 12 min, seed 4242): `v4p4-composition.wav`

| Time | Event |
|---|---|
| 0:05 | opening with **a fragment of the riff**; the full riff M6 arrives at 0:20 |
| 0:20 | the groove slowly loses its meter (3 against 4), then snaps back |
| **1:20** | **drop after a bar of silence**, with no build |
| 1:51 | a fierce breakdown: the aggressive riff instead of a pad |
| 2:41, 5:47 | prepared drops; in the second one the hats are subtracted for half the drop |
| **7:03** | **unresolved pause, return after silence**, grown from a noise interruption at bar 152 |
| 7:43 | a 10-bar section (unconventional length) |
| **8:33** | **a second pause and return**, grown from the interruption at bar 224 |
| 9:03 | the bass withdraws; it returns with an impact at 9:39 |
| **11:14** | **the drop arrives early** (incomplete build); the section grew from a noise counter-rhythm |

**Audio:**

| Peak | RMS | Crest | sub | low | lowmid | mid | high | air |
|---|---|---|---|---|---|---|---|---|
| −0.92 dBFS | −11.3 dB | 10.4 dB | 26 % | 14 % | 14 % | 27 % | 12 % | 7 % |

**Activity** (% of polls):

| riff | acid | stab | noise | lead |
|---|---|---|---|---|
| 84 | 75 | 74 | 61 | 10 |

## Openings (offline renders through the real worklet, 40 s each): `v4p4-openings/`

| Run | Opening |
|---|---|
| DESTROYER 2 | kick and bass |
| DESTROYER 3 | the riff alone |
| DESTROYER 1 | percussion only |
| DESTROYER 4 | a riff fragment |
| DESTROYER 14 | percussion only |
| INDUSTRIAL 6 | minimal |
| ACID 7 | minimal |

## Honest limits

1. **Odd: the offline openings disagree with the brain-only runs.** INDUSTRIAL 6 and ACID 7 opened "minimal" in the offline renders but "noise-led" and "percussion only" in Node. The offline harness creates the brain in the browser, where the random stream already differs (the known Node/Chromium divergence). Within each runtime the opening is reproducible.
2. **The acid is still very present** (75 % in this run). This belongs to Phase 5 (personalities).
3. **"Prepared" is still the majority of drop entries,** by design: conventional dance structure stays available.
4. **The negative-space enforcement changes every gap,** including older ones (the tension recipes, long-form silence), which now silence every agent instead of most. This is closer to the intention, but it is a change of behaviour to check by ear.
5. **The pauses grew twice from the same kind of seed** (noise interruptions). Whether two pauses in 90 s is too many is a listening question.

## What to listen for

* **0:00–2:00:** the fragment opening, then the drop after a bar of silence (1:20). Does the silence hit?
* **6:50–9:00:** two pauses and returns. Gestures, or holes?
* **10:55–12:00:** the early drop after the cut build.
* **The openings folder:** can you tell the openings apart?
