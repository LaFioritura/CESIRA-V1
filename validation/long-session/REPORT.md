# PLASTIC HELL: controls audit and long-session measurements

* **Commit measured:** `1285b6f`. No app code was changed for this report; it contains measurements only.
* **Goal:** find out which controls are useful, which actually work, and how far the app is from a product that plays on its own for hours.

## 1. How many controls there are

On the desktop screen there are **1,063 controls** (buttons, knobs, sliders, grid cells):

| Area | Controls |
|---|---|
| Header | 5 |
| Left column: MASTER ENERGY (9 macros, mode, mix, form, drum noise, interventions, BPM) + LIVE PADS | 41 |
| Grid DRUM | 196 |
| Grid AGENTS | 133 |
| Grid ARRANGE | 15 |
| Grid MUTATE | 101 |
| Grid HARMONY | 336 |
| Grid DAW | 62 |
| Rack DJ · PERFORMER | 10 |
| Rack SOUND LAB | 20 |
| Rack MIXER | 66 |
| Rack TAP · GESTURE | 6 |
| Rack PERSONALITY | 11 |
| Rack REC · SAVE | 61 |

## 2. Do they work?

The script `tests/controls-audit.mjs` presses every control in Chromium while the music plays. For each one it records three things: whether a message reaches the brain or the audio engine, whether the brain state changes, and what the brain logs. Repeated grid cells are sampled (the first 3 of each kind). A second script, `tests/controls-recheck.mjs`, re-checks by hand the cases the first could not judge: downloads, scrolled lists and knob feedback.

**Result:** 672 WORKS, 19 "sent, no visible effect", 10 UI only, 44 "dead" before the re-check. After the re-check, most of the "dead" ones turned out to be false alarms, because the script could not see downloads or clicks inside scrolled lists. These were confirmed to work: SAVE PROJECT, EXPORT IDENTITY, EXPORT PATTERNS, RENDER FUTURE, REC GESTURE, snapshot recall, and the Sound Lab and timbre knobs.

**Real problems**

| # | Control | Problem |
|---|---|---|
| 1 | DJ · **DELAY THROW**, **REVERB THROW** | **Dead.** Turning them does nothing: the code ignores them. |
| 2 | DJ · MOOG CUTOFF / RESO / ENV / DECAY, HAT DECAY, KICK DECAY, CHORD FILTER | The sound changes, but after ~3 s **the knob jumps back** to the performer's value and stays frozen there. To the user it looks broken. |
| 3 | PERSONALITY sliders | They do nothing until you press INJECT BLEND, and nothing says so. They look dead. |
| 4 | **MUTATE** (header and key M) | One press = a chaos mutation of **all** voices at 55 %. It scrambles the verse and chorus material of the current song. |
| 5 | Force section (ARRANGE) and CUT NOW | In SONG form the forced section is **outside the song**: in the session with interventions there are parts with no name. CUT NOW cuts mid-phrase. |
| 6 | Default intervention policy **PERSIST** | Every edit becomes "persistent": it pushes that voice to the front and can spread to other voices (contamination). This overrides the composition plan. That is why the music "breaks" instead of following you. |
| 7 | Knobs (SVG) | Errors in the console (negative radius): cosmetic. |

## 3. Long sessions (`tests/long-session.mjs`)

A real app in Chromium, sampled every 30 s. Run 1: 40 minutes hands-off. Run 2: 25 minutes with an intervention every 20–60 s (mutate, macros, filter, forced sections, fill, density).

| | Hands-off, 0–10 min | Hands-off, 30–40 min | With interventions, 16–25 min |
|---|---|---|---|
| JS memory | 23 MB | 23 MB | 26 MB |
| Main-thread CPU | 36 % | 38 % | 38 % |
| Late audio events | 0 | 0 | 0 |
| Voices / level | 13 / −12.4 dB | 15 / −12.0 dB | 14 / −13.4 dB |
| Notes per bar | 29 | 37 | 28 |
| Errors | 0 | 0 | 0 |

**There is no technical degradation within 40 minutes:** memory is stable, there are no glitches, and the level is stable. "Losing quality with use" therefore comes from elsewhere. The candidates, with evidence:

1. **The app remembers everything you did, forever.** At every reopening it restores macros, Sound Lab, mixer, mode, policy, mutated patterns and the bar counter (`brain.serialize`). The "learned" identity also survives NEW. After a few sessions of experimenting, the machine always restarts from a "dirty" state. There is no "factory reset".
2. **Interventions break the plan** (points 4–6 above), and their effect lasts (PERSIST, contamination).
3. **It always uses the same skeleton.** 11 songs in 40 minutes, ~3.6 min each, always INTRO → VERSE → CHORUS → (BRIDGE) → OUTRO, and the chorus is always a DROP. Only 4 of the 7 genres appear with the default personality. The motif memory is full (160) after ~20 minutes. Over an hour this sounds like a formula: these are the "easy solutions".
4. **The interface itself costs ~35–40 % of one CPU core.** It redraws 1,063 controls, the scope and the log. On a laptop or in a background tab this can cause audio dropouts. This did not happen in the container.

## 4. Proposal: from a workstation to an instrument that plays for hours

* **A main "PLAY" screen with ~10 controls:** PLAY/STOP; ENERGY; a "calmer ↔ busier" control; GENRE (auto or one fixed); SONG/FLOW; MORE (more variety) / KEEP (stay here); VOLUME; REC; a quantised "next part" button; and RESET (back to factory defaults).
* **Everything else moves to a "STUDIO" drawer, closed by default:** grids, DAW, mixer, Sound Lab, DJ, personality. It stays available but out of the way.
* **Interventions that follow the music:** every gesture is quantised to the next phrase. In SONG form a gesture changes the *next part*, not the song. Default policy TEMPORARY. MUTATE becomes "vary this voice" instead of "scramble everything".
* **Restart clean:** at startup, the music state starts fresh (keeping saved projects and snapshots). An explicit RESET button.
* **Variety over hours:** more song templates (with a chorus that is not always a drop), all genres in rotation, a long-term memory that avoids repeating the same skeleton within an hour, and long ambient/DJ-mix transitions between songs.
* **Fix or remove** the dead/misleading controls (DJ throws, DJ knob feedback, personality sliders).
* **A real "hours" test** in the suite: a 2-hour unattended run with measurements of skeleton/pattern repetition, not only of the technical side.
