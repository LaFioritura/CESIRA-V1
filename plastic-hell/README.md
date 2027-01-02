# PLASTIC HELL — PH‑2001

**Autonomous noise‑composition workstation.** Eleven electronic musicians and one conductor share a brain, a memory and a bad attitude. It plays French electro / filter house / industrial / acid on its own, for hours, and stays open to interference the whole time.

Everything runs in the browser tab: Web Audio + a hand-written AudioWorklet synth engine, plus a composition brain in a Web Worker. There is no cloud, no API, no ML model and no downloaded samples.

```bash
npm install
npm run dev          # open http://localhost:5173/plastic-hell/
npm run build        # dist/plastic-hell/index.html (CESIRA V1 stays at dist/index.html)
npm run test:brain   # acceptance tests A–H for the musical brain (Node)
npm run test:e2e     # boots the instrument in Chromium, checks real audio, grids, recording, DAW, restore
npm run test:render  # renders 15 minutes of brain + audio offline to WAV and analyses it
```

Refinement v2 adds these tests:

```bash
npm run test:daw     # piano roll, automation, pattern bank, recording waveform + trim (real data)
npm run test:modes   # CLEAN / PUSHED / DESTROYED compared on real renders (level, crest, clipping, DC)
node plastic-hell/tests/record.mjs 120 out.wav   # live streaming recording, checked with ffprobe
node validation/run-live.mjs <1|2|3> <minutes> validation   # live validation runs (see validation/)
node validation/analyze.mjs test-02-endless-jam # audio + performance analysis of a run
```

**Rollback.** Commit `71d9e42` is the version before Refinement v2. To return to it, run `git checkout 71d9e42 -- plastic-hell package.json`.

The existing CESIRA V1 app is untouched. PLASTIC HELL is a second Vite entry point (`plastic-hell/index.html`).

## Architecture

```
 UI (React, main thread)  ──actions──▶  ENGINE B+C: brain.worker.js  ──frame-stamped events──▶  ENGINE A: plastic-worklet.js
   grids · DAW · knobs   ◀──state 8Hz──   L1 GlobalIntelligence        ◀──audio-clock ticks────    synthesis · FX · limiter
   rAF playheads only                     L2 Director                                              recording · meters
                                          L3 Agents ↔ shared bus
                                          L4 MusicalMemory (5 layers)
                                          L5 Performance (planToEvents)
```

* **Clocks.** The audio clock (AudioWorklet `currentFrame`) is the only clock. The worklet reports frames, with a wall-clock stamp so the worker can tell when a tick message arrived late. The worker generates each bar about 500 ms ahead and sends notes about 200 ms ahead, with absolute frame timestamps, and the voices start at the exact sample. The UI derives its playheads from `AudioContext.currentTime`. No UI timer ever schedules sound.
* **Immediate interventions.** When you edit a pattern, the worker re-renders the current bar: it cancels the affected notes that haven't played yet and sends the new ones, so a change is heard within a fraction of a beat. The sound knobs go to the worklet directly, with parameter smoothing to avoid zipper noise.
* **Recovery.** If the audio clock jumps (the tab was suspended or throttled), the worker resynchronises without losing musical state. The AudioContext resumes on visibility or on a click. The session autosaves every 30 s and on unload.

### The musical brain (`src/brain/`)

| Level | File | What it decides |
|---|---|---|
| L1 Global intelligence | `intelligence.js` | Acts of about 100–200 bars, each with an energy arc (rise / wave / arch / plateau / saw / descent). Also key modulation, tempo drift, harmonic tension and act themes. |
| L2 Composition director | `director.js` | A weighted Markov section graph (INTRO, GROOVE, DEVELOPMENT, BUILD, TENSION, DROP, BREAKDOWN, RELEASE, VALLEY, BURST) conditioned on energy target, repetition, plateau detection and personality. It always prepares a drop. It also handles orchestration with spectral arbitration, fills, gaps before releases, risers, impacts, filter / level / reverb narratives, and announcing actions before running them. |
| L3 Agents | `agents.js` | KICK, SNARE, HATS, BASS, ACID, RIFF, STABS, NOISE, ATMOS, FX, LEAD, plus the ARRANGER. Each agent has a pattern taken from memory, a *relation* (for example bass AVOID / FOLLOW / SYNCOPATE / CONTRADICT the kick, or riff RESPOND / GAPS / COUNTER / DISPLACE the drums), and its own history. Agents render in dependency order and publish onsets, accents and intentions on a shared bus that the agents after them read. |
| L4 Memory | `memory.js` | 1 motifs with lineage and fitness · 2 composition (sections, scores) · 3 sonic configs · 4 identity tendencies plus learned vocabulary, saved across sessions · 5 history ring. All layers have size limits and are pruned. |
| L5 Performance | `performance.js` | Converts steps to frames, adds swing and micro-timing, and sends automation ramps. |

