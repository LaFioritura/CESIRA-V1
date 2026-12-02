# PLASTIC HELL v4 — Phase 3 (Agent Autonomy 2.0): report

To restore the end of Phase 2: `git checkout 9eb4906 -- plastic-hell`

## Certification of this phase

| Status | Verdict |
|---|---|
| **Technically verified** | ✅ All suites pass: brain A–P (including the 6 new autonomy checks), e2e, layout, daw. Live 10-minute run: 0 clipping, 0 silence, 0 dropouts, 0 late events out of 12 786, 0 page errors, heap 16–39 MB. |
| **Autonomy with consequences** | ✅ Measured on the notes actually played (see tests P). |
| **Musically validated** | ❌ Not certified — it needs listening. |

## What was wrong

In v3 the agents were obedient. The director picked scripted conflict stories, and the agents had no preferences, no inner state and no way to ask for anything.

## What changed

New module `negotiation.js`, wired into `brain.js` and `agents.js`.

**1. Profiles.** Every melodic agent, plus the noise and the hats, has its own numbers for:
* density, risk, tolerance for repetition, appetite for mutation, tendency to conflict;
* how much it wants the foreground;
* whom it prefers to answer and whom it prefers to fight;
* rhythmic and harmonic taste.

These numbers enter the proposal weights directly. For example, the acid's "unstable" harmonic taste multiplies its wish to raise tension by 1.5.

**2. Inner state, updated every bar:**
* **boredom** — how long it has been playing the same motif, measured against its tolerance;
* **frustration** — being kept quiet while it wants the foreground;
* **local motif memory** — each motif it played, how long, and how well its sections went. `REASSERT_IDENTITY` brings back its favourite.

**3. Intentions.** At every phrase each agent may propose one of the 12 intentions in the directive. A strong desire is the most likely to come up, but a weaker one sometimes surfaces (weighted by desire²).

**4. Negotiation.** The director scores each proposal against the context:
* the section: a release protects coherence, a tension section invites conflict;
* density against the layer budget;
* harmonic stability;
* whether the agent just did the same thing;
* whether its motif is a theme, or an obsession invites it;
* whether it already waited.

It then:
* **accepts** at most two per phrase;
* **delays** a proposal, which comes back with a bonus;
* **rejects** it;
* **lets a conflict happen** when two accepted intentions clash in a tense context or on a bold choice;
* **combines** them, for example "RIFF keeps its motif + STABS answer";
* grants **temporary dominance** to a long-frustrated agent.

It does not always pick the safe option: sometimes it takes a conflictual risk on purpose, more often when the long-form monotony score is high. Repeated interruptions lose value, so they stay a gesture rather than a tic.

**5. Consequences.**
* new motifs, developments and counter-rhythms (the bass gets a new syncopated line avoiding the riff, others play a counter-riff);
* relations ANSWER / COMPETE / DISPLACE / CONTRADICT, which survive into the next section while they are still valid;
* protected motifs: a kept motif cannot be replaced by the machine, but a human can always replace it;
* acid chromatic passing tones and tritones;
* the bass breaking free of the kick;
* noise feedback;
* the noise chop that cuts the drums;
* octave changes, withdrawals with a scheduled return, and taking the front.

**6. The scripted conflict stories (v3) remain, but rarer:** the agents now propose most conflicts themselves.

**Bugs fixed along the way:**
* the dominance message reported the bar count after resetting it;
* the lead's profile made it fight for the foreground and dominate 15 times per run, against the Phase 1 rule. Its foreground wish was lowered.

## Tests (`npm run test:brain` → P, 3 seeds × 900 bars, checked on notes)

| Check | Result |
|---|---|
| the riff keeps its motif and its notes really stay | 56 of 59 kept motifs unchanged for 8 bars |
| the bass changes its rhythm on its own (onsets change) | 13 of 14 accepted moves |
| the acid creates harmonic tension (chromatic notes played) | 10 of 12 accepted moves |
| the noise interrupts (drums cut from step 12, plus a chop) | 22 of 22 verified in the notes |
| the stabs answer the riff (mostly in its gaps) | 19 of 24 |
| the director accepts, rejects, delays, combines, allows conflict, grants dominance, protects releases | all decision types observed; 21 refusals that protected a release |

In simulation (3 × 900 bars), 11 of the 12 intentions were used. `CHANGE_REGISTER` was never chosen; for the riff that job is already done by the riff engine.

## Live Test C — negotiation (real app, 10 min, seed 23): `v4p3-negotiation.wav`

**Decisions in the log:**

| Decision | Count |
|---|---|
| Accepted | 35 |
| Delayed | 39 |
| Rejected (with a stated reason) | 23 |
| Combined | 1 |
| Conflicts allowed | 2 |

**Moments to listen to:**

| Time | What happens |
|---|---|
| 0:20 | the director **takes a risk**: the noise cuts the drums at step 12 |
| 0:40 | the bass gets a counter-rhythm against the riff (M11) |
| 1:35 | **COMBINED**: the riff keeps its motif and the stabs answer it in its gaps |
| 4:36–4:51 | the noise feedback swells; the lead develops its motif; the noise competes with the hats; the stabs take a new pattern |
| 5:27 | the bass counter-rhythm M29 against the riff, while the riff insists on keeping its motif: **CONFLICT ALLOWED** |
| 5:47 | the acid answers with a counter-line in the bass's gaps; the bass keeps its rhythm (conflict allowed again) |
| 6:42 | the noise interrupts the bar |
| 7:17, 7:47 | the riff takes up the obsessed theme "ref-answer" |
| 7:32 | the stabs answer the lead |

**Audio and activity:**

| Peak | RMS | Crest | sub | low | lowmid | mid | high | air |
|---|---|---|---|---|---|---|---|---|
| −0.90 dBFS | −11.6 dB | 10.7 dB | 21.7 % | 12.2 % | 15.9 % | 25.9 % | 16.2 % | 8.2 % |

| Agent | Active (% of polls) |
|---|---|
| acid | 54 |
| riff | 63 |
| stab | 76 |
| noise | 51 |
| lead | 41 |

## Honest limits

1. **Riff activity fell to 63 %** in this run, against 78–88 % before. Withdrawals and obsessions led by other agents leave it out more often, which goes against "the riff is the protagonist". To check by ear, and probably to rebalance in Phase 5 (personalities).
2. **The lead is more present (41 %),** because its "answer" intentions are accepted.
3. **Some desire scores exceed 1.0** (for example the noise wanting a new pattern: 1.44). Only the ranking is affected, and only during the weighted choice. Cosmetic, left as recorded.
4. **Combinations are rare:** 1 in 10 minutes live, and 7 in 3 × 900 bars of simulation.
5. **Unchanged from v3:** in the browser the same seed gives the same session, but Node and Chromium diverge.

## What to listen for

* **5:20–6:00:** the bass and the riff disagreeing on purpose. Is it tension, or a mess?
* **1:30–2:10:** do the stabs really sound like an answer to the held riff?
* **0:20 and 6:42:** do the interruptions sound like a gesture?
* **Overall:** do the agents feel like different personalities? Does the riff still lead?
