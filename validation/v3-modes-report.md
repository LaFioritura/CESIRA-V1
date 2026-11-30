# v3 — CLEAN / PUSHED / DESTROYED, three comparable renders (live)

**Files:** `v3-mode-clean.wav`, `v3-mode-pushed.wav` and `v3-mode-destroyed.wav`, each 180 s.

**Conditions:**
* recorded live through the real app;
* the same seed (4242) for all three, in a fresh profile each time;
* the mode is set at start-up, with no other intervention.

**Code version:** final (commit `a0bb841`).

Because the seed is the same, PUSHED and DESTROYED played **exactly the same arrangement**, so their sections line up. CLEAN differs only in its last section (DROP instead of BREAKDOWN), because the mode also changes some musical decisions such as the layer budget and the noise roles.

| | CLEAN | PUSHED | DESTROYED |
|---|---|---|---|
| RMS | −13.7 dB | −12.0 dB | −10.4 dB |
| Peak | −3.9 dBFS | −3.9 dBFS | −4.0 dBFS |
| Crest | 9.8 dB | 8.1 dB | 6.4 dB |
| Clipped samples | 0 | 0 | 0 |
| DC | 8e-5 | 5e-5 | 2e-5 |
| sub | 25.9 % | 22.1 % | 18.9 % |
| low | 11.4 | 10.7 | 11.4 |
| lowmid | 7.8 | 10.5 | 11.1 |
| mid | 19.5 | 21.1 | 22.6 |
| high | 23.7 | 22.3 | 21.5 |
| air | 11.9 | 13.4 | 14.4 |
| Scheduler late / dropped | 0 / 0 | 0 / 0 | 0 / 0 |

## What actually differs (measured)

* **Loudness and density:** CLEAN → PUSHED → DESTROYED gains about +1.7 dB of RMS per step. The crest factor falls from 9.8 to 6.4 dB: the more destroyed, the more compressed and saturated.
* **Spectrum:**
  * DESTROYED moves energy from the sub into the mids: the mid saturation bus is at 0.6 in DESTROYED against 0.14 in CLEAN, and the harmonics generated from the bass are higher.
  * CLEAN keeps more sub and less low-mid, so the bands stay more separated.
* **Safety:** 0 clipped samples, DC < 1e-4, no runaway feedback and no NaN in any mode. The limiter, DC blocker and feedback caps are active in all three.

## Reference: offline renders, seed 23, 150 s (`v3-final-sonic-23.json`)

| Mode | RMS | Crest | sub | mid |
|---|---|---|---|---|
| CLEAN | −15.4 | 14.0 | — | — |
| PUSHED | −12.2 | 11.3 | 38.6 | 18.8 |
| DESTROYED | −10.6 | 9.6 | 31.6 | 23.7 |

These renders went through the real worklet. They include solo stems, which give each agent's audibility and the masking between agents.

## Limits

* The peaks stay at about −4 dBFS because these 3-minute renders never reach a full drop. They are not limited harder; they simply never got that loud.
* The high band at 22–24 % makes this seed bright, because the hats play in 100 % of polls. Judge by ear whether it sounds too bright.

**Status:** TECHNICALLY VERIFIED: all three modes are distinct and safe. Their *character* (clean / aggressive / industrial) needs listening.
