// FORM: PIECE — the machine performs a written piece (piece.js). This file is the player: it turns the pages, sets the sounds and the light of every part,
// and leaves room for your hands: what you hold, edit, mute or force plays your way, everybody else goes on with the piece.
// SONG and FLOW never enter here.
import { writePiece } from './piece.js';
import { Rng, clamp, lerp } from './rng.js';
import { hash01, colourAuto } from './colour.js';
import { degreeToMidi, keyName, MODES } from './theory.js';
import { AGENT_IDS, RENDER_ORDER, DRUM } from './agents.js';
import { retune, toPattern } from './writer.js';
import { fingerprint, emptyLane } from './patterns.js';
import { turn } from './knobs.js';
import { PROFILES } from './governor.js';

const r3 = (x) => Math.round(x * 1000) / 1000; const VOICES = ['riff', 'acid', 'stab', 'lead'], NOTES = ['bass', ...VOICES, 'atmos'];
const PAGE = { open: 'INTRO', say: 'VERSE', phase: 'VERSE', other: 'BRIDGE', echo: 'BRIDGE', strain: 'PRE', both: 'CHORUS', close: 'OUTRO' }; // the nearest page of COMPOSE
const WANT = { INTRO: ['open'], GROOVE: ['say', 'phase'], DEVELOPMENT: ['other', 'phase'], BUILD: ['strain'], TENSION: ['strain'], DROP: ['both'], RELEASE: ['both'], BURST: ['both', 'strain'], BREAKDOWN: ['echo', 'close', 'other'], VALLEY: ['other', 'echo'] };
const WHY = { open: 'the idea is born', say: 'the idea speaks', other: 'a second idea', strain: 'the idea is squeezed', echo: 'what is left of it', both: 'the two ideas together', phase: 'the idea turns like a wheel', close: 'the idea goes home' };
const CLEAR = [['auto.level', 0], ['auto.drive', 0], ['auto.noise', 0], ['auto.fb', 0], ['auto.formant', 0.5], ['m.leadCarve', 0]];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
let cached = { k: null, p: null }; // a piece takes a few thousandths of a second to write: the last one is kept
const read = (seed, n, mood) => { const k = `${seed}:${n}:${mood}`; if (cached.k !== k) cached = { k, p: writePiece(seed, n, mood) }; return cached.p; };

export class PieceForm {
  constructor(b) { this.b = b; this.reset(); }
  reset() { Object.assign(this, { n: 0, at: 0, last: 0, part: -1, mood: 'mixed', hold: 0, still: null, jump: null, mv: null, own: null, ratio: 1, bpm: 0, keyWas: null, shown: {} }); }
  get on() { return this.b.form === 'piece' && this.b.mode !== 'manual'; }
  get p() { return read(this.b.seed, Math.max(1, this.n), this.mood); }