The **evaluator** (`evaluator.js`) scores rhythm, harmony, motif continuity, variation, dynamics, spectrum, density, repetition, contrast, energy trajectory and identity. It emits signals: *stale*, *agentStale*, *crowded*, *clash*, *plateau*, *lowLong*, *dense* and *sparse*. The brain reacts to each signal, and every reaction is written in the conductor log. Repetition is measured on *patterns*, not on notes, so probabilistic hats cannot disguise a loop. A loop counts as a good repetition (hypnotic) when the foreground motif has high fitness and the REPETITION macro allows it.

**Mutation** (`mutation.js`) has seven types: rhythmic, harmonic, structural, timbral, density, relational and chaos. Each can target a note, a pattern, an agent, the harmony or the arrangement. Mutations are context-aware: strong beats snap to chord tones, a light mutation keeps four-on-the-floor, and everything stays in the scale. Every mutation can be undone.

**Personalities** (`personalities.js`) are FRENCH DESTROYER, INDUSTRIAL DISCO, ACID PSYCHOSIS, BROKEN POP MACHINE and TOTAL NOISE. They can be blended. Each one changes tempo, modes, progression vocabulary, rhythm styles, section biases, section lengths, foreground focus, abruptness and the default sound.

### The audio engine (`src/audio/plastic-worklet.js`)

All of it is written from scratch in one self-contained AudioWorklet:

* Oscillators are polyBLEP saws.
* Filters are a trapezoidal SVF and a 4-pole ladder with tanh feedback.
* Voices: a distorted pitch-swept kick; two-tone snare, 4-burst clap and ring-mod metal percussion; 808-style 6-square hats; a mono legato bass with ladder filter and drive; a 303-style acid voice with accent and slide; a 3-saw stereo riff; plucked chord stabs; five noise types; a pad; FX (riser, downlifter, impact, reverse, zap); and a 2-op FM lead.
* Every channel has drive and kick sidechain ducking (the French pump).
* Effects: a tempo-synced ping-pong delay with saturated feedback (capped below runaway), and an 8-line Hadamard FDN reverb with damping.
* Master chain: DJ LP/HP filter, distortion, asymmetric saturation, bit and sample-rate crusher, DC blocker, glue compressor, M/S width, a beat-repeat stutter buffer, a lookahead limiter with soft clip, and a NaN/runaway guard.

## Refinement v2 (what changed)

* **Identity.** `tuning.js` defines `IDENTITY` per personality. FRENCH DESTROYER starts with kick, snare, hat, bass, **riff** and **stab** as core voices. Acid, noise, lead, fx and atmos are support voices that enter by context.
* **Mix behaviours.** `MIX_MODES` defines CLEAN / PUSHED / DESTROYED, replacing the fixed layer limits.
  * Each mode sets the layer budget (scaled by the DENSITY macro), collision arbitration (strict / soft / off), the destruction amounts, instrument drive and output gain.
  * The limiter, DC blocker and feedback caps stay active in every mode.
* **Sound.**
  * Kick: 808 / 909 / FRENCH models.
  * Snare: layered, with clap bursts and a metal ring.
  * Bass: Moog / FM / folded models.
  * NOISE: chop and grain resampling of the machine's own output, tuned feedback textures, gated noise.
  * Stabs: real voicings (inversions, power chords, spread voicings, clusters) and fragmentation.
  * Seeded random streams in the worklet (deterministic audio verified).
