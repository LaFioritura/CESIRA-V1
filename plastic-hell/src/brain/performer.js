// THE PERFORMER — an agent whose instrument is the knobs. It plays the rig like a live act:
// slow filter journeys on the Moog, resonance swells, envelope tweaks, 909-style hat decay rides,
// DJ filter dips, delay/reverb throws and bass kills before drops. Every move is real automation,
// and it is mirrored into the agents' timbre so the knobs on screen turn by themselves.
import { clamp } from './rng.js';
import { aroundMine } from './mysounds.js';

const KNOBS = {
  'bass.cutoff': { agent: 'bass', key: 'cutoff', label: 'MOOG CUTOFF' },
  'bass.res': { agent: 'bass', key: 'res', label: 'MOOG RESO' },
  'bass.env': { agent: 'bass', key: 'env', label: 'MOOG ENV' },
  'bass.decay': { agent: 'bass', key: 'decay', label: 'MOOG DECAY' },
  'hat.decay': { agent: 'hat', key: 'decay', label: 'HAT DECAY' },
  'kick.decay': { agent: 'kick', key: 'decay', label: 'KICK DECAY' },
  'stab.cutoff': { agent: 'stab', key: 'cutoff', label: 'CHORD FILTER' },
};
export const DJ_KNOBS = Object.entries(KNOBS).map(([k, v]) => ({ id: k, ...v })).concat([
  { id: 'auto.filter', label: 'DJ FILTER', bipolar: true }, { id: 'auto.delay', label: 'DELAY THROW' }, { id: 'auto.reverb', label: 'REVERB THROW' },
]);

export class Performer {
  constructor(brain) { this.brain = brain; this.moves = []; this.last = ''; this.values = {}; }

  // current value of a knob (for the UI), following active ramps
  value(id) {
    const b = this.brain; const k = KNOBS[id];
    if (k) return b.agents[k.agent].timbre[k.key] ?? 0;
    return this.values[id] ?? 0;
  }
  free(id) { const b = this.brain; if (KNOBS[id] && b.designing === KNOBS[id].agent) return false; return b.bar - (b.userTouched[`knob.${id}`] ?? -999) > 32 && b.bar - (b.userTouched[`snd.${(KNOBS[id] || {}).agent}`] ?? -999) > 32; }

  ramp(auto, id, to, bars, why) {
    if (!this.free(id)) return false;
    if (KNOBS[id]) to = aroundMine(this.brain, KNOBS[id].agent, KNOBS[id].key, to);
    to = clamp(to); const from = this.value(id);
    this.moves.push({ id, from, to, start: this.brain.bar, bars: Math.max(0.25, bars) });
    auto.push({ s: 0, key: id, to, dur: Math.round(bars * 16) });
    if (why) this.say(why);
    return true;
  }
  say(msg) { if (msg !== this.last) { this.brain.say('dj', msg); this.last = msg; } }

  drop(agent) { this.moves = this.moves.filter((m) => !KNOBS[m.id] || KNOBS[m.id].agent !== agent); } // hands off this instrument

  // mirror ramps into agent timbre each bar so the on-screen knobs move
  tick() {
    const b = this.brain;
    this.moves = this.moves.filter((m) => {
      const p = clamp((b.bar - m.start + 1) / m.bars); const v = m.from + (m.to - m.from) * p;
      const k = KNOBS[m.id]; if (k) b.agents[k.agent].timbre[k.key] = +v.toFixed(3); else this.values[m.id] = v;
      return p < 1;
    });
  }

