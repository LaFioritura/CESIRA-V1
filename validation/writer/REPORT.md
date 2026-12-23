# MELODY: WRITTEN — phrases instead of one-bar loops

`src/brain/writer.js`, used by the governor (BOTS: GOVERNED). MELODY: LOOPS brings the previous generators back.

## What it writes
- **Tunes**: 4 or 8 bars made of an idea, its repeat or its move, an answer and an ending. 120 versions are written for each tune and `judge()` keeps the most singable.
- **Machine lines** (techno, acid): one hypnotic bar; the fourth one turns. They are not judged as songs.
- **Chords as a hook** (stabs): the rhythm is the idea; the voices move by the shortest way.
- **Second voice**: speaks in the holes of the first one with its words. If there are no holes, it holds one long note per bar (stabs: a chord every other bar).
- **Bass**: root on the first note of the bar, a figure in the language of the genre, a step into the next chord.
- **Harmony**: progressions by genre for verse, chorus and bridge (SONG form). FLOW keeps the old progressions.

## Measured on the final notes (`npm run test:writer`, SONG, 24 seeds × 130 bars)
| | LOOPS | WRITTEN |
|---|---|---|
| steps between one note and the next (tunes) | 10 % | 58 % |
| leaps wider than a fifth, octaves excluded (tunes) | 5 % | 0 % |
| strong-beat notes that belong to the chord | 98 % | 100 % |
| movement of each pad voice at a chord change | 5.1 semitones | 1.3 |
| notes outside the scale | 1 % | 0 % |

These numbers say that the lines follow the rules of a singable melody. They do not say that a tune is beautiful: that is judged by ear.

## Safety
- FREE is identical to 7ef0fec: 4000/4000 bars. GOVERNED + LOOPS is identical to fab0b7a: 3000/3000 bars (notes, automation, tempo).
- An edit starts from the bar that is sounding. From then on that bar is played as a one-bar loop, not as the whole phrase.
- LOCK, FREEZE and MANUAL keep the whole phrase. UNDO brings it back.
