# v3 Test C — human co-composition (live, 7 min, 12 scripted interventions)

**File:** `v3-test-C-human-co-composition.wav`, 420.2 s, 44.1 kHz, 16-bit stereo, recorded live through the real UI and machine API.

**Conditions:** seed 2026, FRENCH DESTROYER, PUSHED. Playwright performed the interventions while the brain was playing.

**Code version:** commit `7cd6368`, before the kick-tail shaping.

**Raw data:**
* `v3-test-C-human-co-composition-timeline.json`
* `-analysis.json`
* `v3-human-co-composition.json` (classified log, human-motif report, snapshot history)
* `test-03…`: the v2 equivalent

## Audio

| Measure | Value |
|---|---|
| Peak / RMS / crest | −0.97 dBFS / −11.7 dB / 10.7 dB |
| Clipped samples, silent seconds, dropouts | 0 / 0 / 0 |
| DC | 5e-5 |
| Scheduler | 8478 events, 0 late, 0 dropped, 0 NaN |
| Page errors | 0 |
| Spectrum (sub / low / lowmid / mid / high / air) | 38.8 / 18.7 / 12.6 / 13.7 / 10.2 / 6.0 % |

## Interventions → responses (from the conductor log, first 20–25 s after each)

| t | Intervention | Class | Machine response |
|---|---|---|---|
| 52 s | save the riff to the pattern bank | — | stored |
| 60 s | edit the bass while it plays | PERSISTENT (×4 step edits, AUTO1–4 snapshots) | human motifs M11–M14. "resembles M4 (94 %)". Each idea is **reinterpreted through the RIFF or the LEAD**: M15, M16, M17, M18. |
| 80 s | hand-written riff | PERSISTENT (AUTO5) | human motif M19 |
| 105 s | progression VI–VII–i–i | PERSISTENT (AUTO6) | obeyed. The LEAD reinterpretation M17 becomes a theme ("acid-pulse"). |
| 125 s | distortion up | TEMPORARY | STRIP preparation for the drop. "Respecting your BASS, RIFF". |
| 141 s | distortion back | TEMPORARY | DROP. **"BASS moves on from your motif M14 — it stays protected in memory and can return"**, so the change is announced, not silent. |
| 150 s | freeze STABS | **not classified** (see below) | STABS frozen |
| 170 s | mutate drums | TEMPORARY (AUTO7, AUTO8) | KICK → broken (M25), HATS → swing (M26) |
| 190 s | interrupt | TEMPORARY (AUTO9) | "INTERRUPT at step 8 — silence, then impact". The RIFF leaves the human riff M19, and says so. |
| 205 s | breakdown now | TEMPORARY (AUTO10) | **BREAKDOWN starts at 207 s.** The open RIFF-vs-BASS conflict is ended by the human override after 1 bar. |
| 245 s | reintroduce the bank riff | PERSISTENT (AUTO11) | human motif M31, which **immediately becomes a theme** (importance 0.76) and is reinterpreted through the LEAD (M32). The release is prepared COLD. |
| 265 s | release control (unfreeze, AUTONOMOUS) | **not classified** (see below) | the machine continues: the bass theme returns for the drop, a conflict is resolved for the drop, then GROOVE → TENSION → DROP |

## Human motif preservation (state at the end of the run)

| Motif | Origin | Derived motifs | Became a theme? | Playing at the end |
|---|---|---|---|---|
| M11, M12, M13 | bass step edits | 14, 12, 10 | — | yes, through their descendants |
| M14 | bass step edit | 5 | **yes**: DEVELOPING, returns ×2, carried by bass and **acid** | yes |
| M19 | hand-written riff | 1 | yes, carried by riff and stab | yes |
| M31 | pattern-bank riff | 1 | yes | yes |

**Every human motif survived the autonomous evolution:** all are protected in memory, none was erased, and all are still audible directly or through their descendants. An automatic snapshot was taken before each significant intervention (11 in total), and they can be restored from the recording deck.

## Honest findings

1. **Freeze and the return to AUTONOMOUS were not classified during this run.** Their action types (`agent`, `mode`) were missing from the classification table. This is **fixed** (freeze is TEMPORARY, mode is PERSISTENT, both with a snapshot) and verified by a unit check, but it was **not re-run live**.
2. The 52 s line shows the bass responses because the next intervention (60 s) falls inside its 20 s window.
3. The spectrum here is more sub-heavy (38.8 %) than in Test B. The kick-tail shaping added later is meant for exactly this. It was measured offline but not re-recorded live for Test C.

**Status:** TECHNICALLY VERIFIED. The interaction is verified by the log: the human material survives and is answered. MUSICALLY: not certified, because it needs listening.
