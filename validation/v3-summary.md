# PLASTIC HELL v3 — Musical Identity & Evolution · Final report

* **Branch:** `claude/awesome-feynman-wt52g8`. This session can push only to this branch, so it is used instead of a new one. Each phase is a separate commit.
* **Baseline:** `08cdc4e`, the end of v2, validated live.
* **Rollback:** `git checkout 08cdc4e -- plastic-hell package.json`
* **Plan and measured baseline:** `v3-plan-and-baseline.md`

## Certification (three separate statuses)

| Status | Verdict | Basis |
|---|---|---|
| **TECHNICALLY VERIFIED** | ✅ **YES** | All suites pass (brain A–M, e2e, layout, daw, modes). There were 6 live recordings totalling 51.7 minutes (A 5 min, B 30, C 7, three modes at 3 min each). Across them: 0 clipped samples, 0 silent seconds, 0 dropouts, 0 late or dropped events out of 61 405, 0 page errors, and bounded memory. |
| **MUSICALLY VALIDATED** | ❌ **NOT CERTIFIED** | I cannot listen. Every musical statement here comes from measurements and the conductor log. |
| **AUTONOMOUSLY VALIDATED** | 🟡 **LARGELY, on measured criteria** | Over 30 minutes without intervention: <br>• 5 drops instead of 13, and BUILD → DROP 4/9 instead of 10/10; <br>• 12 anti-formula strategies and 4 long-form responses; <br>• 11 conflict stories; <br>• themes transformed across agents; <br>• no silence, no stall. <br>**Not met:** no theme reached the *obsessed* state live. "Not boring" is a listening judgement. |

## Test results

| Test | Status |
|---|---|
| `npm run test:brain` (A–H, plus new I–M) | ✅ PASSED. The new tests cover strategies, recipes, BUILD≠always DROP, long-form, conflicts, noise roles, theme states, and human-motif survival over 700 bars. |
| `npm run test:e2e` / `test:layout` / `test:daw` | ✅ PASSED. The UI still fits one screen with no scrolling, and mobile has no overflow. |
| `npm run test:modes` | ✅ PASSED. CLEAN −15.4, PUSHED −12.8, DESTROYED −11.1 dB RMS; 0 clipping. |
| Test A, French Destroyer, 5 min live | ✅ technically. See `v3-test-A-report.md`. |
| Test B, 30 min autonomous live | ✅ technically. See `v3-test-B-report.md`. |
| Test C, human co-composition, 7 min live | ✅ technically. ⚠️ Two interventions were not classified during the run (fixed afterwards, not re-run). See `v3-test-C-report.md`. |
| Three mode renders | ✅ technically. See `v3-modes-report.md`. |
| Critical listening | ⏸ **NOT EXECUTED.** It needs a human. |
| Re-recording B and C after the final kick-tail change | ⏸ **NOT EXECUTED.** They were recorded on `7cd6368`. The change is audio-only and measured offline. |

## Improvement by improvement: what was wrong · what changed · why · how tested · result

### P0 · Sonic identity

| | |
|---|---|
| **Wrong** | The sub took 33–50 % of the spectrum and the low-mids 22–24 % (mud), while the mids took only 8–13 %. Stabs were at −27.8 dB. Noise was audible 5–14 % of the time. Kick and bass were the most-masked pair. |
| **Changed** (`plastic-worklet.js`, `tuning.js`) | • The bass is split: its sub ducks fully under the kick while its harmonics keep playing, and harmonics generated from the sub help it read without more sub. <br>• Master: a low-band compressor with an 8 ms attack, a mono sub, a 290 Hz mud cut, and **kick-tail shaping** (the transient stays, the sustained sub tail is trimmed). <br>• A parallel band-limited mid saturation bus runs through a moving formant pair. <br>• Stabs get a saturated attack. <br>• Three new noise voices: industrial metal, pitched noise, iron snare. <br>• The noise agent gets compositional roles. <br>• Each mode gets its own tone settings. |
| **Why** | To keep the physical impact while making room for the mids. The bass level was **not** simply lowered. |
| **Tested** | Offline renders through the real worklet (`tests/sonic.mjs`, with soloed stems), then live recordings. |
| **Result** | **Test A, same seed as v2:** sub 49.6 → 37.1 %, mid 8.3 → 17.1 %, noise 5 → 33 % of polls, crest 10.0 → 11.0 dB, so the punch is kept. <br>**30 minutes:** sub 38.9 → 31.0 %, mid 16.5 → 20.0 % (different seeds). <br>**Modes, same seed:** RMS −13.7 / −12.0 / −10.4 dB, crest 9.8 / 8.1 / 6.4 dB, sub 25.9 / 22.1 / 18.9 %. |

### P1 · Anti-formula and long-form

