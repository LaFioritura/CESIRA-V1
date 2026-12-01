# PLASTIC HELL v4 — Phase 1 (Sonic Identity Engine 2.0): report

* **Audit and plan:** `v4-audit-and-plan.md`.
* **v3 baseline:** `9ac81d2`, restored with `git checkout 9ac81d2 -- plastic-hell package.json`.
* **Working rule:** Phase 1 only, then **stop for listening** before Phase 2.

## Certification of this phase

| Status | Verdict |
|---|---|
| **Technically verified** | ✅ All suites pass: brain A–N (including 8 new N tests), e2e, layout, daw, modes. Live Test A: 0 clipping, 0 silence, 0 dropouts, 0 late events out of 5934, 0 page errors. |
| **Musically validated** | ❌ **Not certified.** I cannot listen. The A/B files are delivered with this report. |
| **Improvement claimed** | **Partial.** Several targets are clearly met, and one is clearly not. See below. |

## What was wrong · what changed · how it was tested · result

### 1. Acid: two real bugs, then three musical functions

| | |
|---|---|
| **Wrong** | • **Engine bug.** The acid voice's "DC guard" called `SVF.run()`, which returns the **low-pass** output, at 40 Hz. The acid was therefore mostly filtered away, and more so on higher notes: −14 dB at MIDI 36–43, falling to −31 dB at MIDI 64–69. This is the real reason v3 measured the acid as "inaudible". <br>• **Same bug in the snare.** Its bright-noise path also returned the low-pass output (a 300 Hz rumble instead of brightness). <br>• **No musical role.** The acid played one generic sequence everywhere, and its presence came down to dice. |
| **Changed** | • Both filters fixed. <br>• Cutoff key tracking and resonance make-up gain added. <br>• `AcidAgent` has three functions, chosen per section: **GROOVE** (a hypnotic loop locked to the kick, accents on the off-steps, slides, resonance), **RESPONSE** (answers the riff in its silences with the riff's own notes, avoids the stabs, chromatic tension) and **BREAKDOWN** (long evolving phrase, drifting harmony, resonance journeys). <br>• Presence follows the function, weighted by personality. <br>• Register 40–62, between the bass and the riff. |
| **Tested** | Voice level per register through the real worklet. Fixed-seed stems (`mix-report`). Tests N. Live Test A. |
| **Result** | • **Voice level is now flat across registers,** −14 to −12 dB (it was −14 to −31). <br>• **Stems:** acid audible 0 % → **79 %** of the time (seed 23); 8 % → 28 % at −31 → −16 dB (seed 4242); −34 → −17 dB (seed 997). <br>• **Personality order** (600 bars): ACID PSYCHOSIS 99 % > DESTROYER 68 % > POP 20 %. <br>• **Live Test A:** acid active 35 % (v3: 28 %), and all three functions used. |

### 2. Riff: the protagonist

| | |
|---|---|
| **Wrong** | Any phrase decision could change the riff's notes. There was no secondary riff, and articulation never changed. |
| **Changed** | • A main riff per act is **held**: its notes are locked for 8–16 bars. Only a human, or the riff itself, can replace it, and the riff announces each refusal. <br>• While the riff is held, one **timbral move** per phrase (filter, resonance, drive, detune, articulation or register), which restores itself. It never overrides a human knob. <br>• A **secondary riff** per act (the counter-rhythm of the main one) **answers every fourth bar.** |
| **Tested** | Tests N: 410 of 436 held bars had their notes unchanged, with 28 timbral moves; 7 secondary riffs and 27 sections with answers over 600 bars × 2 seeds. Live Test A log. |
| **Result** | **Live Test A:** M6 held from 65 s with filter, resonance, octave and drive moves. The secondary riff M16 was born at 176 s and answered the main riff from then on. |

### 3. Kick ↔ bass

| | |
|---|---|
| **Changed** | • Context-dependent bass articulation: **tight** in drops and grooves (the bass speaks 0.12 step after the kick and stops before the next one), **long** in breakdowns, **pump** in releases and developments (short offbeats, deeper sidechain), **free** in some tensions (it ignores the kick). <br>• Sidechain depth per section (`m.bassDuck`). |
| **Tested** | Test N: in tight sections, 2234 of 2287 bass notes never start on a kick and end before the next one. |
| **Result, honest** | • The masking index improved on seed 997 (41 → 24) but got **worse** on seed 23 (22 → 31) and seed 4242 (44 → 49). <br>• The index compares spectral *shape* in 0.5 s windows, so it **cannot see** the timing separation. It also rises because v3's kick-tail trim made the kick's spectrum more bass-like. <br>• **Your ears decide:** listen for the kick on the downbeats of the drops. |

### 4. Noise, stabs, lead, fingerprints, personalities

| Area | What changed |
|---|---|
| Noise | New roles: **HARMONIC** (tuned feedback on the chord root plus a crushed fifth), **FEEDBACK** (bursts into a swelling delay feedback, capped), **CONTOUR** (the main riff's rhythm played as industrial metal). The roles that double a rhythm are 1–2 dB lower. Percussive noise counts as a layer while the acid is busy. |
| Stabs | Modes **DISCO** (short offbeat chops plus a filter sweep), **PUNCT** (a downbeat chord every 2 bars), **RESPOND** (in the riff's gaps), **REPEAT** (ratcheted chords at phrase ends). **Bug found:** the "complement" relation deleted every chord that fell on a riff step, so with a held riff the stabs vanished. It now moves the chord to a free offbeat. |
| Lead | It no longer leads against a leading riff outside BREAKDOWN, RELEASE, DEVELOPMENT and VALLEY. Test N: 0 clashing bars. |
| Fingerprints | Each agent has its own stereo place (acid right, lead left, hats slightly right, noise slightly left; the low end stays centred). |
| Personalities | `PERSONA_MIX` gives each personality its own tone offsets (mid bus, formants, bass harmonics) and instrument weights. Those are only the first step: the five decision systems are Phase 5. |

## Fixed-seed A/B against v3 (`mix-report --compare`, 150 s, DESTROYER)

| | Seed 997 (Test A seed) | Seed 23 | Seed 4242 |
|---|---|---|---|
| Time with > 5 layers | 65 → **35 %** | 45 → **58 %** ❌ | 79 → **71 %** |
| Kick/bass masking index | 41 → **24** | 22 → 31 ❌ | 44 → 49 ❌ |
| Snare/stab masking | 43 → **14** | 26 → (not in top 5) | 41 → 35 |
| New masking pairs | — | acid/riff 29, acid/stab 28 | riff/noise 35 |
| Riff level | −17.1 → **−14.4 dB** | −12.2 → −12.7 | −15.3 → −14.0 |
| Sub share | 39 → 34 % | 23 → 20 % | 21 → 28 % |
| Crest | 7.3 → 8.2 dB | 7.2 → 6.4 dB | 6.2 → 6.8 dB |

The reports are in `plastic-hell/reports/v3-*.json` and `v4p1c-*.json`.

## Live Test A (same seed as v3 Test A, 5 min)

| | v3 | **v4 Phase 1** |
|---|---|---|
| Peak / RMS / crest | −0.97 / −12.0 / 11.0 | −0.92 dBFS / −12.5 dB / **11.6 dB** |
| sub · low · lowmid · mid · high · air | 37.1 · 17.9 · 11.7 · 17.1 · 9.2 · 6.6 | **30.3** · 15.1 · **17.1** ❌ · 16.8 · 12.1 · 8.5 |
| acid · noise · stab · riff (% active) | 28 · 33 · 77 · 88 | **35** · **47** · 57 ❌ · 82 |
| Scheduler | 0 late / 6487 | 0 late / 5934 |

Same seed, but the structure diverged: the new rules change decisions from the first BUILD onward.

## Mode renders (offline, seed 23, 150 s)

| | CLEAN | PUSHED | DESTROYED |
|---|---|---|---|
| RMS | −14.9 dB | −12.2 dB | −10.3 dB |
| Crest | 14.0 dB | 11.3 dB | 9.4 dB |
| Sub | 26 % | 21 % | 16.5 % |
| Mid | 24 % | 25 % | 31.5 % |

All three have 0 clipping and are still clearly distinct.

## What did NOT improve (honestly)

1. **The mid band of the live Test A is unchanged** (16.8 % against 17.1 %), and the **low-mids rose** (11.7 → 17.1 %). The acid now sits at 40–62, partly in the low-mids.
2. **Stab presence in the live Test A fell** (77 → 57 %), even after fixing the "complement" bug. The fixed-seed renders show it recovering on seeds 23 and 4242, but not on 997.
3. **Clutter on seed 23 is up:** more than 5 layers 58 % of the time, against 45 %, because the acid, now audible, adds a layer. New acid/riff and acid/stab masking.
4. **The kick/bass masking index got worse on 2 of 3 seeds.** It is a measurement limit in part, but not proven to be only that.
5. **The stems** (`stems.mjs`) go through the master bus (compressor and limiter), so they are *not* raw channel outputs. Their average dB includes silent seconds.
6. **Test H is timing-sensitive:** under heavy CPU load (parallel renders) it failed once (worst bar > 40 ms against a 1970 ms bar). It passes when the machine is idle.

## What to listen for (A/B, same seed)

* `v3-test-A-french-destroyer.wav` against `v4p1-test-A-french-destroyer.wav`.
* **Acid:** does it now have a voice (126 s GROOVE, 146 s BREAKDOWN)?
* **Riff:** does the held riff M6 stay recognisable while its sound moves (65–100 s), and does the answer M16 work (from 176 s)?
* **Kick:** does it still punch through the bass in the tight sections?
* **Low-mids:** is the mix muddier than v3?
* **Stems:** riff, acid, bass, kick, stab and noise alone.

**Next step: your listening decides what stays before Phase 2 (obsession).**
