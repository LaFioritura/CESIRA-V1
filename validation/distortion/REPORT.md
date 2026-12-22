# DISTORTION: FINE and CLASSIC

Switch in SOUND LAB, next to AGENT SOUND. FINE is the default; CLASSIC is the previous sound. The choice survives sessions and NEW SEED.

## What FINE changes

1. Every synth distortion, the mid bus and the master distortion run at 4x the sample rate, so harmonics above the audible range are filtered out instead of folding back out of tune.
2. Square and saw edges of acid, stab and lead are band-limited.
3. Half of the sub goes around the master distortion: the low end grinds the rest less.
4. In CLEAN sections the master curve fades out completely.
5. The lead's DIRT bites above 40.

Untouched: kick and snare voices, CRUSH (it is meant to be digital), the final limiter.

## Measured on the real engine (`npm run test:distortion`)

| | CLASSIC | FINE |
|---|---|---|
| Out-of-tune dirt: acid saw / acid square (high note, DRIVE at maximum) | -31 / -25 dB | -51 / -48 dB |
| Out-of-tune dirt: square stab / classic lead | -23 / -24 dB | -47 / -55 dB |
| Out-of-tune dirt: riff | -50 dB | -57 dB |
| Sidebands a bass adds around a held riff note | -5.3 dB | -8.8 dB |
| Lead DIRT 10 → 90, change in the sound | 16 | 34 |

- CLASSIC against commit 78495bf: identical sample by sample (3 seeds, PUSHED / CLEAN / DESTROYED, 20 s each).
- Level: FINE stays within 0.5 dB of CLASSIC in those nine cases.
- Composition: 4000/4000 bars identical.
- Engine load, one core of the test machine: about 13–25 % CLASSIC, 16–28 % FINE. Not measured on a phone.
- Found and fixed on the way: in half-clean sections a first version lost 7 dB of hi-hat highs (phase cancelling). The test now checks it.

**Undo:** choose CLASSIC, or `git checkout 78495bf -- plastic-hell package.json`.