| | |
|---|---|
| **Wrong** | BUILD → DROP happened 81 % of the time, with about 10 drops per 30 minutes and one preparation recipe. The director never noticed its own habits. |
| **Changed** (`antiformula.js`, `director.js`, `tension.js`, `obsession.js`, `patterns.js`) | • Habit tracking of transitions, recipes and section lengths. <br>• Motivated alternative strategies: collapse, kickless drop, fierce breakdown, unresolved, minimal, meter drift, subtract, noise takeover, odd length. <br>• 7 preparation recipes, chosen by how little they have been used. <br>• Every recent drop makes the next drop or build less likely. <br>• A long-form monotony monitor that responds every 32 bars. <br>• Themes get an identity profile and evolutionary states (theme → developing → obsessed → fading → farewell). <br>• New transforms: invert, contract, augment, reharm, rhythm, register, function, fragmentAcross, distort. <br>• A trace guard: a variation must keep at least 20 % of the original. |
| **Tested** | `tests/structure.mjs` (6 seeds × 900 bars, brain only), acceptance tests I and L, live Test B. |
| **Result** | Brain only (6 seeds): drops per 30 min 10.2 → 7.8, BUILD → DROP 81 → 51 %, repeated section trigrams 28 → 20 %, distinct transitions 23.5 → 25.8, long-form responses 0 → 6.7. <br>Live, 30 minutes: 13 → 5 drops, 10/10 → 4/9 BUILD → DROP, trigrams 30 → 17 %. |

### P2 · Agent conflicts

| | |
|---|---|
| **Wrong** | Relations lasted a single bar. There was no dominance detection and no decision to preserve or amplify a conflict. |
| **Changed** (`conflicts.js`, `relations.js`) | • New relations COMPETE and DISPLACE. <br>• Five multi-bar stories: riff vs bass, acid vs harmony, stabs vs riff (the stabs become a new motif), noise vs arrangement (it redirects the next section), lost sync. <br>• Dominance detection. <br>• The conductor decides to preserve, resolve or amplify, and keeps interesting conflicts as material. |
| **Tested** | Acceptance test J, live Test B (11 stories with real consequences). |
| **Result** | Example from Test B, minute 4: the noise broke a BUILD → DROP and the planned drop became TENSION. At minutes 2–3 the competing bass rhythm M16 was kept as material. |

### P3 · Human co-composition

| | |
|---|---|
| **Wrong** | Only pattern edits were classified. There were no automatic snapshots and no record of the machine's responses, and human motifs could be replaced silently. |
| **Changed** (`brain.js`, `agents.js`, `panels.jsx`) | • Every intervention is classified TEMPORARY, PERSISTENT or LEARNED. <br>• An automatic snapshot (AUTO*) is taken before significant interventions, and it can be restored. <br>• The machine's responses are attached to each intervention. <br>• `humanMotifs()` reports what became of human material. <br>• Human themes go dormant instead of being erased. <br>• Agents announce when they move on from a human motif. <br>• The conductor shows FORM, CONFLICT and HUMAN rows. |
| **Tested** | Acceptance test M (a human motif survives 700 bars), live Test C. |
| **Result** | In Test C all 6 human motifs survived and were still playing at the end. Two became themes, one of them handed to the acid. There were 11 automatic snapshots. |

## Modified files

19 files changed, 787 insertions and 94 deletions, against `08cdc4e` under `plastic-hell/` (`git diff --stat 08cdc4e -- plastic-hell`).

* **New:** `brain/antiformula.js`, `brain/conflicts.js`, `tests/sonic.mjs`, `tests/structure.mjs`.
* **Changed:** worklet, agents, brain, director, obsession, patterns, personalities (destroyer acid 0.25 → 0.45, noise 0.3 → 0.6), relations, tension, machine (`?seed=`), tuning, panels, brain tests, offline harness, README.
* **Validation tooling:** `validation/run-live.mjs` (tests A, B, C and modes), `analyze.mjs` (v3 metrics), `aggregate-v3.mjs`.

## Validation files in this directory

* **Reports:** `v3-test-A-report.md`, `v3-test-B-report.md`, `v3-test-C-report.md`, `v3-modes-report.md`, `v3-plan-and-baseline.md`.
* **Data:** `v3-audio-analysis.json` (v3 alongside the v2 baseline), `v3-agent-interaction.json`, `v3-motif-evolution.json`, `v3-structural-repetition.json`, `v3-resource-usage.json`, `v3-human-co-composition.json`, and `*-timeline.json` / `*-analysis.json` for every run.
* **Offline measurements:** `v3-baseline-*.json` and `v3-final-*.json`.
* **WAVs:** generated locally and gitignored because of their size (B is 318 MB). They are delivered separately.

## Known limitations

1. **No musical validation:** nobody has listened yet.
2. **No live "obsessed" state:** it occurs in simulation (about 4 times in 6 runs) but did not happen in the live 30 minutes.
3. **B and C predate the final audio change:** they were recorded before the kick-tail shaping, and Test C before the freeze/mode classification fix.
4. **Spectrum depends on the composition:** on seed 23 the PUSHED sub is 28 % with the P0 composition and 38.6 % with the final one. The sound engine is not the only factor.
5. **The trace metric breaks across representations:** the similarity metric gives 0 when a theme moves into the stab chord format. That is a measurement artefact; counter-melodies are complementary by design.
6. **Acid in Test A is lower than in v2** (28 % against 52 %).
7. **Cross-runtime determinism is still open:** the same seed reproduces a session in the browser, but Node and Chromium diverge (unchanged from v2).
8. **Mode renders peak at about −4 dBFS** because they never reach a full drop in 3 minutes.

## Where to listen first

1. **Test B:** the collapsing build (min 11), the meter drift (min 8, 17, 27), the noise breakdown at min 4 (−20.7 dB), and the kickless drop (min 25).
2. **Test A:** the subtracted drop at 2:41 and the unresolved transition at 4:12. Does French Destroyer sound recognisable without looking at the screen?
3. **Test C:** the LEAD reinterpretation of your bass (from about 1:20) and the 3:10 interrupt.
4. **The three modes back to back:** CLEAN / PUSHED / DESTROYED on the same music.