* **Composition.**
  * `sources.js`: library / procedural / developed / human material, chosen by context.
  * `patterns.js`: Riff Engine 2.0 (A A A A′ phrases, counter-riffs).
  * `obsession.js`: themes are promoted, return, are handed over and retire.
  * `tension.js`: prepared releases.
  * `relations.js`: FOLLOW / ANSWER / CONTRADICT / AVOID / REINFORCE / INTERRUPT / MIRROR / TRANSFORM, applied to notes.
* **Performance.** The PERFORMER adds beat repeat, rhythmic gate, tape stop, pitch bends, distortion and delay-feedback moves. All of them are also on live pads, plus Z X C V drum hits and Shift+A…K riff notes.
* **Recording.** `engine/recorder.js` streams to OPFS (IndexedDB fallback) with bounded memory.
* **DAW 2.0.** Piano roll, automation editor (step/linear), pattern bank, and an audio view (waveform, playback, trimmed export).

## Evolution v3 — musical identity (what changed)

* **Sound** (`plastic-worklet.js`, `tuning.js` → `MIX_MODES[mode].tone`).
  * Bass: the sub ducks fully under the kick, while its harmonics keep talking. Generated harmonics let the bass read without more sub.
  * Master: a low-band compressor whose 8 ms attack lets transients through, a mono sub, and a 290 Hz mud cut.
  * Mids: a parallel band-limited saturation bus through a moving formant pair (vowel morph).
  * Stabs: punchier.
  * Noise voices: industrial metal, pitched noise (the riff turned into texture), and an iron snare.
* **Noise as an instrument.** Each section, the NOISE agent takes one role:
  * PERC: industrial percussion in the holes of the kick;
  * COUNTER: rhythm where the riff is silent;
  * TEXTURE: the riff as resonant noise;
  * REPLACE: takes over the hats and the snare;
  * ATMOS or MINIMAL.
* **Anti-formula director** (`antiformula.js`).
  * It tracks its own transition, preparation and length habits.
  * When a solution has become predictable, it picks a motivated alternative: a collapsing build, a kickless drop, a fierce breakdown, an unresolved transition, a minimal turn, meter drift, subtraction, noise takeover, or an odd section length.
  * Releases are prepared by 7 recipes (classic, riser, roll, strip, noise wall, cold, sweep). The least-used one wins.
  * A long-form monitor scores monotony every 32 bars and responds: rest a dominant voice, subtract, leave an unexpected silence, destabilise the harmony, change direction, or reinterpret a theme.
* **Conflict engine** (`conflicts.js`).
  * Stories over several bars: riff vs bass, acid vs harmony, stabs vs riff (the stabs become a new motif), noise vs arrangement (it redirects the next section), and lost sync.
  * Dominance detection. The conductor PRESERVES, RESOLVES or AMPLIFIES each conflict.
  * New relations: COMPETE and DISPLACE.
* **Motif evolution** (`obsession.js`).
  * Each theme keeps an identity (rhythm, intervals, articulation) and a history.
  * States: theme → developing → obsessed → fading → farewell.
  * New transforms: invert, contract, augment, reharm, rhythm, register, function, fragmentAcross, distort.
  * A variation must keep at least 20 % of the original.
* **Human co-composition.**
  * Every intervention is classified TEMPORARY, PERSISTENT or LEARNED.
  * An automatic snapshot (AUTO*) is taken before significant interventions, and the machine's responses are recorded.
  * `humanMotifs()` reports what became of human material. Human themes go dormant and are never erased, and agents announce when they move on from a human motif.
* **New tools.**
  * `?seed=N` gives a reproducible session.
  * `node plastic-hell/tests/sonic.mjs [s] [seed] --stems` reports level, spectrum and audible agents per mode.
  * `node plastic-hell/tests/structure.mjs [bars] [seeds]` analyses structural repetition.
  * `node validation/run-live.mjs A|B|C|mode:<m> <min> validation [seed]` runs the live tests.
* **Rollback to v2:** `git checkout 08cdc4e -- plastic-hell package.json`.

## Using it

