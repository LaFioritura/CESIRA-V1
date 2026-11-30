# Test 02 — ENDLESS JAM (live, 30 min, zero intervention)

**File:** `test-02-endless-jam.wav`, 1800.1 s, 44.1 kHz, 16-bit stereo, about 318 MB. It was streamed live to OPFS. An MP3 copy is delivered separately because WAVs are not committed.
**Conditions:** fresh Chromium context. Default FRENCH DESTROYER, PUSHED. POWER was pressed, then nothing else happened for 30 minutes.
**Raw data:** `test-02-endless-jam-timeline.json` (358 live polls, 656 conductor decisions), `test-02-endless-jam-analysis.json`, `test-02-run.log`.

## History of this test (honest)

The **first 30-minute run** (`test-02-run1*`, kept as evidence) found a real bug: **15 s of silence** in a BREAKDOWN at bars 604–619.
* **Cause:** STABS was the only melodic agent and had relation MIRROR to RIFF, which was silent, so STABS produced 0 notes.
* **Fix (in `brain.js`):**
  * a relation is skipped when its target has no notes;
  * a void guard brings back ATMOS and STABS after 2 bars without melody.
* **Rerun:** this file was recorded on the fixed code.

## Measured (technical)

| Metric | Value | Verdict |
|---|---|---|
| Duration | 1800.1 s (≥ 30 min) | ✅ |
| WAV | RIFF valid, header patched at stop, matches the file size | ✅ |
| Peak / RMS / crest | −0.91 dBFS / −11.1 dB / 10.2 dB | ✅ 0 clipped samples |
| DC | 2e-5 | ✅ |
| **Silent seconds** | **0** (run 1 had 15) | ✅ bug fixed |
| Dropouts > 50 ms | 0 | ✅ |
| Scheduler | **49 357 events, 0 late, 0 dropped, 0 NaN resets** | ✅ |
| Page errors | 0 | ✅ |
| Heap | start 15.8 MB, end 30.5 MB, max 42.1 MB; it swings with GC between 7 and 42 MB with no upward trend | ✅ no leak observed |
| Recorder | OPFS, 0 warnings | ✅ |
| Spectrum | sub 38.9 · low 11.7 · lowmid 13.1 · mid 16.5 · high 13.4 · air 6.4 % | OK. Still bass-weighted, but mids are present. |
| Loudness per minute | −15.2 … −9.6 dB; dips in minutes 7, 10, 20 and 26 are the breakdowns and valleys | macro dynamics present |

## Performance and composition (measured from the brain's state)

* **907 bars and 52 sections**, using all 10 section types: DROP 13, BUILD 10, DEVELOPMENT 9, BREAKDOWN 6, RELEASE 5, TENSION 4, GROOVE 2, INTRO, VALLEY, BURST.
* **4 key changes:** C harmonic minor → F harmonic minor (10:49) → F minor (17:36) → B♭ minor (24:44). 4 acts.
* **Agent activity (% of polls):**
  * core: kick 93, snare 91, hat 89, bass 94, riff 91, stab 86;
  * support: acid 38, lead 22, noise 10, fx 8, atmos 7.
* **Melodic layers:** 3.5 on average, 6 at most.
* **Decisions:** 238 DJ moves, 64 motif, 62 obsession, 40 tension, 34 relation, 10 harmony and 7 mutation decisions.
* **Motif recurrence:**
  * 117 motifs were created, with 12 themes active at the end and 8 retired.
  * **38 theme returns.** The returns took the forms counter, handover through another agent, timbre, octave, fragment and aggressive.
  * Example: "octave-jumper" goes from ACID → handed over through RIFF (10:19) → STABS (14:10) → aggressive (16:36) → ACID (17:06) → LEAD (19:12).
* **Sources:** library 16, procedural 7, developed 3.

## Musical evaluation (provisional; I can't listen)

| Dimension | Evidence | Provisional |
|---|---|---|
| Groove continuity | core voices 86–94 %, 0 late events | strong |
| Long-form structure | 52 sections and 4 acts with key changes | strong on paper |
| Motif memory | 38 returns with real transformations | strong on paper |
| Variety | 10 section types and 4 keys | good |
| **Predictability** | 13 DROPs and 10 BUILDs in 30 min. The BUILD → DROP pattern repeats about every 2–3 min. | ⚠️ could feel formulaic |
| Contrast | 4.7 dB between the 10th and 90th percentile, i.e. dense most of the time | ⚠️ limited |
| Noise / destruction identity | noise 10 % | ⚠️ the "destroyer" side is mild in PUSHED |

## Weakest points to check by ear

1. **The drop count.** Do 13 drops sound like a DJ set or like a loop of tricks? Listen to minutes 24–29, which have 3 drops in 5 minutes.
2. **Minute 20** is the quietest (−15.2 dB: BREAKDOWN followed by a 32-bar RELEASE). Is it a good valley or a hole?
3. Spectrum: sub plus low make up 50 % of the spectrum. The mids may sound thin on laptop speakers.

**Status:** TECHNICALLY VERIFIED, and stable for 30 minutes with no intervention. AUTONOMOUSLY VALIDATED on the measured criteria: no silence, no stalls, structure and memory keep evolving. **Not musically validated:** it needs a listener.
