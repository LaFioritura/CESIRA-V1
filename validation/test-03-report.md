# Test 03 — HUMAN CONTAMINATION (live, 7 min, 12 scripted interventions)

**File:** `test-03-human-contamination.wav`. It is 420.0 s, 44.1 kHz, 16-bit stereo, recorded live through the streaming OPFS recorder.
**Conditions:** fresh browser context. FRENCH DESTROYER, PUSHED, D MINOR. Playwright performed the interventions through the real UI and machine API while the brain was playing.
**Raw data:**
* `test-03-human-contamination-timeline.json`
* `test-03-human-contamination-analysis.json`
* `intervention-log.json`: each action with the brain's log lines in the following 20 s
* `test-03-session-snapshot.json`: the saved session after the run

## Measured (technical)

| Metric | Value | Verdict |
|---|---|---|
| WAV | valid, header matches file | ✅ |
| Peak / RMS / crest | −0.92 dBFS / −11.9 dB / 11.0 dB | ✅ 0 clipped samples |
| Silent seconds / dropouts | 0 / 0 | ✅ |
| Scheduler | 9187 events, 0 late, 0 dropped, 0 NaN | ✅ no glitch from any intervention |
| Page errors | 0 | ✅ |
| Heap | 12 → 19.5 MB (max 35.8) | ✅ |
| Spectrum | sub 31.8 · low 14.9 · lowmid 14.1 · mid 15.9 · high 14.6 · air 8.8 % | ✅ more balanced than Test 1 |

## Interventions and responses (from `intervention-log.json`)

| t | Human action | What the brain did | Result |
|---|---|---|---|
| 52 s | save the riff to the pattern bank | stored | ✅ |
| 60 s | edit the bass while it plays | detected as **PERSISTENT human motifs M13/M14**, flagged as "resembles M4 (89 %)", and scheduled a **reinterpretation through LEAD** 8 bars later. LEAD M18 became a theme at 212 s. | ✅ contamination absorbed and developed |
| 80 s | introduce a hand-written riff | stutter roll into the drop. DROP with BASS + RIFF in the lead. | ✅ |
| 105 s | progression VI–VII–i–i | "Progression written by human: VI–VII–i–i" was obeyed. The breakdown later exposed a related progression. | ✅ |
| 125 s | raise distortion | prepared a release over 8 bars | ✅ (the audio effect is in the WAV) |
| 141 s | distortion back | "Returning home: human", then RELEASE | ✅ |
| 150 s | freeze STABS | STABS frozen | ✅ |
| 170 s | mutate drums | KICK → broken (M24), HATS → sixteen (M25) | ✅ |
| 191 s | interrupt | "INTERRUPT at step 8 — silence, then impact" | ✅ |
| 205 s | breakdown now | **BREAKDOWN started at 207 s** with LEAD in the lead, then TENSION and BUILD | ✅ |
| 245 s | reintroduce the bank riff | "Human contaminated RIFF (pattern) → M30 [PERSISTENT]", then hypnotic hold on M30 | ✅ |
| 265 s | release control (unfreeze, AUTONOMOUS) | **ACT II** with "plateau" arc and a new progression. Later a prepared DROP and theme returns: M20 handed over **through ACID**, M18 by **timbre**, "fifth-pump" **aggressive**. | ✅ autonomous continuation |

## Honest observations

* The brain's sources counter shows **human 0**. Human material enters through the intervention path (PERSISTENT motifs, pattern bank) and not through `sources.compose()`, so this counter does not count it. The contamination is real, as the log shows, but that counter is misleading. Known limitation.
* Riff 69 %, stab 68 %, lead 17 %, noise 18 %. Noise came back during TENSION.
* Melodic layers average 2.95 and reach 5 at most.

## Musical evaluation (10 dimensions)

These are provisional and based on measurements. **They need human listening.**

* Responsiveness and coherence after interventions: strong per the log.
* Spectrum balance: better than Test 1.
* Structure after release: a new act, prepared drop, theme returns.
* Unknown without listening:
  * whether the human bass idea is recognisable when LEAD reinterprets it;
  * whether the 191 s interrupt sounds musical or like a glitch.

## Weakest moments

1. The 191 s interrupt silence may sound like a mistake. Listen at about 3:11.
2. The bass was at 98 % presence after the human edit. It may dominate. Check around 1:00–2:00.

**Status:** TECHNICALLY VERIFIED. Interaction is verified by the log. Musical validation is pending.
