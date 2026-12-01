# PLASTIC HELL v4 — Audit of v3 and implementation plan

**v3 baseline:** commit `9ac81d2`. The live tests and reports are in `validation/v3-*`.
**Restore v3:** `git checkout 9ac81d2 -- plastic-hell package.json`

**Branch:** this session may only push to `claude/awesome-feynman-wt52g8`, so v4 continues there. Every phase is its own commit, so each step can be reverted on its own. The v3 baseline stays reachable through the commit hash above.

**Working rule** (from the user's recommendation): one phase at a time. Each phase is delivered with working code, tests and audio renders, then **stops for listening** before the next phase starts.

## 1. Audit — what the code really does

I read the modules listed in the directive and traced the data flows. The figures below come from measurements, not from reading alone.

### 1.1 Obsession never reaches OBSESSED live: the root cause

The data comes from 6 seeds × 900 bars, using `obsession.js` and `tuning.js → OBSESSION`.

* **Importance grows only while a theme is playing.** It rises by +0.004 per foreground bar and falls by −0.0012 every bar.
* **A return counts only after an absence.** `scheduleReturn` waits until a theme has been silent for 24–96 bars. A theme that keeps playing never "returns", so its `returns` count stays at 0.
* **The two rules contradict each other.** The `theme → developing` transition needs returns ≥ 2, which requires absence. The `developing → obsessed` transition needs importance ≥ 0.58, which requires presence.

Of 24 017 theme-bars sampled (4 seeds × 900 bars):

| Blocked because | Share |
|---|---|
| not developing (no returns, because the theme never left) | 64 % |
| developing, but importance had decayed while it was absent | 33 % |
| developing with enough importance, but not enough returns | 3 % |

Other facts:
* Themes are heard in 39 % of the bars of their lives.
* 12 of 67 themes retire after about 300 continuous plays. That is repetition, not recurrence.
* Importance saturates at 1.0 on themes that are simply looped.

**Conclusion:** lowering the thresholds would not fix this. Importance has to measure recognition (sections, agents, transformations, recurrence after absence, human adoption), not play count. Returns have to include re-entries in new sections and adoption by other agents. → **Phase 2**

### 1.2 The director still forces BUILD before every DROP

In `director.js → planSection`, if the previous section does not prepare a drop, a BUILD of 4–8 bars is **always** inserted before it. The anti-formula layer then reviews only BUILD→DROP. As a result, abrupt drops, drops after silence and false drops cannot occur. → **Phase 4**

### 1.3 Acid presence

These causes apply together:

* In orchestration, acid presence is the product of five factors (presence × density × focus × acidity × budget), and the space budget cuts it first because it is not a core voice.
* The mix engineer lowers it by 3 dB whenever the bass leads.
* The acid register (MIDI 36–64) overlaps the bass (28–52), so it is masked. In the seed 23 offline stems, acid was audible 0 % of the time.
* There is no musical function: the acid plays one generic sequence everywhere.

In v3 Test A, acid was active 28 % of the time, against 52 % in v2. → **Phase 1**

### 1.4 Riff

* There is one act theme for the riff, but no secondary riff.
* Phrase-level development, mutations and theme returns can change the riff's notes at almost any phrase boundary, and **nothing protects a riff that should stay unchanged while its sound develops**.
* Riff timbre automation is limited to the section-level `acut` narrative.
* Articulation (note length) never changes. → **Phase 1**

### 1.5 Kick and bass

* v3 added a frequency-dependent sidechain, kick-tail shaping and a low-band compressor.
* But the bass articulation ignores the kick: note lengths come only from the pattern.
* There is no context: the sidechain depth is the same in a DROP and in a BREAKDOWN without kick.
* The bass "avoid" relation only shifts notes by one step. → **Phase 1**

### 1.6 Other findings

| Area | Finding | Phase |
|---|---|---|
| Stabs | The voicings are good, but there is no disco-chop articulation, no answering of riff gaps, and no filtered chord development. | 1 |
| Lead | It enters by presence probability, even when it competes with a leading riff. | 1 |
| Noise | Six roles exist. Harmonic distortion, feedback and motif-contour reinterpretation are missing. | 1 |
| Personalities | They differ in focus, tempo, styles and section biases, but the **sound and mix** are almost identical. Only `IDENTITY.mixMode` differs. | 1, 5 |
| Agents | Relations and conflict stories are scripted by the conductor. Agents have no profile and do not propose intentions. | 3 |
| Bug, minor | In `conflicts.js`, the dominance message reports the bar count after it has already been reset. | 3 |
| Introduction | It always has 8–32 bars of layering, with the same strategy every time. | 4 |

## 2. Plan

| Phase | Content | Delivered with |
|---|---|---|
| **1 · Sonic identity** (this run) | • Acid engine with 3 functions (GROOVE / RESPONSE / BREAKDOWN), its own register and function-driven presence. <br>• Riff engine: main and secondary riff per act, ownership, a hold while timbre and articulation evolve, call-and-response. <br>• Context-sensitive kick/bass articulation and sidechain. <br>• New noise roles. <br>• Disco stabs and lead gating. <br>• Per-agent sonic fingerprints. <br>• Per-personality mix profiles. | code, tests, before/after fixed-seed renders with stems and masking (`mix-report --compare`), live Test A |
| 2 · Obsession | Recognition-based importance, returns that count re-entries and adoption, obsession-driven orchestration, a deterministic obsession test | after listening to Phase 1 |
| 3 · Agent autonomy | Profiles, intentions, negotiation with the director | — |
| 4 · Composition | Optional preparation before drops, negative space, introduction strategies | — |
| 5 · Personalities | Five decision systems and five 5-minute renders | — |
| 6 · Certification | All tests, real audio, comparison with v3 | — |
