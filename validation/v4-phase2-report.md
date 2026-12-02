# PLASTIC HELL v4 — Phase 2 (Musical Obsession Engine 2.0): report

The audit is in `v4-audit-and-plan.md` §1.1. Phase 1 is reported in `v4-phase1-report.md`. To restore the end of Phase 1: `git checkout bbee50d -- plastic-hell`.

## Certification of this phase

| Status | Verdict |
|---|---|
| **Technically verified** | ✅ All suites pass: brain A–O (including the 9 new obsession checks), e2e, layout and daw. The live 15-minute run had 0 clipping, 0 silence, 0 dropouts, 0 late events out of 24 197 and 0 page errors, with heap between 13 and 38 MB. |
| **Obsession works** (measured on real notes and motif relationships) | ✅ It works in the live run, in the deterministic test, and in all 6 simulated 30-minute runs. |
| **Musically validated** | ❌ **Not certified.** It needs listening. |

## 1. What was wrong (audit, measured)

* **Importance came from playing.** It rose by +0.004 per foreground bar, fell by −0.0012 every bar, and saturated at 1.0 on themes that were simply looped.
* **A return needed absence.** A return counted only after 24–96 bars of silence.
* **The two rules contradicted each other.** Of 24 017 theme-bars:
  * 64 % never reached *developing* (no returns, because the theme never left);
  * 33 % lost importance while they were absent.
* **Consequence:** about 4 obsessions over 6 × 30 minutes in simulation and **0 live**. Even when OBSESSED was reached, it was only a label: nothing in the arrangement changed.

## 2. What changed (`obsession.js`, `brain.js`)

| | |
|---|---|
| **Importance = recognition** | Counted over the last 192 bars (about 6 min), so it measures recognition *now*, not seniority: <br>• sections the theme's family lives in <br>• distinct agents playing it <br>• meaningful transformations (25–92 % similarity to the original) <br>• re-entries after at least 8 bars of absence <br>• rhythmic and interval identity <br>• human origin <br>• influence on other agents <br>• motif fitness <br>Play count is **not** a factor. Each past obsession lowers the weight a little. |
| **Family** | The theme itself, its variations and its descendants (through the motif parent chain). **A human motif is never absorbed into a machine theme** (bug found by the new test: seed 11 merged a human riff into M6). |
| **States** | `theme → developing` (2+ sections, plus a re-entry, an adoption or a transformation) → `obsessed` (top theme by importance, ≥ 0.62, 3+ sections, 2+ agents or 2+ transforms; 128 bars since the last obsession; 256 bars since this theme's last one) → `fading` (after 64–112 bars, or overexposure after at least 48 bars) → farewell → `dormant` → `reborn` (it returns in another form: rhythm, register, reharm, function, augment, invert, distort) → `developing` … |
| **Never erased** | Farewell leads to *dormant*. Only non-human themes retire, and only to make room. Human themes are kept forever. |
| **Obsession is composition** | When a theme is obsessed, the director reorganises each section around it: <br>• its carrier states it in front (the riff holds it) <br>• 2–3 agents adopt an aspect of it: **bass → its rhythm**, **acid → its intervals (inverted)**, **stabs → fragments of its rhythm**, **lead → an answer a register higher** <br>• noise extracts its rhythmic contour <br>• the uninvolved voices **abandon their own material** for the section <br>Every adoption is a real new motif in the theme's family. |
| **Letting go** | When a theme goes dormant, the agents still playing its family move on to other material. It has to be absent before it can be missed. |

## 3. Tests (`npm run test:brain` → O)

This is a deterministic scenario: seed 21, a hand-written human riff introduced at bar 24, then 1500 bars. It inspects **actual notes and motif relationships**.

| Step | Result |
|---|---|
| 1 a recognisable motif is introduced | M11 (origin user) |
| 2 it becomes a theme | "HUMAN M11" |
| 3 heard in many sections (notes from its family) | 60 sections |
| 4 adopted by other agents (notes from family motifs) | lead, bass, stab, acid |
| 5 OBSESSED | 96 bars over 2 obsessions |
| 6 real compositional influence | 169 agent-bars played adopted material; **21 bass bars whose onsets follow the theme's rhythm** |
| 7 fades and goes dormant, kept | ✅ |
| 8 reborn in a transformed form, and heard again | reborn 1 |
| frequency (3 seeds × 900 bars) | 8 obsessions (in every run, about 3 per 30 minutes) |

Simulation over 6 seeds × 900 bars:

| | Before (audit) | Now |
|---|---|---|
| Obsessions | 4 | 17, present in all 6 runs |
| First obsession | — | bars 96–389 (about 3–12 min) |
| Reorganisations | — | 53 |
| Rebirths | — | 6 |
| Themes carried by 3 or more agents (`structure.mjs`) | 1.2 per run | 4 per run |

## 4. Live run (real app, 15 min, seed 777, no intervention): `v4p2-obsession.wav`

**Obsession 1: "classic-2", the ACID theme.**

| Time | Event |
|---|---|
| 2:26 | developing |
| **4:06** | **obsessed.** BUILD → VALLEY → GROOVE → BREAKDOWN are reorganised around it: the acid states it in front, the bass adopts its rhythm, the stabs punctuate fragments of it, the lead answers it, the noise plays its contour, and the riff abandons its material. |
| 6:02 | fading |
| 6:17 | farewell, then dormant. Acid, stabs and lead let it go. |
| **7:17** | **reborn** two octaves up (register) |

**Obsession 2: "hypno-octave", the RIFF theme.**

| Time | Event |
|---|---|
| **11:54** | **obsessed.** DEVELOPMENT, BUILD and DROP are reorganised: the riff states it, the acid turns its intervals into an acid line, the stabs fragment it, the bass adopts its rhythm, the lead answers. |
| 13:29 | fading |
| 13:44 | dormant and let go |

**Audio:**

| Peak | RMS | Crest | Spectrum (sub / low / lowmid / mid / high / air) |
|---|---|---|---|
| −0.91 dBFS | −11.4 dB | 10.5 dB | 23 / 13.4 / 13 / 28.2 / 14.8 / 7.4 % |

Activity: acid 74 %, riff 78 %, stab 71 %, noise 43 %, lead 26 %.

## 5. Honest limits

1. **The 7:17 rebirth is reported as "100 % of the original"** although it is two octaves higher. The similarity metric compares scale degrees modulo the octave, so register changes are invisible to it. The transformation is real; the number is not.
2. **The acid was very present in the live run** (74 %), because the first obsessed theme was an acid theme. In Phase 1 French Destroyer had about 60 %. The personality balance belongs to Phase 5.
3. **The lead plays in obsessions** ("answers a register higher") even when the riff leads. That is deliberate as part of the obsession, but it relaxes the Phase 1 rule that the lead must not compete with the riff.
4. **Obsessions last 48–112 bars.** Whether that is long enough, or too long, to feel like an obsession is a listening question.
5. **Unchanged from v3:** in the browser the same seed gives the same session, but Node and Chromium diverge. The live run therefore does not reproduce the Node simulation of seed 777 note for note.

## What to listen for

* **4:00–6:30:** does the music audibly reorganise around one idea, with the acid in front and the bass on its rhythm?
* **6:17–7:30:** do the farewell and the gap feel like letting go, and do you recognise the 7:17 return two octaves up?
* **11:50–13:45:** the second obsession, carried by the riff. Is it obsessive, or just repetitive?
