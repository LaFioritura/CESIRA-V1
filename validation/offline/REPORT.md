# PLASTIC HELL: yours, on your device, with no network

* **Before:** commit `ae4e0b4`. **Restore:** `git checkout ae4e0b4 -- plastic-hell vite.config.js package.json` and delete `public/plastic-hell`.
* **User request:** "I don't want to sell anything, I want it to be mine." This is the first of five steps toward that. It is the one that does not touch the sound.

## What changed

* **Installable as an app** on phone and computer: its own icon (the plastic bubble) and its own full-screen window with no browser bar.
* **Works with no network.** The first time you open it, every file (about 1 MB) is stored on the device. After that it opens and plays on a plane, in the countryside, or if Vercel disappears.
* **Updates still arrive.** When there is a network, the page is always fetched fresh. New versions come in by themselves, and the stored copy is used only when there is no network.
* **Saves and settings** stay on the device, as before.

## How to install it

| Device | How |
|---|---|
| **iPhone / iPad** (Safari) | Open the link → Share button → **Add to Home Screen** |
| **Android** (Chrome) | Open the link → ⋮ menu → **Install app** (or "Add to Home screen") |
| **Computer** (Chrome / Edge) | Open the link → install icon at the right of the address bar |

Install it from the **fixed link** of this branch, not from a single deployment's link. Each deployment link is a separate site, with its own saves.

## How it was done without breaking anything

* **The service worker** (`dist/plastic-hell/sw.js`) is generated at build time with the exact list of the built files.
  * It is registered **only in the built app**. Development and every existing test run exactly as before.
* **Worker and worklet:** some browsers do not route the brain worker and audio worklet scripts through the offline cache.
  * In the built app they are read with `fetch` (which the cache answers) and started from that copy.
  * Any failure falls back to the normal URL.
* **Unchanged:** the sound, the composition, the controls and the layout.

## Tests

* `npm test`: **182 PASS**, 0 FAIL. No existing test was changed.
* **New `npm run test:offline`:** builds the app, opens it once, **shuts the server down**, then checks the following. 6 PASS.
  * the app opens;
  * the brain composes and the engine plays (rms 0.08, 0 late notes);
  * a `?seed` link plays;
  * there are no page errors.
