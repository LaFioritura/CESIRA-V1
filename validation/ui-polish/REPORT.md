# PLASTIC HELL: graphics cleanup (overlaps, knobs, scrollbars)

* **Before:** commit `fe70b56`. **Restore:** `git checkout fe70b56 -- plastic-hell/src/ui`. Alternatively, delete the block marked `UI POLISH (Dec 2026)` at the end of `styles.css`: every fix is in that block, as overrides.
* **User request:** "many graphics problems, pieces of graphics overlapping, some knobs too big, scrollbars here and there; improve it without destroying anything."

## How it was measured

New test `npm run test:ui` (`plastic-hell/tests/ui-audit.mjs`). It opens the app at **12 screen sizes**: 7 computers from 1024×768 to 1920×1080, and phones in portrait and landscape plus a tablet. In every view (6 grids, 6 racks, 6 phone views, at the top and at the end of the scroll) it measures:

* every control or text that **covers** another one;
* every **visible scrollbar**;
* page scroll on the computer and sideways scroll on the phone;
* content left hidden under the phone's bottom bar;
* knob sizes per area.

| 169 views | Before | After |
|---|---|---|
| Overlaps | **90** | **0** |
| Visible scrollbars | not counted separately (200 scrollable areas) | **0** |
| Left column with an inner scrollbar | 5 out of 7 computer sizes (up to 205 px cut off) | **0** |
| Computer page scroll / phone sideways scroll | 0 / 0 | 0 / 0 |

## What was wrong and what changed

1. **MIXER:** a later CSS rule widened the REV/DLY send knobs to 68 px inside 60 px channels. They overlapped, and the row was cut off at the sides. They are now 24–30 px, side by side, with M/S always visible. On short screens the faders are a little shorter.
2. **Knobs cut square:** knobs resized by CSS were cropped instead of scaled, so the ring was missing on the right and at the bottom. A `viewBox` on the drawing fixed every knob in one go.
3. **DRUM grid:** the ON / L / M buttons next to the instrument names were cut off by the grid. The name column is wider (112 → 136 px) and the buttons are smaller.
4. **DECISIONS log:** the log text slid under the heading. The heading now stays in place, with a fade at the edges of the log.
5. **Left column:** headings and buttons are tighter, and knobs scale with screen height (40 → 38 → 34 px). Everything fits with no inner scroll, from 1280×720 up.
6. **Knobs, one family:** racks 40 px, DJ 42 px, phone 42–44 px (was 50–52). On the phone, names wrap onto two lines instead of being cut ("MOOG C…" → "MOOG CUTOFF").
7. **Scrollbars:** hidden everywhere in the app. Areas still scroll with the wheel, trackpad or a swipe, and a soft fade at the edge says there is more. The only place that still scrolls inside is the SOUND LAB on a 1024×768 screen, which is too small for it.
8. **Phone:** a dark background behind the whole page. Some phones painted it white below the first screen.

## Unchanged

* sound, composition and controls (only CSS plus one `viewBox` attribute);
* the desktop and phone layouts, the colours and the style.

## Tests

* `npm test`: **182 PASS**, 0 FAIL. No existing test was changed.
* `npm run test:ui`: PASS. It fails if an overlap or a visible scrollbar ever comes back.
* `npm run test:offline`: 6 PASS.