  // ---------------------------------------------------------------- the page
  bar() {
    const b = this.b; b.planLog = []; const auto = []; const d = b.director; d.scheduled = d.scheduled.filter((x) => x.bar > b.bar);
    if (this.jump && (this.jump.at === undefined || b.bar >= this.jump.at)) { const j = this.jump; this.jump = null; if (j.next) this.at = this.n ? this.p.bars : 0; else { this.at = j.to; this.part = -1; } }
    if (b.pendingSnapshot && b.bar % 4 === 0) { b.applySnapshot(b.pendingSnapshot); b.pendingSnapshot = null; }
    if (!this.n || this.at >= this.p.bars) this.begin(auto);
    const p = this.p; const now = p.score[this.at]; this.last = this.at; this.hands(now);
    if (now.part !== this.part) this.enter(now.part, auto);
    const sec = d.section; const bis = b.bar - sec.start;
    // your tempo stays above the tempo of the piece: its accelerations and its slowing down are still there
    if (this.bpm && Math.abs(b.targetBpm - this.bpm) > 0.01) { this.ratio = clamp(b.targetBpm / p.score[Math.max(0, this.at - (this.at ? 1 : 0))].bpm, 0.5, 2.4); } b.bpm = b.targetBpm = this.bpm = clamp(Math.round(now.bpm * this.ratio * 10) / 10, 60, 180);
    const ctx = b.contextForBar(); ctx.flags = {}; if (b.forceFill) ctx.flags.fill = true; if (b.forceGap) ctx.flags.gap = b.forceGap; if (b.forceImpact) ctx.flags.impact = true; b.forceFill = false; b.forceGap = null; b.forceImpact = false; b.interruptNext = null;
    b.lastCtx = ctx; const by = b.renderAll(ctx); b.evaluator.observeBar(b, ctx, by);
    if (bis === 0) auto.push(...colourAuto(b, sec)); b.mixEngineer(sec, auto); b.performer.tick();
    const out = b.sendBar(by, ctx, auto, sec, bis); this.turn(); return out;
  }
  // where the next bar is: FREEZE and EXTEND go round on whole measures, so that seven stays seven
  loop(i) { const s = this.p.parts[this.p.score[i].part]; const L = s.M[0].len; const k = L / gcd(L, 16); const from = this.first(s.i); return Math.min(k < 3 ? k * Math.ceil(4 / k) : k, i - from + 1); }
  first(part) { return this.p.score.findIndex((x) => x.part === part); }
  turn() {
    const b = this.b; const p = this.p; let next = this.at + 1;
    if (b.freezeAll) { if (!this.still || this.at < this.still[0] || this.at > this.still[1]) this.still = [this.at + 1 - this.loop(this.at), this.at]; if (this.at >= this.still[1]) next = this.still[0]; } else this.still = null;
    if (!b.freezeAll && this.hold > 0 && (next >= p.bars || p.score[next].part !== this.part)) { const L = Math.min(this.loop(this.at), this.hold); this.hold -= L; next = this.at + 1 - L; }
    this.at = next;
  }

  // ---------------------------------------------------------------- a new piece: its own sounds, its own rig
  begin(auto) {
    const b = this.b; const g = b.gov; this.n++; this.mood = g.mood || 'classic'; Object.assign(this, { at: 0, part: -1, hold: 0, still: null, mv: null, own: null, ratio: 1, bpm: 0, keyWas: null, shown: {} }); b.forcedChord = null;
    b.rng = new Rng(Math.floor(hash01(`${b.seed}:piece:${this.n}:rng`) * 4294967295) + 1); b.renderRng = new Rng(b.rng.state ^ 0x5bd1e995); // whatever happened before, this piece is always the same
    const p = this.p; const used = new Set(p.score.flatMap((x) => Object.keys(x.notes)));
    for (const id of AGENT_IDS) { const a = b.agents[id]; a.phrase = null; a.ownUntil = 0; if (used.has(id) && b.userTouched[`en.${id}`] === undefined) a.enabled = true; }
    if (g.on) { g.s = null; const all = Object.keys(PROFILES); g.newRig(`piece:${this.n}`, g.style === 'electro' ? 'electro' : all[Math.floor(hash01(`${p.id}:genre`) * all.length)], null); g.knob('filter', b.rolled?.filter ?? 0.5, 0.5, auto); }
    else if (this.n > 1) b.choosePalette([...used].filter((x) => x !== 'fx'), 'a new piece');
    for (const [key, to] of CLEAR) auto.push({ s: 0, key, to, dur: 0 }); for (const id of AGENT_IDS) auto.push({ s: 0, key: `${id}.acut`, to: 0, dur: 0 }, { s: 0, key: `${id}.bend`, to: 0, dur: 0 });
    b.say('intro', `PIECE ${this.n} · ${p.label} · ${keyName(p.key)} · ${p.bpm} BPM · ${[...new Set(p.parts.map((s) => s.meter))].join(' → ')} · idea: ${p.germ.length} notes · ${p.parts.map((s) => s.title.toLowerCase()).join(' → ')}`);
  }
  // what a human (or a mutation) did to the key and to the chords stays until the end of the piece
  hands(now) {
    const b = this.b; const k = this.keyWas; if (k && (b.key.root !== k.root || b.key.mode !== k.mode)) { const w = p0(this.p, this.part); this.mv = { dr: b.key.root - w.root, mode: b.key.mode }; }
    if (this.keyWas && b.prog.id !== 'written') this.own = { id: b.prog.id, chords: b.prog.chords, barsPer: b.prog.barsPer || 1 }; void now;
    b.key = this.keyOf(now.key); this.keyWas = { ...b.key };
    if (!this.own) { const s = this.p.parts[now.part]; const seen = []; for (const c of s.chords) if (!seen.some((x) => x.deg === c.deg)) seen.push(c); b.prog = { id: 'written', chords: seen, barsPer: 1 }; }
  }
  keyOf(k) { return this.mv ? { root: (((k.root + this.mv.dr) % 12) + 12) % 12, mode: this.mv.mode } : { ...k }; }
  chordAt(o = 0) {
    const b = this.b; const bar = b.bar + o; const f = b.forcedChord; if (f && bar < f.until && bar >= f.from) return { deg: f.deg, seventh: f.seventh };
    if (this.own) { const L = this.own.chords; return L[Math.floor(Math.max(0, bar - b.director.section.start) / this.own.barsPer) % L.length]; } const i = clamp(this.last + o, 0, this.p.bars - 1); return { deg: this.p.score[i].chord.deg, seventh: false };
  }

