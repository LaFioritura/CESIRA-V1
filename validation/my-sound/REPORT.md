# MY SOUND — the sounds you design

Rack tab MY SOUND (desktop) / first panel of SOUND (phone). Pick KICK, BASS, LEAD (or any other instrument), turn ATTACK / BODY / TAIL / COLOUR,
compare A (before) and B (mine), TRY it alone, give it a name, SAVE. THE MACHINE USES: ITS OWN · BOTH · ONLY MINE.

- While you sculpt, neither the brain nor the DJ moves that instrument. Once saved, the DJ plays around your values.
- Sounds stay on the device (their own storage key), across NEW SEED, NEW and new sessions. SAVE PROJECT carries them to another device; loading a project adds its sounds and never removes yours.
- The lead has a new knob, LENGTH (release). At its default (50) it is exactly the previous lead.

| Check | Result |
|---|---|
| No saved sounds: notes, automation and every parameter against 3df10a6 | 4000/4000 bars identical (4 seeds, SONG and FLOW) |
| With saved sounds: notes against the machine without them | 0/2700 bars different |
| ONLY MINE / BOTH / ITS OWN | 100 % / 56 % / 0 % of bars with your kick, bass, lead |
| Knobs that change the rendered sound (0.1 → 0.9) | 22/22; the weakest is the lead's DIRT |
| test:mysound (real clicks, desktop and phone) | PASS |
| brain, voices, e2e, layout, daw, silence, offline | PASS |
| test:ui | PASS, 176 views, 0 overlaps, 0 visible scrollbars |

On 1024×768 the panel still scrolls inside (112 px, no visible bar).

**Undo:** `git checkout 3df10a6 -- plastic-hell package.json`.
