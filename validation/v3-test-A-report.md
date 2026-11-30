# v3 Test A — FRENCH DESTROYER identity (live, 5 min, no intervention)

**File:** `v3-test-A-french-destroyer.wav`, 300.0 s, 44.1 kHz, 16-bit stereo, recorded live through the real app and streaming recorder.

**Conditions:** fresh profile, FRENCH DESTROYER, PUSHED. The seed is **99739281, the same as v2 Test 1**, so the two runs start from the same organism.

**Code version:** final (commit `a0bb841`, which includes the kick-tail shaping).

**Earlier recordings:** the take made before the kick-tail shaping is kept in `v3-pre-kicktail/` as an intermediate step.

**Raw data:**
* `v3-test-A-french-destroyer-timeline.json`
* `-analysis.json`
* aggregates: `v3-audio-analysis.json`, `v3-agent-interaction.json`

## Audio, compared on the same seed

| | v2 Test 1 | v3 before kick-tail | **v3 final** |
|---|---|---|---|
| Peak / RMS / crest | −2.04 / −12.0 / 10.0 | −0.97 / −11.9 / 11.0 | **−0.97 dBFS / −12.0 dB / 11.0 dB** |
| Clipping / silence / dropouts | 0 / 0 / 0 | 0 / 0 / 0 | **0 / 0 / 0** |
| sub | 49.6 % | 46.4 % | **37.1 %** |
| low | 15.1 | 16.3 | 17.9 |
| lowmid | 15.4 | 9.9 | 11.7 |
| **mid** | 8.3 | 14.2 | **17.1** |
| high | 6.4 | 7.9 | 9.2 |
| air | 5.3 | 5.3 | 6.6 |
| Dynamics (10–90 %) | 4.3 dB | 5.7 dB | 4.8 dB |

Other measurements:
* Scheduler: 6487 events, 0 late, 0 dropped, 0 NaN.
* Heap: 11.2 → 14.4 MB (peak 37.2).
* Page errors: 0.

## Agents (% of polls active)

| Agent | v3 | v2 Test 1 |
|---|---|---|
| kick | 100 | 91 |
| snare | 78 | 89 |
| hat | 73 | 98 |
| bass | 88 | 85 |
| **riff** | 88 | 82 |
| **stab** | 77 | 80 |
| **acid** | 28 | 52 |
| **noise** | 33 | 5 |
| lead | 8 | 0 |
| atmos | 5 | 5 |
| fx | 3 | 3 |

There are 3.3 melodic layers on average and at most 5. The hat and snare figures are lower partly because, in REPLACE sections, the noise plays their rhythm.

## Arrangement timeline

`INTRO 32 → GROOVE 16 → TENSION 16 → BUILD 16 (ROLL) → DROP 16 → BREAKDOWN 16 → BUILD 16 (ROLL) → GROOVE 16 → BURST 16`

| Time | What happens |
|---|---|
| 65 s | **NOISE vs ARRANGEMENT:** the noise breaks the planned transition, and the arrangement changes course at 96 s |
| 161 s | **the drop with an element subtracted** for its first half (anti-formula: remove instead of add) |
| 252 s | **an unresolved transition:** the BUILD does not drop, a GROOVE follows with no impact |
| 252–283 s | a second noise interruption |
| 288 s | ACID vs HARMONY opens in the BURST |

Noise roles: REPLACE 2, TEXTURE 1, ATMOS 1. Release preparations: ROLL 2.

Themes: “syncop” (stab), M4 (bass), “offbeat-riff” (riff) and M8 (lead) were promoted.

## Musical evaluation (provisional — nobody has listened yet)

| Requirement | Evidence | Provisional |
|---|---|---|
| Distinctive kick and snare | kick 100 %, strict backbeat | present |
| Aggressive bass | Moog bass at 88 %, with harmonics that stay present under the kick | present |
| Memorable riffs | riff at 88 %; the "offbeat-riff" theme was promoted | plausible |
| Powerful stabs | stabs at 77 %, with the new saturated attack | improved (they were at −27.8 dB in v2) |
| Audible acid | 28 % (52 % in v2) | **weaker than v2** |
| Industrial noise with a purpose | 33 %, in REPLACE / TEXTURE roles and two structural interruptions | strongly improved (5 % in v2) |
| Strong transitions | ROLL preparations, one unresolved transition, one subtracted drop | varied |
| Controlled distortion | 0 clipping, crest 11 dB | ok |
| Variation | 3 anti-formula strategies and 3 conflict stories | present |

## Weak points

1. **No theme returned within the 5 minutes:** they were promoted, but too late to come back. "Memorable" therefore rests on repetition, not on recall.
2. **Acid is less present than in v2** (28 % against 52 %).
3. **The intro is still 32 bars** (about 60 s).
4. The sub is still the largest band (37 %). That is normal for club music measured this way, but it is the thing to judge on a large system.

**Status:** TECHNICALLY VERIFIED. MUSICALLY: **not certified**, because it needs listening.
