# PLASTIC HELL — Technical baseline (Refinement v2, Phase 1)

**Rollback point:** commit `71d9e42` on `claude/awesome-feynman-wt52g8` (the last version before Refinement v2). To roll back, run `git checkout 71d9e42 -- plastic-hell package.json`, or reset the branch to that commit.

## Repository
- **Entry points.** `index.html` and `src/` are CESIRA V1, the legacy app, left untouched. Root `app.jsx` and `src/app.jsx` are legacy duplicates belonging to CESIRA and are unused by PLASTIC HELL. **PLASTIC HELL** = `plastic-hell/index.html` → `plastic-hell/src/main.jsx` → `ui/App.jsx`. It is built as a second Vite entry (`vite.config.js`).
- **Communication.**
  - UI (React) ↔ `engine/machine.js` (main thread) ↔ `engine/brain.worker.js` (Worker: brain, director, performer). The worker sends frame-stamped events through a MessagePort.
  - `audio/plastic-worklet.js` (AudioWorklet) is the only clock. It sends ticks with a wall-clock stamp, plus meters.
  - The brain is pure JS (`brain/*.js`, `library/*.js`, `tuning.js`) and can run in Node for tests.

## Baseline measurements (before Refinement v2, commit 71d9e42)
- **Build and tests.**
  - `vite build` OK; brain tests A–H: pass; e2e: pass; layout: pass.
  - **Playwright was not declared in package.json.** It worked only through a global install. Fixed: `playwright@1.63.0` is now in devDependencies (exact version, matching the preinstalled browsers).
- **Composition, FRENCH DESTROYER, seed 23, 10 min:**
  - riff active **0 %** of bars (the agent was switched off by the RIG);
  - acid, noise, lead off;
  - non-drum layer budget 1–2;
  - stab notes reached the output in only 21 % of bars (63 of 305), because collision arbitration removed them.
- **Mix (`reports/rig1.json`):** avg layers 3.06, max 5, crest 10.3 dB, low-mids 9 %. It is clean, but thin for the target style.
- **Determinism.**
  - The brain is seeded and restores bar-identically (test G).
  - The worklet used `Math.random()` in 9 places (oscillator phases, noise, drift), so rendered audio was **not** reproducible.
- **Recording.** Int16 chunks accumulate in RAM and are joined at stop. Memory is unbounded, and the approach is unsuitable for 30–60 min sessions.

## Phase 1 changes
- `tuning.js`:
  - `IDENTITY` per personality (core and support agents, default mix behaviour).
  - FRENCH DESTROYER: core = kick, snare, hat, bass, **riff**, **stab**; support = acid, noise, lead, fx, atmos.
- `tuning.js`: `MIX_MODES` **CLEAN / PUSHED / DESTROYED** replace the fixed `SPACE` limits.
  - The layer budget, mid-band maximum, background thinning, backbeat ownership, collision arbitration (strict / soft / off), pad sections, master drive/saturation and instrument drive multiplier all depend on the mode.
  - The DENSITY macro scales the budget ×0.55…×1.45.
- **Brain.**
  - Core agents are forced present in every non-breakdown section (riff and stabs enter after the intro).
  - The budget is prioritised by core identity.
  - Stabs may reinforce the riff on offbeats instead of being deleted.
- **UI.** MIX BEHAVIOUR selector in MASTER ENERGY.

## Phase 1 results (FRENCH DESTROYER, seed 23, 10 min)
- **Agent activity (% of bars):** kick 87 · snare 93 · hat 84 · bass 91 · **riff 90** · **stab 77** · acid 29 · lead 29 · noise 6 · atmos 8 · fx 5.
- **First entries:** kick bar 0, snare 4, hat 8, bass 12, riff 16, stab 16.
- **Voice check.** All 11 voices render audibly (`tests/voices.mjs`).
