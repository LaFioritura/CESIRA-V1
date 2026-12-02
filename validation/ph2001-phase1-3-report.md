# PLASTIC HELL PH-2001 — Phases 1–3: audit, Composition Director, negative space

* **Before:** commit `e56da3e`.
* **Restore:** `git checkout e56da3e -- plastic-hell package.json`
* **Audit:** `ph2001-audit.md`

**Working rule.** One stage at a time, delivered with code, tests and audio, then stop for listening. Phases 4–9 (motif intelligence, agent orchestration, human co-composition, sound, UX, final validation) come after you have listened to this one.

## Certification of this stage

| Status | Verdict |
|---|---|
| **Technically verified** | ✅ All suites pass: brain A–S, e2e, layout, daw, and the new audio silence test I. Live 10-minute run: 0 clipping, 0 dropouts, 0 late events out of 7924, 0 page errors. The 1 "silent second" in the recording is the planned complete silence. |
| **Orchestration measured** | ✅ Much less busy, on the notes emitted (table below). |
| **Musically validated** | ❌ Not certified: it needs listening. The A/B files (same seed) are delivered. |

## What changed

### Phase 2: the Composition Director (`src/brain/composer.js`, wired into `brain.js`)

Before the agents render, every section gets a **plan**:

* its **purpose**;
* **one protagonist**;
* **a floor of kick + bass** where the kick drives (for personalities that live on the bass);
* **supporters**, chosen by personality focus and by who supports whom;
* the **silent voices**, named in the log;
* a **density target** in voices: BUILD and TENSION 1 voice, GROOVE 1–2, DEVELOPMENT 2, DROP, RELEASE and BURST 3, BREAKDOWN and VALLEY 1;
* which **drums** play;
* a **noise policy**: a role or silence, with a per-personality budget and a 16–128-bar cooldown;
* a **motif behaviour**: HOLD by default, MICRO, DEVELOP, FRAGMENT, CONTRAST, RETURN;
* a **transition strategy**: cut, silence, filter, tail, kick-drop, prepared or none;
* **phrase entries and exits, each with a reason**: "the second phrase opens up", "making room before the transition".

**The plan is authoritative:**
* a gate on the final notes of every bar silences any voice outside the plan, unless a human holds it;
* only the protagonist stays in front;
* the protagonist changes only officially, when an agent reasserts itself or an obsession needs its carrier, and the change is logged;
* HOLD locks the notes of the protagonist, the supporters and the bass for the section. Only a human may change them; a negotiated idea may break a "micro" or "develop" hold;
* `director.orchestrate` is now only a suggestion, and the agents, negotiation and obsession can propose but not impose.

**The four decisions are separated:**

| Decision | Where |
|---|---|
| Compositional | `composer.js` |
| Orchestration | the plan, plus the gate |
| Performance | agents and performer |
| Sound | timbres, mixer, worklet |

### The systems that used to add things on their own

| System | Before | Now |
|---|---|---|
| Evaluator | `sparse` → add a layer; `stale` → auto-mutate after 6 bars; density score punished few notes | With a plan: space is not an error, repetition under HOLD is the plan, and a planned absence scores as well as a full bar |
| Noise agent | metal at every section start, chop at every section end, gated noise in every BUILD | **Only** when the plan gives noise a structural job (takeover or a cut transition). The "noise wall" recipe needs a plan role. The FX "zap" is off except in noise takeover. |
| FX agent | riser, impact, downlifter and reverse at most section changes | Only where the plan's transition wants them. An impact is kept only on the downbeat of a drop, release or burst, or when explicitly forced (a return after a pause). |
| Performer | delay throws at 30–70 % of phrase ends, beat repeat 22 %, gate every other bar | **At most one gesture per section** (two in BURST), tied to the plan's transition |
| Negotiation | every agent proposes | Voices outside the plan stay quiet unless they insist. A REASSERT asks the plan for room, and the room is taken only if the proposal is accepted. Developments are refused on held ideas. |
| Void guard | added pad and stabs after 2 bars without melody | Yields to the plan |

### Phase 3: negative space

**Silences of three distinct kinds:**
* **notes** — silence in the sequence; effect tails ring on;
* **instrument** — one voice's output is silent;
* **total** — the whole output is silent, effect tails included, through the new worklet command `fx.silence` (3 ms fades, delay and reverb flushed).

**Twelve planned types, chosen by section purpose:**

| Type | What happens |
|---|---|
| half beat / one beat | silence at the end of a bar |
| kick rest | the kick stops for a while |
| kick drop | the kick drops out for two beats before a return |
| harmonic subtraction | the chords step out |
| rhythmic subtraction | hats and snare step out |
| tail only | the notes stop, the reverb and delay ring |
| bar of silence | one bar without notes |
| bass only | the bass alone |
| total silence | everything off, tails cut |
| isolated idea | the protagonist alone |
| filtered disappearance | the mix is filtered away |
| (in the transitions) | kick drop, tail or filter as the exit strategy |

A gap now silences every agent; earlier, some agents ignored it.

## Measurements: `tests/ensemble.mjs`, 8 runs × 600 bars (4 DESTROYER, INDUSTRIAL, ACID, POP, TOTAL NOISE)

