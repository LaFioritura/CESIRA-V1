# Test 01 — FRENCH DESTROYER (live, 5.5 min)

**File:** `test-01-french-destroyer.wav`. It is 330.1 s, 44.1 kHz, 16-bit stereo, recorded live through the streaming OPFS recorder.
**Conditions:** fresh browser context (Chromium via Playwright). Personality FRENCH DESTROYER, mix mode PUSHED, seed 99739281, key F DORIAN. No human intervention.
**Raw data:** `test-01-french-destroyer-timeline.json` (5 s state polls plus the full conductor log) and `test-01-french-destroyer-analysis.json`.

## Measured (technical)

| Metric | Value | Verdict |
|---|---|---|
| WAV header / data | RIFF valid, header matches file size | ✅ |
| Peak | −2.04 dBFS | ✅ no clipping (0 samples ≥ 0.999) |
| RMS / crest | −12.0 dB / 10.0 dB | ✅ dense but not brick-walled |
| DC offset | 8e-5 | ✅ |
| Silent seconds (< −50 dB) | 0 | ✅ |
| Dropouts > 50 ms | 0 | ✅ |
| Scheduler | 6790 events played, 0 late, 0 dropped, 0 NaN resets | ✅ |
| Page errors | 0 | ✅ |
| JS heap | 11 → 37 MB (short run; Test 2 checks the long-term trend) | ✅ |
| Loudness per minute | −14.0, −11.8, −11.5, −14.5, −10.4, −12.3 dB | macro dynamics present (the breakdown dip is at min 4) |
| Spectrum share | sub 49.6 · low 15.1 · lowmid 15.4 · mid 8.3 · high 6.4 · air 5.3 % | ⚠️ **sub-heavy, thin mids** |

## Structure (from the live state)

`INTRO(32) → GROOVE(32) → DEVELOPMENT(32) → BREAKDOWN(16) → BUILD(4) → DROP(32) → GROOVE(16) → BUILD(16)…`

* The tension engine prepared the drop: hats were stripped, the bass held, the harmony raised, the riff filtered, then a cut and the release.
* Core identity is respected: kick 91 %, snare 89 %, hat 98 %, bass 85 %, **riff 82 %**, **stab 80 %** of polls active. Before v2 the riff was at 0 % (see `baseline.md`).
* Support voices: acid 52 %, noise 5 %, atmos 5 %, fx 3 %, lead 0 %.
* Melodic layers average 3.1 and never exceed 4. No more "everything at once".

## Motifs and themes

Four themes were promoted:
* RIFF "echo-hook", 122 plays. It returned at the octave after 15 s.
* ACID "octave-jumper"
* BASS "offbeat"
* STABS "house-push"

19 motifs were created. Sources: library 8, procedural 3, developed 1, human 0.

## Musical evaluation (10 dimensions)

**These ratings come from measurements and the log. Nobody has listened to this file yet. Only a human listener can validate them.**

| Dimension | Evidence | Provisional |
|---|---|---|
| 1 Groove | 4/4 kick, strict 2&4 snare, hats at 98 % presence, sidechain pump | likely solid |
| 2 Identity (French) | Moog bass plus filtered riff and stabs, DJ filter moves (37 DJ decisions) | plausible |
| 3 Hooks | echo-hook held for 122 plays and returned | present |
| 4 Development | 1 mutation, 14 part changes, 2 harmony moves in 5.5 min | modest |
| 5 Structure | clear INTRO→DROP arc, prepared drop | good |
| 6 Tension/release | 1 prepared drop | present |
| 7 Clarity/mix | ≤ 4 melodic layers, 0 clipping | improved |
| 8 Sound quality | sub dominates (49.6 %), mids 8.3 % | ⚠️ weak point |
| 9 Contrast | 4.3 dB 10–90 % range | moderate |
| 10 Surprise | 1 Markov surprise | low |

## Weakest sections / honest issues

1. **The intro is long:** 32 bars, about 65 s, before the groove.
2. **Noise is almost absent** (5 %). This is the opposite of the earlier complaint, and it probably over-corrects for a "destroyer" identity.
3. **Spectrum is sub-heavy and thin in the mids.** On small speakers the riff and stabs may sound weak against the bass.
4. LEAD never played. That fits the rules (it is a support voice), but it is worth noting.

**Status:** TECHNICALLY VERIFIED. Musical validation is pending: listen to the file.
