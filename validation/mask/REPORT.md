# SOUND MASKS: one look for the whole piece

NONE / FRENCH / TAPE / NIGHT with a 0-100 knob, for the machine's songs and for your own page. FRENCH: crushed and dirty. TAPE: warm, soft, slightly alive, no hiss. NIGHT: dark, wide, far.

Default NONE. At 0 the engine output is identical sample for sample. The mask sits before the final silence and the limiter, so planned silences are still true silences and the peak stays under 0.91.

Measured (`npm run test:mask`, one song, seed 7): loudness within 0.3 dB of the unmasked mix; FRENCH at 100 lowers the peaks over the average by 3 dB; the first kick after four seconds of silence keeps 87 % of its peak or more; switching while playing does not click.

Not proved by these numbers: that a mask is beautiful. That is judged by ear.
