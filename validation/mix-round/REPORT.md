# PLASTIC HELL: mix round (and a check that it still composes)

* **Before:** commit `21aca37`. **Restore:** `git checkout 21aca37 -- plastic-hell`
* **User request:** "improve the mixing, the amount of sounds and the sound quality, and check that it can still compose".

## Does it still compose?

The current version was compared with `6835272`, the version the user called perfect. The sample was 10 runs × 300 bars, in SONG and FLOW form.

| | 6835272 | now |
|---|---|---|
| Melodic voices per bar (avg) | 1.25 | 1.24 |
| Bars with 0 / 1 / 2 / 3 / 4+ melodic voices | 19 / 45 / 29 / 7 / 0 % | 19 / 45 / 28 / 7 / 0 % |
| Bars identical to the previous one | 2.2 % | 2.2 % |
| Unique 16-bar blocks | 100 % | 100 % |
| Distinct chords per run | 9.7 | 9.9 |
| Distinct patterns (bass / acid / riff / stab / pad / lead) | 1397 / 335 / 610 / 504 / 75 / 79 | 1399 / 358 / 612 / 526 / 74 / 71 |

Composition is intact, and every brain acceptance test passes. The **amount of sounds** is reasonable: at most 3 melodic voices at once, mostly 1 or 2. It was not changed.

## Mix: what the measurements showed

Mix reports were made on seeds 23, 77 and 101, in SONG form, 180 s each.

* **The snare** was the first masking source in every seed: against hats, stabs, riff, lead, pad and bass. It had 10–18 % of its energy in the LOW band (80–250 Hz), where the bass and the pad live.
* **The dark lead had a bug** that I introduced in the previous round: a fixed 340 Hz high-pass meant for the old high lead. The lead now plays A3–A#4, so that filter cut its fundamentals and left it thin.
* **Kick/bass** overlap: 28–41 %. **Riff/pad** overlap: up to 26 % in the 250–800 Hz band.

## Changes (sound only; no note changes except the lowest lead chord tones)

* **Lead (DARK):** high-pass 340 → 150 Hz, so its fundamentals are back. Its chord tones never go below E3, where the bass lives. CLASSIC is unchanged.
* **Snare:** high-pass 120 → 170 Hz and 1 dB lower.
* **Pad:** when the riff leads, it gets half of the "lead carve" (about −1.25 dB and a little thinner).

## Results

| | Before | After |
|---|---|---|
| Snare LOW band (seeds 23 / 77 / 101) | 10 / 12 / 18 % | 7 / 9 / 11 % |
| Snare/bass overlap | 13 / 8 / 14 | 12 / 7 / 10 |
| Snare/pad overlap (101) | 22 | 20 |
| Snare/lead overlap (23) | 14 | 10 |
| Lead (23): level / LOW band | −18.5 dB / 7 % | **−15.8 dB / 18 %** (fuller) |
| Master loudness / dynamics | −12.3 / 9.9 dB | −12.3 / 9.9 dB |
| Clipping (300 s render) | 0 s | 0 s |

## What it did not solve

* **Kick/bass** overlap is unchanged (41 % in two seeds). Most of it is the low band they share. The sidechain is already active, and cutting further would take away the weight of the bass that was asked for.
* **Riff/pad** spectral overlap is unchanged (26 % in seed 101). The pad is a little lower when the riff leads, but both still live in 250–800 Hz. A real fix means moving one of the two in register, which would be a musical choice.
* **Bass/lead:** 12 % in seed 23. This comes from the low register of the dark lead itself.

`npm test`: 182 PASS.

## Second round: working on the three overlaps

**Measured:** seeds 23 / 77 / 101, SONG form, 180 s. Composition is identical in every measurement; only the sound changed.

### Tried and reverted

* **Shorter kick sub tail.** It reduced kick/bass overlap by only 1–2 points, but the master lost low-end weight: SUB share went 42 / 36 / 35 → 37 / 31 / 30 %. **Reverted:** the weight matters more than the metric.
* **Fixed pad scoop at 450 Hz for the riff too.** Riff/pad got worse (26 → 28) because the scoop sat under the lead's register, not the riff's.

### Kept

* **The pad scoop follows the voice it makes room for.** Under the dark lead, it is −6 dB, broad, centred at 420 Hz. Under the riff, it is centred at 850 Hz, where the riff sings, at 80 % strength when the riff leads and 50 % when it supports. The pad keeps its low body.
* **Dark lead high-pass at 180 Hz** and **bass high-pass at 38 Hz**, which only removes sub-rumble under the fundamental.

### Results

| | Start | Now |
|---|---|---|
| Riff/pad overlap (101) | 26 | **23** |
| Bass/lead overlap (23) | 12–13 | **11** |
| Atmos/lead overlap (77) | 12 | 11 |
| Master SUB share | 42 / 36 / 35 % | 43 / 36 / 35 % (weight kept) |
| Kick/bass overlap | 41 / 28 / 41 | 41 / 28 / 41 (unchanged, on purpose) |
| Master loudness | −12.3 / −12.0 / −11.9 dB | −12.3 / −11.9 / −11.8 dB |
| Clipping (180 s render) | 0 s | 0 s |

**Why kick/bass stays as it is.** Both live in the sub, and the sidechain already ducks the bass under every kick. Lowering the number further would mean thinning the kick or the bass, and the first attempt showed that this costs exactly the weight that makes the machine hit.

`npm test`: all PASS, 0 FAIL.