* **SPACE** play/stop · **S** SNAPSHOT (saves the musical state without stopping) · **M** mutate · **F** fill · **T** tap a rhythm, then **ENTER** injects it into the selected agent · **1–6** switch grids · **Ctrl+Z** undo.
* **Modes:** AUTO (the brain controls everything), COLLAB (it protects what you touch for twice as long), MANUAL (the brain stops deciding), CHAOS (it looks for unexpected combinations, still in key).
* **Interventions** can be TEMPORARY (protected until the end of the section), PERSISTENT (become a protected motif and may be reinterpreted by another agent) or LEARNED (go into the identity vocabulary and shift its tendencies, saved across sessions).
* **DAW:** ARM CAPTURE writes what the brain actually plays into per-agent clip tracks. You can move, duplicate, split or delete clips, and mute, solo or change gain per track. You can also record gesture automation. PLAY ARRANGEMENT performs your edit through the same engine. RENDER WAV and per-track stems are rendered offline, and MIDI export is available.
* **Recording deck:** REC WAV records live and sample-exact from the audio thread without interrupting anything. RENDER FUTURE clones the brain and renders its next 2 or 5 minutes offline. You can save and load the project as JSON, and export the identity or the patterns.

## QUALITY: HD / CLASSIC and SOUNDS: NEW / CLASSIC

- **QUALITY HD** (`m.hd`): width added only to the side of the picture (chorus and early reflections, nothing under 260 Hz, the mono sum is untouched), a denser reverb, less mud at 230 Hz, more air, rounded square waves. CLASSIC = the engine as it was, sample by sample.
- **SOUNDS NEW** (`<agent>.syn`, `src/library/bodies.js`): electric piano, clav, organ, vox, strings, choir, glass, talkbox, guitar, sync, brass, string bass, all calculated. The machine picks them song by song from seed, song number and character, never from the composition's random numbers: the notes are the same with NEW and CLASSIC. By hand: the menu in SOUND LAB, or the second pair of arrows in COMPOSE.
- Test: `npm run test:quality`.

## AUDIO: SAFE / FAST

SAFE (default, in MASTER) keeps about 60 ms of sound ready, so a busy device does not make it crackle; keys played by hand answer a little later. FAST asks for the shortest delay, as before. The choice is kept on the device and starts at the next load. Notes and sound are the same in both. Test: `npm run test:audio`.

## SONGWRITER

- MASTER panel, ON for new sessions, saved with the session. `src/brain/songwriter.js`: eight characters (ANTHEM, SLAP FUNK, ORGAN DRAMA, STOMP, NIGHT DISCO, SLOW BURN, CUT-UP, NIGHT RACE), each with its own tempo, chords, drums, bass, theme and form; all eight pass before one returns. One two-bar theme per song: hinted in the intro, answered in the verse, whole in the chorus (a sentence of eight or sixteen bars with one highest point and a landing), slow in the bridge.
- It works with STYLE: FRENCH ELECTRO. With ALL GENRES the machine writes as before. OFF = the machine as before, note for note.
- A session saved before it existed turns SONGWRITER and CREW on once, at the end of the phrase.
- COMPOSE uses the same author: PROPOSE, PROPOSE CHORDS, FILL. Each press is another character; the same press number in two scenes belongs to the same song.
- Test: `npm run test:songwriter`.

## DRUMS

MASTER → DRUMS, three sets of sounds:
- **NEW** (default): layered kick (beater, skin, weight), a snare with a skin, wires and a small gated room, hats and cymbals made of metal instead of noise. Synthesised, no samples. The notes are the same as BEFORE, and so is the load on the processor.
- **BEFORE**: the drums of the previous version, sample by sample.
- **CLASSIC**: the first drums, with a snare close to a clap and more hits.

COMPOSE proposes snares; the CLAP lane stays for your hand, with the sound it had. The engine also knows a rim (37) and four toms (41 43 45 47); the DRUM MACHINE of COMPOSE has the rim and two toms (41 45). Tests: `npm run test:kit`, `npm run test:snare`.

## PIECE

MASTER → FORM: **SONG** (default: verses and choruses), **PIECE** (an experiment, only if you choose it), **FLOW** (one long club form, exactly as before).