  // ---------------------------------------------------------------- a new part: who is there, how much light, where the knobs go
  enter(i, auto) {
    const b = this.b; const p = this.p; const d = b.director; const s = p.parts[i]; const prev = d.section; const A = b.agents; this.part = i; this.hold = 0; const count = (k) => p.score.filter((x) => x.part === k).length; const from = this.first(i);
    if (prev) { const ev = b.evaluator.endSection(); b.memory.addSection({ id: prev.id, type: prev.type, start: prev.start, len: Math.max(1, b.bar - prev.start), energy: ev ? ev.energy : prev.energy, key: { ...b.key }, prog: b.prog.id, motifs: [], success: ev ? ev.success : null, dims: ev ? ev.dims : null, act: b.intel.act.n }); }
    const shape = (k, start) => { const x = p.parts[k]; return { id: `P${this.n}.${k}`, type: x.type, start, len: count(k), phrase: 4, energy: r3((x.e0 + x.e1) / 2), why: `${x.title.toLowerCase()} · ${x.meter} · ${WHY[x.act]}`, part: PAGE[x.act], songN: this.n }; };
    const sec = shape(i, b.bar); sec.len -= this.at - from; const main = s.act === 'other' ? p.voices[1] : p.voices[0]; const here = new Set(p.score.slice(from, from + count(i)).flatMap((x) => Object.keys(x.notes)));
    sec.orch = { fg: [main], levels: Object.fromEntries(AGENT_IDS.map((id) => [id, !here.has(id) ? 0 : id === main || ['kick', 'snare', 'bass'].includes(id) || (id === p.voices[1] && s.act === 'both') ? 2 : 1])) };
    d.section = sec; d.queue = []; d.forced = null; for (let k = i + 1, t = b.bar + sec.len; k < p.parts.length; k++) { const x = shape(k, t); d.queue.push(x); t += x.len; } d.strategy = WHY[s.act]; d.focus = main;
    for (const id of AGENT_IDS) if (!this.held(id)) A[id].level = sec.orch.levels[id];
    b.evaluator.beginSection(i ? clamp(Math.abs(p.parts[i - 1].e1 - s.e0) + 0.3) : 0.5);
    // the light: closed and far when little happens, open and near at the top
    const L = Math.max(16, sec.len * 16); const mine = b.bar - (b.userTouched['m.filter'] ?? -999) < 32; const light = (e) => r3(-0.42 * Math.pow(1 - e, 1.5)), room = (e) => r3(0.4 - 0.34 * e); const go = (key, a, z) => auto.push({ s: 0, key, to: a, dur: i ? 4 : 0 }, { s: i ? 4 : 0, key, to: z, dur: L - 6 });
    if (!mine) go('auto.filter', light(s.e0), light(s.e1)); go('auto.reverb', room(s.e0), room(s.e1)); auto.push({ s: 0, key: 'auto.delay', to: s.act === 'echo' ? 0.4 : 0.1, dur: 4 });
    { const near = (e) => r3((s.act === 'open' ? -3.5 : -7) * Math.pow(1 - e, 1.2)); auto.push({ s: 0, key: 'auto.level', to: near(s.e0), dur: i ? 6 : 0, w: 1 }, { s: i ? 6 : 0, key: 'auto.level', to: near(s.e1), dur: L - 8, w: 1 }); } // quiet parts are quiet: that is what makes the loud ones loud
    const g = b.gov; if (g.active() && g.rig) { const c = (e) => r3(-0.18 + 0.28 * e); for (const id of p.voices) if (['riff', 'lead', 'acid'].includes(id)) g.timbre(id, 'cutoff', c(s.e0), c(s.e1), sec.len, b.pendingAuto); g.timbre('atmos', 'cutoff', c(s.e0) * 0.7, c(s.e1) * 0.7, sec.len, b.pendingAuto); g.timbre('snare', 'decay', s.world ? 0.15 : -0.04, s.act === 'strain' ? 0.18 : 0, sec.len, b.pendingAuto);
      const R = g.rig.sound; g.knob('distortion', clamp((b.rolled?.distortion || 0) * 0.6 + R.distortion * lerp(0, 0.75, s.e1)), 2, b.pendingAuto); g.knob('width', clamp(R.width + (s.world ? 0.12 : 0)), 2, b.pendingAuto); g.knob('feedback', clamp(R.feedback + (s.act === 'echo' ? 0.15 : 0)), 2, b.pendingAuto); }
    b.say('plan', `${s.title} · ${s.meter} (${s.M[0].g.join('+')}) · ${s.n} measures · ${Math.round(p.bpm * s.tempo)} BPM · ${WHY[s.act]}`);
  }

