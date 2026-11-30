# PLASTIC HELL v3 — Musical Identity & Evolution: plan and baseline

**Baseline commit:** `08cdc4e`, the end of Refinement v2, which was validated live. The rollback command is at the bottom.
**Branch:** `claude/awesome-feynman-wt52g8`. The session is only allowed to push to this branch, so v3 continues there instead of on a new branch. Each phase is a separate commit (P0 → P4), so `git log` shows the order and every step can be reverted on its own.

## 1. What already existed (inspected before changing code)

| Directive area | Existing system | Real limitation found |
|---|---|---|
| Anti-formula | Markov section graph (`director.js`) with "surprise" and a staleness signal | It never looked at its *own* habits. BUILD→DROP happened 81 % of the time, about 10 drops per 30 min, and the tension engine had a single preparation recipe. |
| Sonic identity | MIX_MODES, per-channel EQ/drive, kick sidechain | The sub took 33–38 % of the spectrum and the low-mids 22–24 % (mud), while the mids took only 9–13 %. Stabs were at −27.8 dB, almost inaudible. Noise was audible only 9–14 % of the time. Acid was never audible in the 150 s offline render (seed 23). |
| Noise | NoiseAgent with decorative bursts and section-end chops | It had no compositional role, and the space budget cut it first. |
| Agent conflicts | 8 relations (FOLLOW … TRANSFORM), CONTRADICT resolved at releases | Every relation was a single bar. There were no multi-bar stories, no dominance detection and no preserve/amplify decisions. |
| Motif evolution | Obsession: themes are promoted, return transformed and retire | The returns were local variations. Themes had no identity profile, no evolutionary state and no long-range trajectory. |
| Human co-composition | TEMPORARY/PERSISTENT/LEARNED for pattern edits, plus snapshots | Only pattern edits were classified. There was no automatic snapshot, no record of the machine's responses and no human-motif report, and human material could be replaced silently. |

## 2. Reproducible baseline (measured at `08cdc4e`)

### Audio: offline renders through the real worklet, seed 23, 150 s (`plastic-hell/tests/sonic.mjs --stems`)

| Mode | RMS | Crest | sub | low | lowmid | mid | high | air | noise audible | acid audible |
|---|---|---|---|---|---|---|---|---|---|---|
| CLEAN | −16.2 | 15.3 | 38.5 | 17.2 | 23.9 | 9.0 | 6.7 | 4.8 | 9 % | 0 % |
| PUSHED | −13.3 | 12.4 | 36.8 | 16.8 | 22.3 | 10.8 | 7.6 | 5.7 | 11 % | 0 % |
| DESTROYED | −11.7 | 10.8 | 33.0 | 16.4 | 23.8 | 12.8 | 8.0 | 6.0 | 14 % | 0 % |

Kick/bass masking was 31–34, the highest of any pair. The raw data is in `v3-baseline-sonic-23.json`.

### Structure: brain only, 6 seeds × 900 bars (about 29 min each), `plastic-hell/tests/structure.mjs`

| Metric | Baseline |
|---|---|
| drops per 30 min | 10.2 |
| BUILD → DROP | 81 % |
| repeated section trigrams | 28 % |
| distinct transitions | 23.5 |
| unconventional section lengths | 0 |
| release-preparation recipes | 1 |
| long-form interventions | 0 |

The raw data is in `v3-baseline-structure.json`.

## 3. Plan (executed in this order)

* **P0 — Sonic identity.**
  * Low end: a bass split with a frequency-dependent sidechain, generated harmonics, a master low-band compressor that lets transients through, a mono sub and a mud cut.
  * Mids: a parallel band-limited saturation bus through a moving formant pair, and punchier stabs.
  * Noise as an instrument: new voices and compositional roles.
  * Each mix mode gets its own tone settings.
* **P1 — Anti-formula and long-form.**
  * The director tracks its own habits and picks motivated alternative strategies.
  * The tension engine gets 7 preparation recipes.
  * A long-form monotony monitor responds when the music stops moving.
  * Themes get an identity profile, evolutionary states and new transformations.
* **P2 — Agent conflicts.**
  * New relations COMPETE and DISPLACE.
  * Multi-bar conflict stories, dominance detection, and preserve/resolve/amplify decisions.
* **P3 — Human co-composition.**
  * Every intervention is classified, with an automatic snapshot and a record of the machine's responses.
  * A human-motif report, protection for human motifs, and a UI that shows them.
* **P4 — Validation.**
  * Live tests A (5 min), B (30 min) and C (human), plus three mode renders, recorded through the real app and audio engine.
  * The reports must distinguish measurement from listening.

**Rollback to v2:** `git checkout 08cdc4e -- plastic-hell package.json`