- A piece is written whole before it is played (`src/brain/piece.js`) and performed bar by bar (`src/brain/pieceform.js`). One idea of a few notes is born in the opening, speaks, meets a second idea, is squeezed, peaks and goes home. Then silence, then another piece.
- Six plans (IGNITION, TRIPTYCH, MACHINE, COLLAPSE, SPIRAL, DIALOGUE) and five openings. Meters: 4/4, 7/8, 5/4, 3/4, 9/8, 11/8, 5/8, 13/8, with measures that are shorter or longer on purpose. One seed has one tempo: it stands still or, in one piece out of three, climbs slowly (6%) to the peak. It never falls inside a piece.
- The transport still counts sixteen steps: the music is written on one long line and cut afterwards, so the grid, the DAW, MIDI and COMPOSE work as before. BAR on the display is sixteen steps, not a measure of the piece.
- Your hands: what you edit plays until the end of the part, then the piece goes on. The section pads go to the part that does that job. EXTEND and FREEZE go round on whole measures.
- **seed** (next to NEW SEED; on the phone in MACRO → FORM): the same number is the same piece on every device. Your own saved sounds and switches still belong to the device.
- PIECE never starts by itself. A session that one earlier version had switched to PIECE goes back to SONG once.
- `npm run test:piece` checks the composition: an opening that grows, the idea that returns, the peak, the ending, the meters, the variety, the same seed twice.

## NEW SEED
A new piece and every knob turned by the seed: big knobs, sounds, performer, faders, swing, the amount of the mask (`rollKnobs` in `brain.js`, always inside musical limits). What stays: the switches in MASTER, mute and solo, the personality, the instruments you chose. Kick, snare and bass stay in the centre. Test: `npm run test:newseed`.

## MORE IDEAS
- PROPOSE (COMPOSE): the first press is the songwriter; after that every instrument also has its own ways of having ideas (`compose/ideas.js`), next to what is already on the page. FILL THE REST and CHORUS FROM THIS still give everybody the same song.
- ACID in COMPOSE: a note that runs into the next one slides. By hand it can be played by CLAV, TALKBOX, GUITAR, SYNC, BRASS.
- BASS: four basses with strings (STRING, PICK, UPRIGHT, FRETLESS). SOUNDS: CLASSIC keeps the analog one.
- Tempo: with MOOD MIXED or DARK two songs out of three may run faster (up to 150). MOOD: CLASSIC keeps the old tempos. Test: `npm run test:ideas`.

## MOOD
MASTER → MOOD: **MIXED** (default: two songs in the light, one in the dark), **DARK** (only dark), **CLASSIC** (the songs as they were, bar by bar). It works with SONGWRITER ON and STYLE: FRENCH ELECTRO. A change starts a new song at the end of the phrase.
- Six dark characters in `src/brain/shadows.js`, apart from the other eight: IRON, CRYPT, VERTIGO, LIMP, REQUIEM, PANIC.
- Dark: minor, phrygian and harmonic keys, chords that stay at home or sink (no relative major), lower tunes, endings that do not land.
- Irregular: ideas of 7, 10, 11, 13… steps that fall each time on another place of the bar, uneven phrases, parts of 5 to 14 bars, grooves of three bars, holes.
- COMPOSE has the same songs under STYLE: DARK. FROM MACHINE sets it when the song it takes is dark.
- A session saved before MOOD continues with MIXED from its next song. Test: `npm run test:mood`.

## French metre (COMPOSE, style FRENCH ELECTRO)

- `src/compose/french.js`: one skeleton of accents over two bars (5 5 6, 3 3 4 6, 7 against 8…) shared by kick, bass, riff and chords. The snare holds 2 and 4, everybody stops before bar five, bar eight breaks. The riff turns on a length that is not the bar.
- PROPOSE and FILL THE REST use it for DRUMS, BASS, RIFF and CHORDS in parts A, B, D; one press out of four is still the songwriter of before. With a kick of yours on the page, bass and chords lean on your kick. Other styles do not change. Tests: `npm run test:french`.
- GUITAR (body 9): chosen rarely by the machine (`rare` in `src/library/bodies.js`), always available by hand.

