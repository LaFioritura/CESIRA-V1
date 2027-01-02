# BOUCLE

Make your own French electro, loop by loop. Its own app, at `/boucle/`; it shares no code with `plastic-hell/`.

- **COMPOSE**: eight instruments on one clock. PROPOSE asks an instrument's agent for one loop. The loop never changes by itself: VARY, MOVE, PROPOSE, the grid and the knobs are the only ways. KEEP puts a loop on the shelf, KEEP AS PART puts what you hear in the song, ARRANGE builds a song out of your loops only.
- **MY SONGS** (`src/songs.js`): every page is a song with a name, kept by itself in IndexedDB (`boucle-songs`). Opening, NEW SONG, TAKE THE PIECE and opening a file never replace a song you have. The page is also in localStorage, as before, if the shelf cannot be used.
- **MACHINE**: the same agents write a whole piece from one of five plans. Each part turns until NEXT PART.

| Where | What |
|---|---|
| `src/music/model.js` | project, loops, chords; `beatOf` is the shared clock |
| `src/music/writers.js` | the ways of playing of each instrument |
| `src/music/agents.js` | many candidates, judged with what already plays, best one answers |
| `src/music/maison.js` | MACHINE and ARRANGE |
| `src/music/sounds.js`, `trim.js` | voices, knobs, measured levels |
| `src/audio/worklet.js` | the sound engine, no samples |
| `src/audio/forge.js`, `forge.worker.js`, `src/banks.js` | 36 layered sounds the app builds by itself before playing, kept on the device; add new ones at the end |
| `src/store.js`, `render.js` | player, actions, WAV/MIDI/project files |

Tests: `npm run test:boucle` (music, sounds, whole pieces, mixer). In a browser, on a built and served app: `node boucle/tests/ui.mjs <url> layout|press|flow` `node boucle/tests/songs.mjs <url>` `node boucle/tests/forge-ui.mjs <url>` and `node boucle/tests/offline.mjs <url>`.
After changing a voice: `node boucle/tests/sounds.mjs --trim`.
On trial: more ways of playing for CHORDS, KEYS and PAD (`src/music/hands.js`), only with `?nuovi` in the address (`BOUCLE_NUOVI=1` for the tests).