  // ---------------------------------------------------------------- the bar that sounds
  held(id) { // yours: a sound you hold, or a pattern somebody changed after it was shown
    const b = this.b; const a = b.agents[id]; const was = this.shown[id]; if (was !== undefined && a.pattern && fingerprint(a.pattern) !== was) { a.ownUntil = Math.max(a.ownUntil || 0, (b.director.section ? b.director.section.start + b.director.section.len : b.bar + 16)); delete this.shown[id]; }
    return b.composer.humanHeld(id) || (a.ownUntil || 0) > b.bar;
  }
  release(id = null) { for (const x of id ? [id] : AGENT_IDS) { delete this.shown[x]; if (this.b.agents[x]) this.b.agents[x].ownUntil = 0; } }
  render(ctx, from = null) {
    const b = this.b; const by = from ? { ...b.lastBarNotes } : {}; ctx.key = { ...b.key }; ctx.chord = this.chordAt(0); ctx.nextChord = this.chordAt(1); let go = !from; const gap = ctx.flags.gap;
    for (const id of RENDER_ORDER) {
      if (id === from) go = true; const a = b.agents[id]; if (!go) { ctx.bus[id] = b.lastCtx && b.lastCtx.bus[id] || ctx.bus[id]; continue; }
      let n; if (!a.enabled) n = []; else if (this.held(id)) n = a.render(ctx); else { n = this.written(id, ctx, by); this.show(id, n, ctx); }
      if (gap !== undefined) n = n.filter((x) => x.s < gap).map((x) => (x.s + x.l > gap ? { ...x, l: Math.max(0.3, gap - x.s) } : x));
      n = n.filter((x) => x.s >= 0 && x.s < 16 && Number.isFinite(x.n)); a.publish(ctx, n); a.lastNotes = n; a.recordHistory(n); by[id] = n;
    }
    if (ctx.flags.impact && gap === undefined && go) { by.hat = [...(by.hat || []), { s: 0, n: DRUM.crash, v: 0.9, l: 16 }]; }
    b.lastBarNotes = by; return by;
  }
  // the notes of the piece, in the key and on the chord that really sound, and as DENSITY, REPETITION and EVOLUTION ask
  written(id, ctx, by) {
    const b = this.b; const p = this.p; let i = this.last; const h = (k) => hash01(`${p.id}:${this.last}:${id}:${k}`); const drum = !NOTES.includes(id); const loop = clamp((turn(b, 'repetition') - turn(b, 'evolution')) / 1.4, -1, 1), dens = turn(b, 'density');
    if (VOICES.includes(id) && loop > 0.12 && h('again') < loop * 0.75) { const L = this.loop(i); if (i - L >= this.first(this.part)) i -= L; }
    const src = p.score[i]; let n = (src.notes[id] || []).map((x) => ({ ...x })); if (!drum && n.length) { n = retune(n, src.key, src.chord.deg, ctx.key, ctx.chord.deg).map((x) => ({ ...x })); if (id === 'bass') for (const x of n) { while (x.n > 52) x.n -= 12; while (x.n < 28) x.n += 12; } }
    if (VOICES.includes(id) && id !== 'stab' && loop < -0.12) n = n.flatMap((x, k) => (x.l >= 2 && x.l < 7 && h(`turn${k}`) < -loop * 0.4 ? [{ ...x, l: r3(x.l / 2) }, { ...x, s: r3(x.s + x.l / 2), n: step(x.n, ctx.key, h(`way${k}`) < 0.5 ? 1 : -1), l: r3(x.l / 2), v: r3(x.v * 0.85) }] : [x])).filter((x) => x.s < 16);
    if (dens < -0.1 && ['hat', 'riff', 'acid', 'lead', 'snare'].includes(id)) n = n.filter((x, k) => x.v > 0.8 || k === 0 || h(`thin${k}`) > -dens * 0.55);
    if (dens > 0.1 && id === 'hat' && n.length) for (let s = 1; s < 16; s += 2) if (!n.some((x) => Math.abs(x.s - s) < 0.6) && h(`more${s}`) < dens * 0.4) n.push({ s, n: 42, l: 1, v: 0.34 });
    if (ctx.flags.fill && id === 'snare') { n = n.filter((x) => x.s < 8); for (let s = 8; s < 16; s += s < 12 ? 2 : 1) n.push({ s, n: DRUM.snare, l: 1, v: r3(0.45 + (s - 8) / 16) }); } if (ctx.flags.fill && id === 'hat') n = n.filter((x) => x.s < 8);
    n.sort((x, y) => x.s - y.s || x.n - y.n); if (id === 'bass') n = n.map((x) => ((by.kick || []).some((k) => Math.abs(k.s - x.s) < 0.01) ? { ...x, s: r3(x.s + 0.12), l: Math.max(0.35, r3(x.l - 0.12)) } : x)); // the kick owns its attack
    return n;
  }
  // the grid shows the bar that sounds: touch it and that is what you are touching
  show(id, n, ctx) {
    const a = this.b.agents[id]; if (id === 'fx' || id === 'noise') return; const drum = (map) => { const L = Object.fromEntries(Object.keys(map).map((k) => [k, emptyLane(16)])); for (const x of n) for (const [k, l] of Object.entries(map)) if (l.includes(x.n)) L[k][Math.floor(x.s)] = { v: x.v, p: 1, r: 1, l: 1 }; return { len: 16, lanes: L, style: 'written' }; };
    a.pattern = id === 'kick' ? drum({ kick: [DRUM.kick] }) : id === 'snare' ? drum({ snare: [DRUM.snare], clap: [DRUM.clap], perc: [DRUM.perc] }) : id === 'hat' ? drum({ closed: [DRUM.closed], open: [DRUM.open], metal: [DRUM.metal], crash: [DRUM.crash] }) : toPattern(n, ctx.key, ctx.chord.deg, a.oct + (id === 'lead' ? 1 : 0), id === 'stab' || id === 'atmos');
    this.shown[id] = fingerprint(a.pattern);
  }

