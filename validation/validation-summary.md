# PLASTIC HELL — Refinement v2 · Validation Summary

Branch `claude/awesome-feynman-wt52g8`. Rollback point `71d9e42` (pre-v2): `git checkout 71d9e42 -- plastic-hell package.json`.

## Certification (three separate statuses)

| Status | Verdict | Basis |
|---|---|---|
| **TECHNICALLY VERIFIED** | ✅ **YES** | All automated suites pass (below). Across 42.5 minutes of live recording: 0 clipped samples, 0 dropouts, 0 late or dropped events out of 65 334, 0 page errors, bounded memory, valid streamed WAVs. |
| **MUSICALLY VALIDATED** | ❌ **NOT CERTIFIED** | I cannot listen. Every musical judgement in the reports comes from measurements and the brain's log. It needs **your ears** on the three files. |
| **AUTONOMOUSLY VALIDATED** | 🟡 **PARTIALLY** | 30 minutes without intervention: 52 sections, 4 key changes, 38 theme returns, 0 silent seconds, no stall. One autonomy bug was found and fixed: the silent breakdown in run 1. Partial because "it doesn't get boring" is a musical judgement (see above). |

## Test results

| Test | Status | Notes |
|---|---|---|
| `npm run test:brain` (A–H acceptance) | ✅ PASSED | includes C: 54 sections, 10 types over a simulated 30 min |
| `npm run test:e2e` | ✅ PASSED | real Chromium audio, grids, recording, DAW, restore |
| `npm run test:layout` | ✅ PASSED | no page scroll at 1366×768 in any grid or rack, no mobile overflow at 390 px |
| `npm run test:daw` | ✅ PASSED | piano roll edit, automation and linear ramps, pattern bank, trimmed WAV from disk |
| `npm run test:modes` | ✅ PASSED (earlier in this phase) | clean −17.3 / pushed −14.1 / destroyed −12.1 dB RMS, crest 16/13/11 dB, 0 clipping |
| `record.mjs` 120 s | ✅ PASSED (earlier in this phase) | OPFS streaming, ffprobe-valid |
| Test 01 FRENCH DESTROYER, 5.5 min live | ✅ technically | `test-01-report.md` |
| Test 02 ENDLESS JAM, 30 min live, no intervention | ❌ run 1 (15 s silence) → fixed → ✅ run 2 | `test-02-report.md` |
| Test 03 HUMAN CONTAMINATION, 7 min, 12 interventions | ✅ every intervention registered and answered | `test-03-report.md`, `intervention-log.json` |
| Cross-runtime determinism (Node vs Chromium, same seed) | ❌ NOT ACHIEVED | Same seed is reproducible inside the browser. Node and Chromium diverge from bar 0, probably due to floating-point differences. |
| Musical listening | ⏸ NOT EXECUTED | needs a human |

## Files in this directory

`test-01-french-destroyer.wav`, `test-02-endless-jam.wav` and `test-03-human-contamination.wav` are generated locally. They are gitignored because of their size (318 MB for Test 2). MP3 copies are delivered separately.

Each test has its `-report.md`, `-timeline.json` and `-analysis.json`. The combined files are `audio-analysis.json`, `agent-activity.json`, `motif-history.json` and `intervention-log.json`. `baseline.md` holds the pre-v2 audit. The tooling is `run-live.mjs`, `analyze.mjs` and `aggregate.mjs`.

## What works (measured)

* **FRENCH DESTROYER identity is restored.** Riff is present in 82–91 % of polls and stab in 80–86 %; in the baseline the riff was at 0 %.
* **No more cluttered mix:** 3–3.5 melodic layers on average, 6 at most.
* **Long-form autonomy:** acts, key changes, prepared drops (tension engine), and themes that return transformed, change hands between agents, and retire.
* **Human contamination:** edits become persistent motifs, get reinterpreted by another agent, and are respected. A human progression is obeyed. Freeze, mutate, interrupt, breakdown and the pattern bank all work.
* **Audio-engine stability:** 0 late events in 65 k, a streaming recorder with bounded memory, and a deterministic worklet RNG.

## What is weak (measured, to verify by ear)

1. **Formula risk:** 13 DROPs and 10 BUILDs in 30 min.
2. **Limited contrast:** about 4.5 dB between the 10th and 90th percentile; dense most of the time.
3. **Bass-weighted spectrum:** sub was 49.6 % in Test 1 and 38.9 % in Test 2.
4. **Noise is underused** in PUSHED (5–18 %). The "destroyer" side mostly shows in DESTROYED mode.
5. The Test 1 intro is 32 bars (about 65 s).
6. The sources counter does not count human material (the human path bypasses `sources.compose()`).

## Known limitations

* No cross-runtime determinism (see above).
* Vercel preview links require a Vercel login.
* WAVs are not in git.
* Long live tests need a real browser tab. Background throttling is handled with a resync, but not tested over hours.

## Next steps (proposed)

* Listen to the three files, starting with minutes 24–29 and 20 of Test 2 and 3:11 of Test 3.
* Then tune with real feedback:
  * the cap on drops per act;
  * the contrast between sections;
  * mid presence (riff and stab EQ);
  * the amount of noise in PUSHED.
