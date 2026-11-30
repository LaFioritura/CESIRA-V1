# v3 Test B — 30-minute autonomous evolution (live, zero intervention)

**File:** `v3-test-B-autonomous-evolution.wav`, 1799.5 s, 44.1 kHz, 16-bit stereo. It was recorded live in Chromium through the real app, worklet and streaming OPFS recorder.

**Conditions:**
* fresh profile, seed 31337 (`?seed=31337`), FRENCH DESTROYER, PUSHED;
* POWER was pressed and then nothing else happened for 30 minutes.

**Code version:** commit `7cd6368` (P0–P3 + tooling), before the kick-tail shaping added afterwards (see `v3-summary.md`). The composition code is the same as the final version, except for the classification of the freeze and mode interventions, which plays no part in an autonomous run.

**Raw data:**
* `v3-test-B-autonomous-evolution-timeline.json`: 358 polls and 668 conductor decisions;
* `-analysis.json`;
* `v3-structural-repetition.json`, `v3-motif-evolution.json`, `v3-agent-interaction.json`, `v3-resource-usage.json`.

## Audio (measured from the WAV)

| | v3 Test B | v2 Test 2 (30 min, other seed) |
|---|---|---|
| Peak / RMS / crest | −0.90 dBFS / −11.7 dB / 10.8 dB | −0.91 / −11.1 / 10.2 |
| Clipped samples, silent s, dropouts | 0 / 0 / 0 | 0 / 0 / 0 |
| DC | 7e-5 | 2e-5 |
| Spectrum sub / low / lowmid / mid / high / air | **31.0 / 13.0 / 14.2 / 20.0 / 12.8 / 8.9** | 38.9 / 11.7 / 13.1 / 16.5 / 13.4 / 6.4 |
| Dynamics (10–90 %) | 5.1 dB | 4.7 dB |
| Quietest minute | min 4: −20.7 dB (a kickless BREAKDOWN led by noise) | −15.2 |

## Performance stability

* 31 599 events played, **0 late, 0 dropped, 0 NaN resets**.
* 0 page errors and 0 recorder warnings.
* JS heap went from 11.0 to 21.7 MB (peak 41.6 MB), driven by GC with no upward trend.

## Structure: is it still a formula?

| | v3 Test B | v2 Test 2 |
|---|---|---|
| Sections | 48 | 52 |
| **Drops** | **5** | 13 |
| **BUILD → DROP** | **4 / 9** | 10 / 10 |
| Repeated section trigrams | **17 %** | 30 % |
| Distinct transitions | **27** | 23 |
| Release preparations | sweep 3, riser 2, strip 2, classic 1 | one recipe only |

**Anti-formula strategies actually used (12):**

| Minute | Strategy |
|---|---|
| 6 | fierce breakdown |
| 8 | meter drift |
| 9 | subtract |
| 11 | **a build that collapses instead of dropping** |
| 12 | dense → minimal |
| 14 | fierce breakdown |
| 17 | meter drift |
| 21 | subtract |
| 25 | **kickless drop** |
| 27 | meter drift |

The other two were "subtract" announcements; all 12 are listed with their bars in `v3-structural-repetition.json`.

**Long-form monitor responses (4):**

| Minute | Monotony score | Response |
|---|---|---|
| 9 | 0.53 | energy flat → change direction toward BREAKDOWN |
| 13 | 0.33 | density unchanged for 64 bars → RIFF removed |
| 14 | — | noise absent → rhythmic role next |
| 22 | — | no negative space → unexpected silence |

## Agent conflicts (32 log events, 11 stories)

| Minute | Conflict | Outcome |
|---|---|---|
| 2–3 | RIFF vs BASS | the bass grows a competing rhythm, which is **preserved** as material (M16) |
| 4 | NOISE vs ARRANGEMENT | the noise breaks a BUILD → DROP: **the planned DROP becomes TENSION** and the noise keeps the drums |
| 6–7 | ACID vs HARMONY | resolved for the drop |
| 7 | LOST SYNC | every voice displaced for 2 bars, then coherence restored with an impact |
| 11, 26 | STABS vs RIFF | the stabs drift away, preserved open |
| 13, 29 | ACID vs HARMONY | preserved open |
| 23, 29 | NOISE vs ARRANGEMENT | the arrangement changes course |
| 25 | RIFF vs BASS | M80 kept as material |

## Noise as an instrument

* Roles announced: COUNTER 10, REPLACE 4, PERC 3, TEXTURE 2, ATMOS 1.
* The agent was active in **47 %** of polls. In the v2 Test 2 it was 10 %.

## Motif evolution

The clearest transformations across sections and agents:

| Theme | Path | Share of the original kept |
|---|---|---|
| **M54** (bass) | returned as itself, then **handed over to the STABS**, then returned **contracted** | 78 % at the handover, 25 % after the contraction |
| **M23** (lead) | fragmented, then answered by the STABS as a counter-melody, then **inverted** | 67 %, then complementary, then 73 % |
| **M51** (riff) | new timbre, then aggressive, then **harmonic reinterpretation** | 93 % aggressive, 55 % reinterpreted |
| **M48** (acid) | octave, then return, then handover to the stabs | 55 % at the handover |

Theme states observed: theme → developing (8 times), developing → fading (2), and retirement.

**Not reached in this run: the "obsessed" state.** In brain-only simulation it occurs about 4 times over 6 runs of about 30 minutes each.

## Musical evaluation (provisional — nobody has listened yet)

Measured evidence says:
* the form is much less formulaic than in v2 (5 drops instead of 13, BUILD → DROP 44 % instead of 100 %);
* the mids are present (20 %) and the noise plays a real part;
* themes travel between agents.

Only listening can tell:
* whether the meter drift sounds like an intentional groove or like a mistake (minutes 8, 17, 27);
* whether the collapsing build (min 11) feels like a deliberate gesture or a broken promise;
* whether the minute-4 breakdown (−20.7 dB) is a valley or a hole.

**Status:** TECHNICALLY VERIFIED, and AUTONOMOUSLY VALIDATED on the measured criteria (no silence, no stall, multiple strategies, conflicts and transformations). MUSICALLY: **not certified**, because it needs listening.