  // ---------------------------------------------------------------- your requests
  ask(type, when) { // a section pad: go to the part of the piece that does that job
    const p = this.p; const b = this.b; const want = WANT[type] || ['say']; let i = p.parts.findIndex((s) => s.i > this.part && want.includes(s.act)); if (i < 0) i = p.parts.findIndex((s) => want.includes(s.act)); const at = when === 'now' ? b.bar : this.end();
    if (i < 0) { b.say('human', `You asked for ${type}: this piece has no part like that`); return; } this.jump = { to: this.first(i), at }; this.hold = 0; const sec = b.director.section; if (sec) sec.len = Math.max(1, at - sec.start);
    b.say('human', `You asked for ${type}: the piece goes to ${p.parts[i].title} ${when === 'now' ? 'now' : `at bar ${at}`}`);
  }
  end() { const b = this.b; const s = b.director.section; return Math.max(b.bar, s ? s.start + s.len : b.bar); }
  another(why) { const b = this.b; if (!this.n) return; const at = Math.ceil(b.bar / 4) * 4; this.jump = { next: true, at }; const s = b.director.section; if (s) s.len = Math.max(1, at - s.start); b.say('human', `${why}: a new piece starts at bar ${at}`); }
  extend(bars) { this.hold += bars; }
  enterForm() { this.reset(); }
  leave() { const b = this.b; b.director.queue = []; const s = b.director.section; if (s) s.len = Math.max(1, b.bar - s.start); this.release(); for (const id of AGENT_IDS) b.agents[id].style = null; if (b.prog.id === 'written') b.prog = { ...b.prog, id: `piece ${this.n}` }; b.homeProg = b.prog; b.applyRig(); }

