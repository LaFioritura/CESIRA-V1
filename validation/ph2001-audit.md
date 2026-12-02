# PLASTIC HELL PH-2001 — Phase 1: Compositional audit

**Starting point:** commit `e56da3e` (end of v4 Phase 4).
**Restore:** `git checkout e56da3e -- plastic-hell package.json`

**How it was measured:** `plastic-hell/tests/ensemble.mjs`, 8 runs (4 DESTROYER, plus INDUSTRIAL, ACID, POP and TOTAL NOISE) × 600 bars, on the notes the brain actually emits. The raw data is in `ph2001-baseline-ensemble.json`.

## 1. What the machine was doing (baseline, measured)

| Metric | Value |
|---|---|
| Active instruments per bar (out of 10, FX excluded) | **6.1** on average, up to 9 |
| Melodic voices at once | **3.05** |
| Bars with only 1–2 instruments | **4.8 %** |
| Bars with no notes | **0.03 %** |
| Bars with noise | **59 %** (TOTAL NOISE 98 %, INDUSTRIAL 82 %) |
| Bars where 2+ foreground melodic voices are busy (≥ 3 onsets each) | **51 %** |
| Motif replacements per 100 bars | 9.9, of which **3.4 in mid-section** |
| Average active count by section type | BREAKDOWN 3.3 · VALLEY 5.9 · BUILD 6.4 · TENSION 6.7 · DROP 7.2 · GROOVE 7.3. A "valley" had almost as many instruments as a drop. |
| Log decisions per 100 bars (seed 23) | negotiation 34, DJ 26, obsession 7, riff 6, motif 6, anti 5, conflict 4… |

## 2. Where musical decisions were made

**At least twelve systems changed agent levels or patterns, each on its own:**

1. `director.orchestrate`: presence probabilities, foreground.
2. `brain.enforceBudget`: the layer budget.
3. `brain.phraseDecision` → `execute`: addLayer, removeLayer, rotateFocus, newMotif, develop, recall, drums, relation.
4. `tension.js`: strips and restores levels during preparations.
5. `antiformula` strategies, carried out by `applyStrategy`.
6. `conflicts.js`: scripted stories that raise levels and replace patterns.
7. `negotiation.js`: agents' intentions, which develop, introduce or reassert themselves.
8. Obsession orchestration: carrier and adoptions.
9. The riff engine: holds.
10. The acid function: raises the acid level.
11. The noise role: raises the noise level.
12. The void guard: adds pad and stabs when the melody is silent.

**Nobody had the final word.** The space budget cut a voice, then the acid function, a negotiation, an obsession or the void guard brought one back in the same bar.

## 3. Why it was crowded

| # | Cause | Effect |
|---|---|---|
| 1 | **The evaluator punished space.** Its "density" dimension expected 30 + 70 × (density/energy) notes per bar, and its `sparse` signal triggered `addLayer`. | Silence was treated as an error to fix. |
| 2 | **Energy meant more voices.** Presence probabilities rose with section energy, and DROP, RELEASE and BURST pushed every agent in. | A loud passage was always a full passage. |
| 3 | **Every subsystem had a reason to add** (the acid's function, the noise's role, an obsession's adopters, frustrated agents), and nothing reduced them later. | Layers piled up. |
| 4 | **No single protagonist.** Two foreground voices was the norm above an energy of 0.78, and level-2 voices kept their level when a new one arrived. | Melodic voices competed for the front. |

## 4. Why noise was everywhere

| # | Cause |
|---|---|
| 1 | The NoiseAgent had **structural duties in every role:** a metal hit at every section start, a chop or sweep at every section end, gated noise in every BUILD and TENSION. |
| 2 | v4 Phase 1 forced the noise to be present whenever it had a "rhythmic" role, and excluded percussive noise from the layer budget. |
| 3 | The tension recipe "noise wall", the negotiation's "interrupt", the conflict "noise vs arrangement" and the FX agent's random "zap" all added noise for their own reasons. |
| 4 | There was **no budget and no cooldown.** |

## 5. Why motifs were unstable

| # | Cause |
|---|---|
| 1 | The evaluator's `stale` signal **auto-mutated** something after 6 bars without structural change, and `agentStale` forced a development. Repetition was treated as a defect. |
| 2 | Phrase decisions (newMotif, develop), negotiation (DEVELOP, INTRODUCE), obsession adoptions, conflict stories and theme returns could all replace notes at any phrase boundary. Only the riff had a hold. |

## 6. Why transitions were weak, and why interventions felt destabilising

* **Transitions added events.**
  * The performer added a delay throw at 30 % of phrase ends (70 % at section ends), a beat repeat at 22 %, a gate every other bar in TENSION, a tape stop, a bass kill and a pitch dive.
  * The FX agent added a riser, an impact, a downlifter and a reverse at most section changes.
  * The noise agent added its own chop.
* **Interventions destabilised the music.** A human edit could be followed, a few bars later, by a negotiation, a conflict story or an evaluator mutation on a *related* agent. Holds protected only the edited agent and only for a time.

## 7. Redundant or poorly integrated

* `enforceBudget`, `orchestrate`'s budget and `MIX_MODES.budget` overlap.
* The conflict stories (v3) overlap with negotiation (v4 Phase 3).
* The void guard contradicts any intentional silence.

These are kept for now, but subordinated to the plan (see the phase 2–3 report). Removing them is left for later phases, after listening.
