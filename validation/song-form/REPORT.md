# PLASTIC HELL: SONG form (verse, chorus, bridge, half time, stop time, genre changes) + cleaner kit

* **Before:** commit `ec066bd`.
* **Restore:** `git checkout ec066bd -- plastic-hell package.json`

## The problem

The machine composed everything as one continuous techno flow. It had no idea of a verse, a laid-back (half-time) or interrupted (stop-time) feel, a genre change, or a song that ends. On top of that, the snare and hats were still noise-heavy and bright.

## What changed (additive: FLOW, the previous behaviour, is one click away)

| Request | What was done |
|---|---|
| **Music in phases** | New **SONG** form (`src/brain/song.js`), now the default. The machine writes songs from 4 templates: verse-chorus, short song, hook first, club song. The parts are INTRO, VERSE (STROFA), PRE-CHORUS, CHORUS (RITORNELLO), BRIDGE and OUTRO. Each song has its own genre, BPM, key, chord progressions per part, a hook voice and a verse voice. |
| **Repetition, like a song** | The chorus hook is a motif written the first time and **brought back in every chorus**. The same happens for the verse idea. Mid-song, the evaluator, antiformula and conflict engines no longer rewrite the planned order of parts. |
| **Laid-back time (tempo disteso)** | **Half-time** feel: kick on 1 and on the "and" of 2, snare on 3, hats in 8ths, long bass notes, longer stab and lead notes. It is used in bridges, and the bass envelope goes long. |
| **Interrupted time (tempo interrotto)** | **Stop-time** feel: band hits on planned accents, answer bars without drums, and a snare fill into the next part. |
| **Genre changes** | 7 genres: house, techno, disco, garage, breaks, acid, downtempo. Each one sets drum styles, bass styles, a BPM range and preferred hook voices. The genre changes between songs and in some bridges (e.g. GARAGE → TECHNO in half time). |
| **Songs end** | The OUTRO thins out and the last bar is a single downbeat. Then the next song starts with a new genre, tempo, key and material. |
| **Less inappropriate noise** | In SONG form the noise agent is silent unless DRUM NOISE is on. With CLEAN KIT (the default), the snare and hats are darker and quieter: less bright noise, more body in the snare, and a mix trim (snare −3 dB, hats −3.5 dB, FX −2.5 dB). |
| **UI** | New FORM switch: **SONG / FLOW**. It shows the song number, genre, BPM, current part and feel, and the list of parts with the current one in brackets. A SONG row was added to the conductor. |

## Fix found during validation: "bass alone" was dead air

The 6-minute pop render had 11 seconds of complete silence in the middle of a song. A BREAKDOWN can plan a **"bass alone"** space, but in a BREAKDOWN the bass usually has no line, so everything was cut. This also happened in FLOW: before this fix, 47 of 48 "bass alone" bars in the test runs were silent. Now, when the bass has no line, it holds the chord root (long, soft notes), so the space is heard as written. After the fix the pop render has **0** silent seconds.

## Measurements

**Mix**, destroyer seed 23, 120 s, CLEAN KIT:

| | Before | After |
|---|---|---|
| Snare | −11.8 dB | **−13.5 dB** |
| Hats | −12.7 dB | **−15.2 dB** |
| Hat energy in AIR band | 66 % | **53 %** |
| Master AIR band | 12 % | **3 %** |
| Master HIGH band | 19 % | **12 %** |
| Master SUB band | 23 % | **32 %** |

**Song structure** (brain test T, 35 songs):

| Check | Result |
|---|---|
| Sections that are the planned part, in the planned order | 282 / 282 |
| Repeated choruses with their hook | 58 / 60 |
| Repeated verses with their idea | 30 / 31 |
| Half-time bars with the right kick and snare placement | 476 / 476 |
| Stop-time hit bars / answer bars correct | 124 / 124 · 102 / 102 |
| Genres heard | disco, house, techno, garage, downtempo, breaks |
| Bridges that change genre | 12 / 35 |
| Distinct tempos | 15 |
| Songs that really end | 31 / 31 |
| Bars identical after save and restore mid-song | 60 / 60 |

**Renders** (WAVs are not committed; they are git-ignored):

| Render | Length | Clipping | Peak | Silent seconds | Average RMS |
|---|---|---|---|---|---|
| `plastic-hell-destroyer-23-song.wav` | 420 s | 0 s | 0.897 | 1 (between song 1 and song 2) | −11.9 dB |
| `plastic-hell-pop-7-song.wav` | 360 s | 0 s | 0.896 | 0 | −16.9 dB |

* **Destroyer 23:**
  * Song 1: DISCO 115 BPM, short song, the verse on STABS, the hook on LEAD.
  * Song 2: GARAGE 130 BPM, hook first. Its bridge goes TECHNO in half time.
  * Song 3: HOUSE 121 BPM.
* **Pop 7:**
  * Song 1: DISCO 121 BPM, verse-chorus.
  * Song 2: DOWNTEMPO 119 BPM, club song.

## Tests

`npm test` passes: 161 PASS, 0 FAIL. The log is in `tests.log`.

**Added**
* **Test T:** 8 song-form checks.
* **`test:voices`:** now in the `npm test` chain. It fails if any of the 11 synth channels is silent.

**Adapted**
* **`daw.mjs`:** keeps capturing until 3 tracks have clips, because a song intro is sparser.
* **Test S (bassOnly):** now really finds the bass playing alone, 36 / 36 bars. Before the fix, silent bars were counted as "bass alone".

## Notes

* Two worklet bugs appeared during development and were fixed **before any commit**:
  * `P.get` called inside a voice crashed the processor;
  * an inline comment swallowed a line and produced NaN.

  The committed and deployed app was never affected. The new voices test now catches this class of bug, and the worklet deactivates a failing voice instead of silencing the master.
* **DRUM NOISE** is off by default. Turning it on restores the noise percussion and the previous drum levels.