## One seed, one genre, one tempo

- SONG: every song of a seed keeps the genre and the BPM of the first one; the next character is chosen among those that live at that tempo (`companion` in `songwriter.js`). Bridges go half time, they do not change genre. FLOW: one genre, no drift. Your own BPM is kept by the next songs. `npm run test:tempo` guards it.

## What you see is what works

- `src/ui/names.js`: one name for one knob in SOUND LAB, MY SOUND, COMPOSE and MIXER; `useful(st)` says which switches can be heard in the FORM that is on, the others are not on the panel (their value is kept). `npm run test:truth` checks both directions.
- COMPOSE on a low screen (760 px or less) shows the closed instruments as tabs and gives the grid their room; BIG GRID does it at every size. The mouse wheel moves the notes up and down.

## COMPOSE is one rack

- `src/compose/composer.jsx`: DRUM MACHINE, BASS, RIFF SYNTH, CHORD SYNTH, LEAD SYNTH, ACID BOX, PAD MACHINE, CUTTER, MASTER, all on the same time line. One is open, the others show their notes in a strip. Sound, notes and volume of an instrument live inside it.
- DRUM MACHINE: height of a hit = strength (drag up/down), drag sideways = many hits. Each drum has TUNE, LENGTH, DIRT: `score.kit[note]`, 0.5 = as designed, sent with the hit as `k` (only with DRUMS: NEW).
- BASS: each note can say which hand plays it, `h` 1 finger, 2 slap, 3 mute; without it `score.slap` decides, as before. ACID BOX: one note per step, ACCENT and SLIDE rows. CHORD SYNTH and PAD MACHINE: seven chords of the key, colour, WHOLE / BROKEN / STAB.
- A page saved before the rack has none of these fields and is played with the same notes. Tests: `npm run test:rack`.

## CREW (the machine) and movement (COMPOSE)

- **CREW** (MASTER panel, ON for new sessions, saved with the session): `src/brain/crew.js` writes the drums genre by genre (two-bar grooves, a turn every four bars, a fill into the next part, cymbals that grow) and the accents everybody hits together; `src/brain/develop.js` develops an idea that comes back (first half recognisable, second half new, the last chorus in two voices). A locked instrument, your own steps, a roll you asked for are never touched. OFF = the machine as before, note for note.
- **DRAW** in COMPOSE: FILTER of each sound, FILTER / DIRT / ECHO of the whole mix, one point every half beat; **CUTS** beat by beat (SLICE, ROLL, STICK, STOP). Stored in the scene (`moves`, `cuts`); a page without them is played exactly as before.
- **✦ VARY** tells your part again with another second half; **✦ CHORUS FROM THIS** writes a chorus from your melody in a free scene.
- Test: `npm run test:crew`.

## Look

A sampler: grey casing, dark screens, neutral keys (dark = chosen). Colour only carries information: the eleven instruments, the sections, the cuts, REC. `Btn` in `src/ui/controls.jsx` enforces it: a colour that is not in `MEANS` is ignored. No blur, glow or gradient on moving parts, and panels that do not show the playhead are not redrawn with it: about half the drawing work of the previous look.

## The knobs of MASTER ENERGY
Where a knob rests nothing is touched. Moved, it bends the finished bar (`src/brain/knobs.js`), so it is heard within a bar or two; what you wrote yourself is never bent.

| knob | up | down |
|---|---|---|
| ENERGY | louder, more hats | calm, few hats, no ghost notes |
| CHAOS | notes jump an octave or slip by a sixteenth | nobody cuts the bar |
| DENSITY | one more voice | fewer voices |
| AGGRESSION | short and hard | long and soft |
| HARMONY | sevenths and ninths | bare fifths |
| EVOLUTION | ideas change from the first time | ideas come back as they were |
| REPETITION | one or two bars in a loop | more changes |
| CONTAMINATION | an idea of yours stays longer | it is let go sooner |
| NOISE | more room for noise, from the next section | less |

In HARMONY, `WRITE` lets you press the chords of your own progression one after the other (it works on a phone too).
Tests: `npm run test:knobs`, `npm run test:press` (every control on a computer and on a phone, pressed for real).