  state() {
    if (this.b.form !== 'piece') return null; if (!this.n) return { n: 1, label: '…', part: '…', meter: '', i: 0, of: 0, parts: [], bpm: 0 }; const p = this.p; const s = p.parts[Math.max(0, this.part)];
    return { n: this.n, label: p.label, part: s.title, meter: s.meter, steps: s.M[0].g.join('+'), i: s.i, of: p.parts.length, bpm: p.bpm, over: p.score[this.last].over, parts: p.parts.map((x) => ({ title: x.title, meter: x.meter })), bar: this.last + 1, bars: p.bars };
  }
  serialize() { const { n, at, last, part, mood, hold, still, jump, mv, own, ratio, bpm, keyWas, shown } = this; return { n, at, last, part, mood, hold, still, jump, mv, own, ratio, bpm, keyWas, shown }; }
  restore(o) { this.reset(); if (o) Object.assign(this, JSON.parse(JSON.stringify(o))); }
  place() { return this.n ? { n: this.n, at: this.last, mood: this.mood, mv: this.mv, own: this.own, ratio: this.ratio } : null; }
  recall(o) { if (!o) return; Object.assign(this, { n: o.n, mood: o.mood, mv: o.mv, own: o.own, ratio: o.ratio, bpm: 0, keyWas: null, jump: null, hold: 0, still: null, at: o.at, part: -1 }); this.release(); }
}
const p0 = (p, i) => (p.parts[Math.max(0, i)] || p.parts[0]).key;
const step = (n, key, d) => { const M = MODES[key.mode]; let m = n; for (let i = 0; i < 4; i++) { m += d; if (M.includes((((m - key.root) % 12) + 12) % 12)) return m; } void degreeToMidi; return n; };
