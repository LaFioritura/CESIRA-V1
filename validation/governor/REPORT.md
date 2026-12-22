# BOTS: GOVERNED and FREE

Switch in MASTER ENERGY. GOVERNED is the default, also for sessions saved earlier. FREE is the previous behaviour (4000 of 4000 bars identical in notes, automation and parameters). The choice survives sessions and NEW SEED.

## The problem, measured before touching anything (SONG form, 12 seeds, 400 bars each)

- 97 parameters had the same value for every seed and never moved: distortion, width, sends, pan, EQ, faders.
- Many independent systems could switch a voice on; none was responsible for the total. Rhythm section on in 80-87 % of the bars.
- Verse and chorus had almost the same number of voices.
- The genre decided drums, bass style, tempo and hook voice, but not arrangement, density, silences or mix.

## What the governor does (`src/brain/governor.js`)

- One written score per section: who plays in each 4-bar block. A block can add, swap or take away. Other bots can no longer add or remove voices.
- The main idea has rests, the second voice answers in them. Planned silences at the end of blocks and before the chorus.
- Seven genre profiles: form, tempo, blocks, density, rests, space, dirt, section colours.
- The same bar with the same chord is played the same way (the groove repeats).
- Each song has its own rig from the seed (sends, pan, EQ, faders, width, drive), starts with distortion at zero, and moves the knobs part by part.
- Human first: a knob you move is yours for 96 bars, a fader for good; locked or edited voices are never silenced. DENSITY takes voices away or lets more in.

## Results

| SONG form, 12 seeds | FREE | GOVERNED |
|---|---|---|
| Bars with 6 or more voices (260 bars) | 31 % | 0 % |
| Bars with 2 voices or fewer (260 bars) | 13 % | 37 % |
| Notes per bar (260 bars) | 30.3 | 18.2 |
| Voices in verse / chorus / bridge (260 bars) | 4.9 / 5.7 / 3.6 | 2.7 / 4.3 / 1.1 |
| Hi-hat bar equal to the one 4 bars before (260 bars) | 38 % | 58 % |
| Empty beats (400 bars) | 4 % | 11 % |
| Parameters equal for every seed and never moved (400 bars) | 97 | 27 |

Rendered with the real engine, level from verse to the next chorus: 1.3 to 4.4 dB louder in four governed songs (seeds 3, 8, 12, 16), from 2.1 dB quieter to 1.3 dB louder in three FREE ones (seeds 3, 8, 12).

## Limits

- These numbers describe quantity, contrast and repetition. They do not say the music is good: that needs ears.
- Melodies and chords are still written by the same generators. The governor decides who plays them, when, and how often they return.
- FLOW form is sparser than SONG: two voices or fewer in about half of the bars.
- Measured with the default personality (FRENCH DESTROYER); the others were only checked to run.