| | Before (e56da3e) | **After** |
|---|---|---|
| Active instruments per bar | 6.13 | **4.25** |
| Melodic voices at once | 3.05 | **1.86** |
| Bars with 1–2 instruments | 4.8 % | **19.7 %** |
| Bars with no notes (planned) | 0.03 % | **1.2 %** |
| Bars with noise | 59.3 % | **13.4 %** |
| Two busy foreground voices at once | 51.1 % | **17.0 %** |
| Mid-section motif replacements per 100 bars | 3.4 | **1.6** |
| Average active count, sparsest → densest section type | 3.3 → 7.5 | **1.1 → 5.7** |
| Contrast between consecutive sections | 1.88 | 1.99 (small) |

The raw data is in `ph2001-baseline-ensemble.json` and `ph2001-p2p3-ensemble.json`.

## Tests

| Test | Result |
|---|---|
| **R** authority: only voices in the plan sound | 2344 of 2344 bars |
| **R** one protagonist in front | 2338 of 2344 bars |
| **R** noise discipline (TEST E) | 145 of 145 noise bars had a plan role; all 4 runs have 64 or more bars without noise |
| **R** controlled crescendo (TEST C) | builds stay at 2 or fewer voices in 290 of 290 bars |
| **R** contrast (TEST D) | dense → really sparse → return happened 4 times |
| **S** negative space (TEST B) | **218 of 218 planned silences verified type by type in the notes** (12 types) |
| **I** silence and effects (audio) | notes-only silence keeps the tails (−14 dB). **Total silence is digital zero, tails included** (peak 0). Nothing comes back after it (−200 dB). |

**Existing tests that I adapted, with reasons** (none removed):
* **F (harmonic coherence)** measured only 8 bars, which can now fall in a melody-less section and give 0/0. It now waits until there are 16 melodic notes; the 85 % threshold is unchanged.
* **L (theme states)** now records the states traversed during the run, not only the final ones.
* **N (destroyer acid share)** goes from ≥ 35 % to ≥ 25 %, because there are fewer voices by design. The required order ACID > DESTROYER > POP is kept: 64 % > 29 % > 13 %.
* **P (noise interruptions)** goes from ≥ 3 to ≥ 1, because noise must now be exceptional. Every interruption must still be verified in the notes.
* **P (release protection)** now also counts "not in the plan" refusals during DROP and RELEASE, because that protection moved into the plan.

## Audio

### A/B on the same seed (seed 23, offline, 180 s, real worklet): `ph2001-ab/`

| | Events | Section structure |
|---|---|---|
| BEFORE (e56da3e) | 3759 | INTRO → BUILD → DROP → BREAKDOWN → BUILD → BURST |
| AFTER | 3019 | INTRO → BUILD → DROP → VALLEY (with a total silence: RMS minimum −120 dB) → TENSION |

### Live, 10 minutes, seed 23: `ph2001-p23-live.wav`

| | |
|---|---|
| Activity | kick 78 · snare 68 · hat 89 · **bass 77** · acid 52 · riff 48 · stab 20 · **noise 7** · lead 0 · atmos 0 % |
| Melodic voices | 2.0 on average, 4 at most |
| Spectrum | sub 30 · low 10 · lowmid 13 · mid 19 · high 13 · air 15 % |

| Moment | What happens |
|---|---|
| 0:50 | DROP: riff in front, kick + bass floor, the acid enters at the second phrase (1:05) and leaves before the transition (1:36); half a beat of silence at 1:20; filtered disappearance at 1:46 |
| **2:06** | **complete silence, tails cut**, inside a VALLEY |
| 3:02 | the kick rests in TENSION |
| 4:02 | an isolated idea (one voice) |
| 5:52, 6:08 | the kick rests, then **the kick drops out for two beats** before the DROP comes back |
| 7:28 | a bar of silence in the BREAKDOWN |
| 9:14 | rhythmic subtraction: hats and snare step out |

The first live run, before the bass-floor fix, is kept in `ph2001-first-live/` (bass 33 %).

## What still needs work (honestly)

1. **The riff leads only 48 % of the time** in the live run. Protagonists often rotate to acid, bass or stabs, and the riff has to "reassert itself". For French Destroyer that is too little. → Phase 5 (orchestration): sharpen the personality's protagonist preference.
2. **Dynamic contrast is not better in the audio.** The A/B AFTER render is louder on average (−12.3 dB against −12.7) with a similar range, and the live run's 10–90 % range is 4.4 dB. Fewer voices do not yet make the sparse sections quieter. → Phase 7 (sound).
3. **Contrast between consecutive sections barely moved** (1.88 → 1.99), even though the spread between section types grew a lot.
4. **The interface shows only one new row (PLAN).** The PERFORM / COMPOSE / STUDIO redesign is Phase 8.
5. **Old systems are subordinated, not removed:** the conflict stories, `enforceBudget`, the space-budget messages in the log (for example "ATMOS steps out"). Cleaning them up comes after listening.
6. **Human intervention** has only one new rule here: a human always wins over the holds on the agents they touch. The full model (LISTEN / COLLABORATE / PERFORM / ARRANGE, section locks) is Phase 6.

## What to listen for

* **The A/B pair** (BEFORE / AFTER, same seed): is the AFTER less crowded? Does it keep its identity?
* **Live, 0:50–2:20:** the drop with entries and exits, then the complete silence at 2:06. Does the silence feel intentional?
* **Live, 5:45–6:30:** the kick drop before the return. Is it more powerful than a crash plus a riser?
* **Overall:** is there intention and restraint, or is it now too empty?