  bar(sec, bis, next, auto) {
    const b = this.brain; const rng = b.rng; const t = sec.type; const len = sec.len; const phrase = sec.phrase;
    this.tick();
    if (b.mode === 'manual' || b.freezeAll) return;
    const A = b.agents; const moog = A.bass.playing;
    // ---- section-level moves (planned at the downbeat of a section)
    if (bis === 0) {
      if (t === 'INTRO') this.ramp(auto, 'bass.cutoff', 0.12, 0, null), this.ramp(auto, 'bass.cutoff', 0.32, len, 'DJ: the Moog starts closed and opens through the intro');
      if (t === 'GROOVE' || t === 'VALLEY') this.ramp(auto, 'bass.cutoff', 0.24 + rng.next() * 0.12, len, 'DJ: slow filter journey on the Moog');
      if (t === 'DEVELOPMENT') { this.ramp(auto, 'bass.cutoff', 0.3 + rng.next() * 0.15, len, 'DJ: opening the Moog over the whole section'); this.ramp(auto, 'hat.decay', 0.2 + rng.next() * 0.5, len / 2, null); }
      if (t === 'BUILD') { this.ramp(auto, 'bass.cutoff', 0.5, len, 'DJ: filter rising with the build'); this.ramp(auto, 'bass.res', 0.45, len, null); this.ramp(auto, 'hat.decay', 0.65, len, null); this.ramp(auto, 'kick.decay', 0.22, len, null); }
      if (t === 'TENSION') { this.ramp(auto, 'bass.res', 0.5, len / 2, 'DJ: resonance rising'); this.ramp(auto, 'bass.env', 0.85, len / 2, null); }
      if (t === 'DROP' || t === 'RELEASE' || t === 'BURST') {
        this.ramp(auto, 'bass.cutoff', 0.42 + rng.next() * 0.1, 0, null); this.ramp(auto, 'bass.res', 0.35, 0, null); this.ramp(auto, 'kick.decay', 0.42, 0, null); this.ramp(auto, 'hat.decay', 0.3, 0, null);
        this.ramp(auto, 'bass.cutoff', 0.3, len, `DJ: drop — Moog wide open, then slowly closing over ${len} bars`);
        if (A.stab.playing) this.ramp(auto, 'stab.cutoff', 0.4 + rng.next() * 0.3, len, null);
      }
      if (t === 'BREAKDOWN') { this.ramp(auto, 'bass.cutoff', 0.16, 2, 'DJ: breakdown — everything filtered down'); this.ramp(auto, 'kick.decay', 0.7, 2, null); if (A.stab.playing) this.ramp(auto, 'stab.cutoff', 0.25, 2, null), this.ramp(auto, 'stab.cutoff', 0.6, len, null); }
    }
    // ---- phrase-level gestures: a musician touches one knob at a time
    if (bis > 0 && bis % phrase === 0 && moog && !['BUILD', 'BREAKDOWN'].includes(t)) {
      const g = rng.weighted({ swell: 0.25, env: 0.7, decay: 0.6, hats: 0.5, dip: 0.35, none: 0.9 });
      if (g === 'swell') { this.ramp(auto, 'bass.res', 0.42 + rng.next() * 0.1, phrase / 2, 'DJ: gentle resonance swell on the Moog'); /* no more squelchy acid screams on the bass */ this.brain.director.schedule(b.bar + phrase / 2, { action: 'djReturn', id: 'bass.res', to: 0.3 + rng.next() * 0.1, bars: phrase / 2 }, 'resonance back down'); }
      if (g === 'env') this.ramp(auto, 'bass.env', 0.35 + rng.next() * 0.5, phrase, 'DJ: playing the filter envelope');
      if (g === 'decay') this.ramp(auto, 'bass.decay', 0.15 + rng.next() * 0.6, phrase / 2, 'DJ: pluck ↔ sustain on the Moog decay');
      if (g === 'hats') this.ramp(auto, 'hat.decay', rng.chance(0.5) ? 0.68 : 0.18, phrase, 'DJ: riding the hi-hat decay');
      if (g === 'dip' && b.bar - (b.userTouched['m.filter'] ?? -999) > 16) { auto.push({ s: 0, key: 'auto.filter', to: -0.35, dur: 16 }, { s: 0, key: 'auto.filter', to: 0, dur: 32 }); this.values['auto.filter'] = -0.35; this.say('DJ: low-pass dip on the master, then back'); }
    }
    // ---- throws & kills around the end of phrases / sections — RESTRAINT: at most one gesture per section, where the plan wants it
    const lastBar = bis === len - 1; const phraseEnd = bis % phrase === phrase - 1;
    const plan = b.composer && b.composer.plan && !b.composer.plan.open ? b.composer.plan : null; const tr = plan ? plan.transition : 'free';
    if (bis === 0) this.gestureSec = { id: sec.id, n: 0 }; const canGesture = () => !plan || ((this.gestureSec || {}).n || 0) < (t === 'BURST' ? 2 : 1); const used = () => { if (this.gestureSec) this.gestureSec.n++; };
    if (phraseEnd && canGesture() && (lastBar ? ['tail', 'silence', 'prepared', 'free'].includes(tr) && rng.chance(0.7) : rng.chance(plan ? 0.08 : 0.3))) { used();
      auto.push({ s: 12, key: 'auto.delay', to: 0.95, dur: 0 }, { s: 15.5, key: 'auto.delay', to: 0.12, dur: 8 }); this.values['auto.delay'] = 0.95;
      this.say('DJ: delay throw on the last beat');
    } else this.values['auto.delay'] = 0.12;
    if (lastBar && (tr === 'tail' || tr === 'free') && rng.chance(0.4)) { auto.push({ s: 12, key: 'auto.reverb', to: 0.85, dur: 0 }, { s: 15.9, key: 'auto.reverb', to: 0.12, dur: 16 }); this.values['auto.reverb'] = 0.85; this.say('DJ: reverb throw into the next section'); }
    else this.values['auto.reverb'] = t === 'BREAKDOWN' ? 0.6 : 0.12;
    if (lastBar && next && ['DROP', 'RELEASE'].includes(next.type) && next.entry !== 'abrupt' && (tr === 'prepared' || tr === 'free') && moog && rng.chance(0.55)) {
      auto.push({ s: 0, key: 'bass.again', to: -60, dur: 2 }); b.mixGain.bass = -60; this.say('DJ: bass kill — one bar of air before the drop');
    }
    if (t === 'BUILD' || t === 'BREAKDOWN') this.values['auto.filter'] = this.values['auto.filter'] ?? 0;
    // ---- expressive sound manipulation, placed where it means something
    const P = b.space ? b.space() : {}; const wild = b.mixMode === 'destroyed' ? 1.5 : b.mixMode === 'clean' ? 0.5 : 1;
    if (b.form !== 'song' && phraseEnd && !lastBar && canGesture() && ['GROOVE', 'DROP', 'DEVELOPMENT', 'RELEASE'].includes(t) && rng.chance((plan ? 0.07 : 0.22) * wild)) { used();
      const steps = rng.pick([1, 2, 2, 4]); auto.push({ s: 12, key: 'fx.stutter', to: steps, dur: 0 }, { s: 15.95, key: 'fx.stutter', to: 0, dur: 0 });
      this.say(`DJ: beat repeat (1/${16 / steps}) on the last beat`);
    }
    if (t === 'BUILD' && lastBar && (tr === 'prepared' || tr === 'free')) { auto.push({ s: 8, key: 'fx.stutter', to: 2, dur: 0 }, { s: 12, key: 'fx.stutter', to: 1, dur: 0 }, { s: 15.95, key: 'fx.stutter', to: 0, dur: 0 }); this.say('DJ: stutter roll into the drop'); }
    if (b.form !== 'song' && t === 'TENSION' && (plan ? bis === len - 2 : bis % 2 === 1) && rng.chance(0.6 * wild)) { auto.push({ s: 0, key: 'fx.gate', to: 0.85, dur: 0 }, { s: 15.95, key: 'fx.gate', to: 0, dur: 0 }); this.say('DJ: rhythmic gate on the whole mix'); }
    if (lastBar && next && ['BREAKDOWN', 'VALLEY'].includes(next.type) && (tr === 'cut' || tr === 'free') && rng.chance(0.35 * wild)) { auto.push({ s: 12, key: 'fx.tapestop', to: 1, dur: 4 }); this.say('DJ: tape stop into the breakdown'); }
    if (lastBar && next && ['DROP', 'RELEASE'].includes(next.type) && next.entry !== 'abrupt' && (tr === 'prepared' || tr === 'free') && moog && rng.chance(0.4)) { auto.push({ s: 8, key: 'bass.bend', to: -12, dur: 8 }); auto.push({ s: 15.9, key: 'bass.bend', to: 0, dur: 0 }); this.say('DJ: pitch dive on the bass'); }
    if (t === 'TENSION' && bis === 0 && A.riff.playing && rng.chance(0.4)) { auto.push({ s: 0, key: 'riff.bend', to: -1, dur: 32 }); this.brain.director.schedule(b.bar + Math.max(1, len - 1), { action: 'djAuto', key: 'riff.bend', to: 0, dur: 8 }, 'riff back in tune'); this.say('DJ: detuning the riff (menace)'); }
    if (bis === 0 && (t === 'BUILD' || t === 'TENSION')) { auto.push({ s: 0, key: 'auto.drive', to: 0.25, dur: 0 }, { s: 0, key: 'auto.drive', to: 0.15 + 0.2 * wild, dur: len * 16 }); this.say('DJ: distortion swelling with the tension'); }
    if (bis === 0 && t === 'DROP') { auto.push({ s: 0, key: 'auto.drive', to: 0.25 * wild, dur: 0 }, { s: 0, key: 'auto.drive', to: 0.15, dur: 64 }); }
    if (bis === 0 && t === 'BREAKDOWN') { auto.push({ s: 0, key: 'auto.fb', to: 0.3, dur: 32 }); this.brain.director.schedule(b.bar + Math.max(2, len - 2), { action: 'djAuto', key: 'auto.fb', to: 0, dur: 16 }, 'delay feedback back down'); this.say('DJ: delay feedback swelling into the space'); }
  }

  state() { return DJ_KNOBS.map((k) => ({ id: k.id, label: k.label, bipolar: !!k.bipolar, value: +this.value(k.id).toFixed(3) })); }
  serialize() { return { moves: this.moves, values: this.values }; }
  restore(o) { if (o) { this.moves = o.moves || []; this.values = o.values || {}; } }
}
