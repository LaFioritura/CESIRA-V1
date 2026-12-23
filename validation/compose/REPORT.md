# COMPOSE: the page you write on, and TOUCH

**COMPOSE** (switch MACHINE / COMPOSE). Same instruments, but the notes are yours: seven tracks, four scenes of 4 or 8 bars, one chord per bar, a song order. Notes have any length and their own velocity. Write by tapping, by playing A-L, the note names or a MIDI keyboard. The machine helps only when asked: PROPOSE (one instrument), FILL THE REST (only empty ones), PROPOSE CHORDS, CHORDS FROM MY MELODY, TAKE THE MACHINE'S SONG. Undo, WAV, MIDI, DAW, saved on the device and in the project file.

**TOUCH** LIVE / FLAT: with LIVE, a harder note is also brighter. LIVE for new sessions; saved sessions keep FLAT until changed.

Fixed on the way: RENDER FUTURE cloned the brain by reference, so rendering moved the live mixer. It is now a deep copy. The DAW also forgot that a captured bass note was slapped.

Checked (`npm run test:compose`): writing, long notes, moving, velocity, undo, chords, recording from the keys, phone, reload, going back to the machine. The MIDI path is tested with simulated messages, not with a physical keyboard.

Unchanged: with TOUCH FLAT the engine output is identical sample for sample (2 songs, 40 s each); the notes of FREE, LOOPS and ALL GENRES are identical to the earlier versions.
