// THE PIECE (FORM: PIECE) — not a song. No verse, no chorus: one idea of a few notes is born, grows, breaks and ends.
//   time       the music is written on one long line of sixteenths and cut into bars only at the end: 7/8, 5/4, 11/8, a measure that limps, one tempo, that can only climb slowly to the peak
//   plan       six ways to tell it. Every part has a reason: where the energy starts, where it goes, what happens to the idea
//   opening    a real introduction: something is built before your ears and it already contains the idea
//   ending     the idea comes back tired and lands, or everything is cut. Then silence, then another piece
// Pure functions of (seed, number of the piece, mood): the same seed is the same piece on every device. Nothing here knows how fast the computer is.
import { Rng, clamp, lerp } from './rng.js';
import { hash01 } from './colour.js';
import { chordPcs, chordName, degreeToMidi, MODES } from './theory.js';
import { voicing } from './writer.js';

const mod12 = (n) => ((n % 12) + 12) % 12; const r3 = (x) => +x.toFixed(3); const rngOf = (k) => new Rng(Math.floor(hash01(k) * 4294967295) + 1); const sum = (l) => l.reduce((a, b) => a + b, 0);
const near = (list, m) => list.reduce((b, x) => (Math.abs(x - m) < Math.abs(b - m) ? x : b), list[0]);
// a measure is made of steps of different length: that is what makes seven walk and not limp by accident
export const METERS = { '4/4': [[4, 4, 4, 4], [6, 6, 4], [6, 4, 6]], '7/8': [[4, 4, 6], [6, 4, 4], [4, 6, 4]], '5/4': [[6, 6, 4, 4], [4, 4, 6, 6], [8, 6, 6]], '3/4': [[4, 4, 4], [6, 6]], '9/8': [[4, 4, 4, 6], [6, 6, 6]], '11/8': [[6, 6, 4, 6], [4, 4, 6, 4, 4]], '5/8': [[4, 6], [6, 4]], '13/8': [[6, 6, 6, 4, 4], [4, 4, 4, 4, 4, 6]] };
const RANGE = { lead: [52, 76], riff: [45, 69], acid: [38, 62], stab: [52, 72] }, HOME = { lead: 63, riff: 56, acid: 48, stab: 60 };

// [name, measures, meter (H home, O other, X third), energy from, to, what happens to the idea, drums, who]
// who: K drums · B bass · M the voice of the idea · C second voice · A chords · P pad
const PLANS = {
  ignition: { label: 'IGNITION', parts: [['OPENING', 16, 'H', 0.05, 0.42, 'open', 'enter', 'PBMK'], ['IDEA', 12, 'H', 0.5, 0.6, 'say', 'groove', 'KBM'], ['SECOND THOUGHT', 8, 'O', 0.42, 0.55, 'other', 'half', 'KBCP'], ['STRAIN', 12, 'O', 0.55, 0.9, 'strain', 'press', 'KBMA'], ['VOID', 4, 'O', 0.12, 0.05, 'echo', 'none', 'PM'], ['BLAZE', 16, 'H', 0.95, 1, 'both', 'drive', 'KBMCA'], ['ASHES', 10, 'H', 0.4, 0.05, 'close', 'leave', 'PBMK']] },
  triptych: { label: 'TRIPTYCH', parts: [['OPENING', 12, 'O', 0.08, 0.35, 'open', 'none', 'PMB'], ['FIRST ROOM', 10, 'O', 0.4, 0.55, 'say', 'half', 'KBMP'], ['SECOND ROOM', 16, 'H', 0.7, 0.82, 'other', 'drive', 'KBCA'], ['THE DOOR', 6, 'X', 0.5, 0.2, 'strain', 'enter', 'KBMP'], ['THIRD ROOM', 16, 'H', 0.85, 1, 'both', 'groove', 'KBMCA'], ['ASHES', 8, 'O', 0.35, 0.05, 'close', 'none', 'PMB']], world: [2, 4] },
  machine: { label: 'MACHINE', parts: [['OPENING', 14, 'H', 0.1, 0.4, 'open', 'enter', 'MKB'], ['GEARS', 16, 'H', 0.45, 0.68, 'phase', 'groove', 'KBMC'], ['SLIP', 8, 'O', 0.6, 0.5, 'strain', 'half', 'KBMP'], ['LOCK', 14, 'H', 0.8, 0.98, 'phase', 'drive', 'KBMCA'], ['STRIPPED', 8, 'H', 0.5, 0.3, 'echo', 'enter', 'KM'], ['LAST TURN', 10, 'O', 0.9, 1, 'both', 'drive', 'KBMCA'], ['STOP', 4, 'O', 0.3, 0.1, 'close', 'none', 'MB']] },
  collapse: { label: 'COLLAPSE', parts: [['COLD OPEN', 8, 'O', 0.95, 0.9, 'say', 'drive', 'KBMA'], ['FALL', 8, 'O', 0.8, 0.25, 'strain', 'leave', 'KBMP'], ['RUINS', 12, 'X', 0.08, 0.3, 'open', 'none', 'PMB'], ['WALKING AGAIN', 14, 'H', 0.38, 0.72, 'other', 'enter', 'KBCP'], ['RETURN', 16, 'H', 0.85, 1, 'both', 'groove', 'KBMCA'], ['LAST WORD', 6, 'O', 0.45, 0.1, 'close', 'leave', 'PBM']], world: [2] },
  spiral: { label: 'SPIRAL', parts: [['OPENING', 10, 'O', 0.06, 0.3, 'open', 'none', 'PMB'], ['FIRST TURN', 10, 'O', 0.4, 0.52, 'say', 'half', 'KBM'], ['SECOND TURN', 10, 'H', 0.55, 0.68, 'say', 'groove', 'KBMA'], ['THIRD TURN', 12, 'X', 0.68, 0.85, 'both', 'press', 'KBMC'], ['CENTRE', 14, '5/8', 0.88, 1, 'strain', 'drive', 'KBMCA'], ['ASHES', 6, 'O', 0.25, 0.04, 'close', 'none', 'PM']] },
  dialogue: { label: 'DIALOGUE', parts: [['OPENING', 12, 'H', 0.08, 0.36, 'open', 'enter', 'PMBK'], ['ONE SPEAKS', 8, 'H', 0.55, 0.62, 'say', 'groove', 'KBM'], ['THE OTHER', 6, 'O', 0.32, 0.42, 'other', 'none', 'PCB'], ['ONE INSISTS', 8, 'H', 0.66, 0.76, 'say', 'press', 'KBMA'], ['THE OTHER REPLIES', 8, 'O', 0.5, 0.7, 'other', 'half', 'KBCP'], ['ARGUMENT', 12, 'X', 0.75, 0.95, 'strain', 'press', 'KBMC'], ['TOGETHER', 14, 'H', 0.95, 1, 'both', 'drive', 'KBMCA'], ['AFTER', 8, 'O', 0.3, 0.05, 'close', 'leave', 'PCMB']] },
};
export const PLAN_NAMES = Object.keys(PLANS);
const TYPE = { open: 'INTRO', say: 'GROOVE', other: 'DEVELOPMENT', strain: 'BUILD', echo: 'BREAKDOWN', both: 'DROP', phase: 'GROOVE', close: 'VALLEY' }; // the names the rest of the machine knows
const HARM = { // how the ground moves. Degrees, 0 = home
  still: [[0], [0, 0, 0, 5], [0, 0, 3, 0]], walk: [[0, 5, 3, 4], [0, 3, 5, 4], [0, 6, 5, 3], [0, 2, 5, 3]], away: [[3, 5, 0, 6], [5, 3, 6, 0], [2, 5, 3, 0]], pull: [[4, 4, 5, 3], [3, 4, 5, 4], [5, 4, 3, 4]], full: [[0, 5, 2, 6], [5, 6, 0, 3], [0, 3, 5, 6], [5, 3, 0, 4]] };
const GROUND = { open: 'still', say: 'walk', other: 'away', strain: 'pull', echo: 'still', both: 'full', phase: 'still', close: 'walk' };
const safeDeg = (mode, d) => { const M = MODES[mode]; return (M[(d + 4) % 7] - M[d % 7] + 12) % 12 === 6 ? (d + 5) % 7 : d; };

// ---------------------------------------------------------------- the germ: four or five notes you can recognise anywhere: a leap, a step, one long note
function germ(r) {
  const R = r.pick([[3, 1, 6], [2, 2, 3, 5], [3, 3, 2, 6], [1, 1, 4, 6], [4, 1, 1, 6], [6, 2, 2, 4], [2, 1, 3, 2, 6], [3, 2, 1, 8], [1, 2, 1, 2, 6], [5, 1, 2, 4]]); const leap = r.pick([3, 4, -3, 5, -4]); const at = r.int(0, R.length - 2); let k = r.pick([0, 0, 2, 4]); const K = [k];
  for (let i = 1; i < R.length; i++) { k += i - 1 === at ? leap : (i - 1 > at ? -Math.sign(leap) : r.pick([-1, 1])) * r.pick([1, 1, 2]); K.push(k); }
  const mid = Math.round((Math.max(...K) + Math.min(...K)) / 2) - 1; let s = 0; return R.map((l, i) => { const o = { s, l, k: K[i] - mid }; s += l; return o; });
}
const long = (g) => { const e = g[g.length - 1]; return e.s + e.l; };
const T = { // what can happen to an idea
  say: (g) => g, up: (g) => g.map((n) => ({ ...n, k: n.k + 2 })), down: (g) => g.map((n) => ({ ...n, k: n.k - 1 })), high: (g) => g.map((n) => ({ ...n, k: n.k + 4 })),
  turn: (g) => g.map((n) => ({ ...n, k: 2 * g[0].k - n.k })), tail: (g) => g.map((n, i) => (i === g.length - 1 ? { ...n, k: n.k - 2, l: n.l + 2 } : n)), head: (g) => g.slice(0, 2), three: (g) => g.slice(0, 3), end: (g) => { const x = g.slice(-2); return x.map((n) => ({ ...n, s: n.s - x[0].s })); },
  slow: (g) => g.map((n) => ({ ...n, s: n.s * 2, l: n.l * 2 })), slower: (g) => g.map((n) => ({ ...n, s: n.s * 3, l: n.l * 3 })), back: (g) => { const L = long(g); return g.slice().reverse().map((n) => ({ ...n, s: L - n.s - n.l })); }, wide: (g) => g.map((n, i) => (i % 2 ? { ...n, k: n.k + 3 } : n)),
};

// ---------------------------------------------------------------- the whole piece
export function writePiece(seed, n = 1, mood = 'mixed') {
  const id = `${seed}:piece:${n}`; const r = rngOf(id); const names = PLAN_NAMES; const name = names[(Math.floor(hash01(`${seed}:plan`) * names.length) + (n - 1) * 5) % names.length]; const plan = PLANS[name]; const dark = mood === 'dark' || (mood !== 'classic' && r.chance(0.6));
  const home = r.weighted({ '4/4': 1.1, '7/8': 1.3, '5/4': 1, '9/8': 0.6, '11/8': 0.5, '3/4': 0.5 }); const other = r.pick(['7/8', '5/4', '3/4', '9/8', '4/4', '11/8'].filter((x) => x !== home)); const third = r.pick(['4/4', '5/8', '7/8', '3/4', '13/8'].filter((x) => x !== home && x !== other)); const drawn = Math.round(r.weighted({ slow: 0.8, mid: 1.2, fast: 1.2 }) === 'slow' ? r.range(78, 98) : r.chance(0.5) ? r.range(100, 122) : r.range(122, 146));
  const bpm = n > 1 ? writePiece(seed, 1, mood).bpm : drawn; // one seed, one tempo: the next piece keeps it
  const mode = dark ? r.pick(['phrygian', 'aeolian', 'harmonic', 'phrygian']) : r.pick(['dorian', 'aeolian', 'mixolydian', 'aeolian']); const key0 = { root: r.int(0, 11), mode }; const G = germ(r); let G2 = germ(rngOf(`${id}:second`)); if (G2.length === G.length && G2[0].l === G[0].l) G2 = T.back(G2); if (G.length > 3) G2 = T.slow(G2.slice(0, 4)); /* the other thought is another way of breathing */
  const voices = r.pick([['riff', 'lead'], ['lead', 'riff'], ['riff', 'acid'], ['acid', 'lead'], ['stab', 'lead'], ['riff', 'lead']]); const slap = r.chance(dark ? 0.3 : 0.65); const intro = r.pick(['fog', 'signal', 'bones', 'choir', 'wrong']); const kit = rngOf(`${id}:kit`).int(0, 9999); const leaveKey = r.pick([0, 3, -2, 5, 1]); const hard = r.chance(0.35); // hard = it ends with a cut
  const out = { kick: [], snare: [], hat: [], bass: [], acid: [], riff: [], stab: [], atmos: [], lead: [], fx: [] }; const parts = []; let t = 0;
  plan.parts.forEach(([title, count, met, e0, e1, act, beat, who], i) => {
    const q = rngOf(`${id}:part:${i}`); const meter = met === 'H' ? home : met === 'O' ? other : met === 'X' ? third : met; const groups = q.pick(METERS[meter]); const n0 = Math.max(4, Math.round((count + q.pick([-2, -1, 0, 0, 1, 2])) * clamp(16 / sum(groups), 0.75, 1.5) * (act === 'both' || act === 'phase' ? 1.35 : act === 'say' || act === 'strain' ? 1.2 : 1))); const start = t; const M = []; const limp = act === 'open' || act === 'close' ? 0 : q.pick([0, 4, 5, 7]);
    for (let m = 0; m < n0; m++) { let g = groups; if (limp && m % limp === limp - 1 && m < n0 - 1) g = q.chance(0.6) && g.length > 2 ? g.slice(0, -1) : [...g, 2]; /* one measure is shorter, or stumbles on two more steps */ M.push({ t, g, len: sum(g), i: m }); t += sum(g); }
    const key = act === 'other' || (plan.world || []).includes(i) ? { root: mod12(key0.root + leaveKey), mode } : key0; const ground = q.pick(HARM[GROUND[act]]).map((d) => safeDeg(mode, d)); const every = act === 'open' ? 4 : act === 'both' || act === 'strain' ? 1 : 2; const chords = M.map((m) => ({ deg: ground[Math.floor(m.i / every) % ground.length] })); if (act === 'close' || act === 'echo') chords[chords.length - 1] = { deg: 0 };
    const sec = { i, title, act, meter, start, end: t, M, n: n0, key, chords, e0, e1, beat, who, type: TYPE[act], world: (plan.world || []).includes(i) }; parts.push(sec);
    const c = { id: `${id}:${i}`, q, sec, G, G2, voices, slap, intro, kit, out, last: i === plan.parts.length - 1, hard }; writePart(c);
  });
  // the tempo stands still, or (one piece in three) climbs slowly to the peak and stays there. It never falls
  const top = (parts.find((s) => s.act === 'both') || parts[parts.length - 1]).start; const climb = top > 0 && hash01(`${id}:climb`) < 0.34 ? 0.06 : 0; const tempo = (x) => 1 + climb * clamp(x / Math.max(1, top)); for (const s of parts) s.tempo = tempo(s.start);
  const body = t; const total = Math.ceil(body / 16) * 16 + (hard ? 16 : 32); // then, silence
  return finish({ id, n, name, label: plan.label, bpm, tempo, climb: !!climb, key: key0, home, other, third, dark, intro, voices, slap, hard, germ: G, parts, out, body, bars: total / 16 });
}

const energy = (sec, t) => lerp(sec.e0, sec.e1, clamp((t - sec.start) / Math.max(1, sec.end - sec.start)));
const chordOf = (sec, t) => { let k = 0; while (k < sec.M.length - 1 && sec.M[k + 1].t <= t) k++; return sec.chords[k]; };
const scaleIn = (key, [lo, hi]) => { const M = MODES[key.mode]; const o = []; for (let m = lo; m <= hi; m++) if (M.includes(mod12(m - key.root))) o.push(m); return o; };

function writePart(c) {
  const { sec, out, q } = c; const has = (x) => sec.who.includes(x) || (sec.act === 'both' && x === 'P'); const L = sec.end - sec.start;
  // when each one comes in, in an opening: one at a time, and each has something to say
  const order = [...(sec.act === 'open' ? { bones: 'KPBM', signal: 'MPBK', wrong: 'MPBK', fog: 'PMBK', choir: 'PMBK' }[sec.i ? 'fog' : c.intro] : sec.who)].filter(has);
  // nobody plays all the time: every four measures somebody leaves so that somebody else can be heard
  const turns = sec.act === 'both' ? q.pick([['KBMC', 'KBMA', 'KBMCP', 'BMC', 'KBMCA'], ['KBMA', 'KBMC', 'KMC', 'KBMA', 'KBMC'], ['KBM', 'KBMC', 'KBMA', 'KBC', 'KBMCA']]) : sec.act === 'say' ? q.pick([['KBM', 'KBMA', 'KM', 'KBMP'], ['KBM', 'BMP', 'KBMA', 'KBM'], ['KBMP', 'KBM', 'KBMA', 'KB']]) : sec.act === 'phase' ? [['KBM', 'KBMC', 'KMC', 'KBMA'], ['BM', 'KBM', 'KBMC', 'KBMCA']][q.int(0, 1)] : sec.act === 'other' ? ['KBCP', 'KBC', 'KBCA', 'BCP'] : sec.act === 'strain' ? ['KBMP', 'KBM', 'KBMC', 'KBMCA'] : null;
  const turn = (x, t) => { if (!turns) return true; let k = 0; while (k < sec.M.length - 1 && sec.M[k + 1].t <= t) k++; const b = Math.floor(k / 4); const last = k >= sec.n - 4; return (last && sec.act !== 'other' ? turns[turns.length - 1] : turns[b % turns.length]).includes(x) || (x === 'P' && sec.act === 'say' && sec.e0 < 0.45); }; const from = (x) => (sec.act !== 'open' || c.sec.i !== 0 && x !== 'K' ? sec.start : sec.start + L * (order.indexOf(x) / order.length) * 0.8);
  const until = (x) => (sec.act !== 'close' ? sec.end : x === 'K' ? sec.start + L * 0.35 : x === 'B' ? sec.start + L * 0.75 : sec.end); const live = (x, t) => t >= from(x) && t < until(x) && turn(x, t);
  const [v1, v2] = c.voices;
  if (has('M')) for (const n of tune(c, sec.act === 'other' ? c.G2 : c.G, v1, sec.act)) if (sec.act === 'open' ? turn('M', n.t) : live('M', n.t)) put(c, v1, n);
  if (has('C')) { const act = sec.act === 'other' ? 'say' : sec.act === 'both' ? 'over' : sec.act === 'phase' ? 'phase2' : sec.act === 'close' ? 'close' : 'over'; for (const n of tune(c, sec.act === 'phase' ? c.G : c.G2, v2, act)) if (live('C', n.t)) put(c, v2, n); }
  if (has('P')) pad(c, live);
  if (has('A')) stabs(c, live);
  if (has('K')) drums(c, live);
  if (has('B')) bass(c, live);
  if (sec.act === 'strain' && !c.last) out.fx.push({ t: Math.max(sec.start, sec.end - 24), n: 70, l: 24, v: 0.45 });
  if (sec.act === 'both') out.fx.push({ t: sec.start, n: 72, l: 8, v: 0.75 });
}
const put = (c, id, n) => { if (n.t >= 0 && n.l > 0) c.out[id].push(n); };

// ---------------------------------------------------------------- the idea, told
function tune(c, g, id, act) {
  const { sec } = c; const q = rngOf(`${c.id}:tune:${id}`); const S = scaleIn(sec.key, RANGE[id]); const centre = near(S.filter((m) => mod12(m - sec.key.root) === 0), HOME[id]); const base = S.indexOf(centre); const out = []; const at = (k) => S[clamp(base + k, 0, S.length - 1)]; const M = sec.M; const L = sec.end - sec.start;
  const tones = (t) => { const p = chordPcs(sec.key, chordOf(sec, t)); return S.filter((m) => p.includes(mod12(m))); };
  const say = (t0, x, o = {}) => { for (const n of x) { const t = t0 + n.s; if (t >= (o.stop ?? sec.end)) break; let m = at(n.k + (o.k || 0)); if (n === x[0] || n.l >= 5) m = near(tones(t), m); const e = energy(sec, t); out.push({ t, n: m, l: r3(n.l * (o.hold ?? (n.l > 3 ? 0.92 : id === 'lead' ? 0.95 : 0.7))), v: r3(clamp((0.5 + 0.42 * e) * (n === x[0] ? 1.06 : 0.96) * (o.v || 1), 0.2, 1)) }); } };
  if (act === 'open') return opening(c, q, g, id, { say, at, tones, out, S });
  if (act === 'close') { // the idea comes back slower each time, with fewer notes, and lands at home
    let t = sec.start, i = 0; const tell = [T.say(g), T.tail(g), T.slow(T.three(g)), T.slower(T.head(g))]; while (i < 4 && t < sec.end - 18) { say(t, tell[i], { v: 0.9 - i * 0.1, k: -i, stop: sec.end - 14 }); t += Math.max(long(tell[i]) + 4 + i * 3, M[0].len); i++; } const root = near(S.filter((m) => mod12(m - sec.key.root) === 0), out.length ? out[out.length - 1].n : centre); out.push({ t: sec.end - 12, n: root, l: c.hard ? 2 : 14, v: c.hard ? 0.95 : 0.5 }); return clean(out); }
  if (act === 'echo') { let t = sec.start + 2, k = 0; while (t < sec.end - 6) { say(t, k % 2 ? T.end(g) : T.head(g), { v: 0.9 - 0.08 * k, k: k % 3 === 2 ? -2 : 0, hold: 1 }); t += 14 + k * 3; k++; } return clean(out); }
  if (act === 'phase' || act === 'phase2') { // a wheel whose length is not the length of the measure: it falls each time somewhere else. The second wheel is shorter
    const P = act === 'phase' ? long(g) + (long(g) % 2 ? 0 : 1) : Math.max(5, long(g) - 3); const w = act === 'phase' ? g.map((n) => ({ ...n, l: Math.min(n.l, 3) })) : T.three(T.turn(g)); let k = 0; for (let t = act === 'phase' ? sec.start : M[Math.floor(M.length / 3)].t; t < sec.end - 2; t += P, k++) say(t, k % 8 === 7 ? T.tail(w) : k % 4 === 3 ? T.up(w) : w, { stop: Math.min(sec.end, t + P), v: act === 'phase' ? 1 : 0.75, k: act === 'phase2' ? 3 : [0, 0, 0, 2][Math.floor(k / 8) % 4] }); return clean(out); }
  if (act === 'strain') { // it comes back sooner and sooner, higher, with fewer notes; at the end only two notes are left
    let t = sec.start, k = 0; while (t < sec.end - 6) { const p = (t - sec.start) / L; const x = p < 0.35 ? (k % 2 ? T.turn(g) : g) : p < 0.7 ? T.three(g) : T.head(g); say(t, x, { k: Math.floor(p * 6) - 1, stop: sec.end - 6 }); t += Math.max(long(x), Math.round(lerp(M[0].len, long(T.head(g)), p))); k++; } return clean(out); }
  if (act === 'over') { // the second thought above the first: long notes, one sentence every four measures
    for (let m = 0; m < M.length; m += 2) { const x = [T.say, T.tail, T.up, T.turn][(m / 2) % 4](g); say(M[m].t + (M[m].g[0] || 0), x, { v: 0.82, k: m >= M.length / 2 ? 2 : 0, stop: M[Math.min(M.length - 1, m + 2)].t + (m + 2 >= M.length ? 99 : 0), hold: 1 }); } return clean(out); }
  // say / other / both: sentences. The idea · the idea, changed · two pieces of it, closer · where it was going. The next sentence starts from there
  const later = act === 'both' ? ['up', 'high', 'wide', 'say'] : ['say', 'up', 'turn', 'say']; let m = 0, sn = 0; const size = q.pick([4, 4, 5, 3]);
  while (m < M.length) { const len = M.length - m <= size + 1 ? M.length - m : size; const lift = [0, 2, act === 'both' ? 4 : 1, 0][sn % 4]; const shape = later[sn % 4];
    for (let i = 0; i < len; i++) { const a = M[m + i]; const stop = m + i + 1 < M.length ? M[m + i + 1].t : sec.end; const rest = act === 'say' && sec.e0 < 0.6 && i === 1 && len > 3 && sn % 2 === 0;
      if (i === len - 1) { const x = T.tail(T.end(g)); say(a.t, x.map((n, j) => (j === x.length - 1 ? { ...n, l: Math.max(n.l, a.len - n.s - 3) } : n)), { k: lift - (sn % 2 ? 0 : -1), stop }); }
      else if (rest) say(a.t + a.g[0], T.end(g), { k: lift, stop }); else if (i === len - 2 && len > 3) { const h = T.head(g); say(a.t, h, { k: lift + 1, stop }); say(a.t + Math.max(long(h), a.g[0] + (a.g[1] || 0)), h, { k: lift + 2, stop }); }
      else say(a.t, i === 0 ? T[shape](g) : T[q.pick(['tail', 'wide', 'down'])](g), { k: lift, stop: stop + (long(g) > a.len ? 4 : 0) }); }
    m += len; sn++; }
  return clean(out);
}
const clean = (list) => { const l = list.slice().sort((a, b) => a.t - b.t || b.v - a.v).filter((n, i, a) => !i || n.t !== a[i - 1].t); return l.map((n, i) => ({ ...n, l: r3(Math.min(n.l, l[i + 1] ? Math.max(0.4, l[i + 1].t - n.t) : n.l)) })); };

// ---------------------------------------------------------------- five openings
function opening(c, q, g, id, { say, at, tones, out }) {
  const { sec } = c; const M = sec.M; const L = sec.end - sec.start; const how = sec.i === 0 ? c.intro : 'fog';
  if (how === 'fog') { // the idea seen from far away: one note, two notes, then all of it, three times slower, twice, and finally at its own pace
    const tell = [[T.slower(g.slice(0, 1)), 0], [T.slower(T.head(g)), 0], [T.slow(T.three(g)), -1], [T.slow(g), 0], [T.say(g), 0], [T.tail(g), 0], [T.say(g), 2]]; let t = sec.start + 4; for (let i = 0; i < tell.length && t < sec.end - 8; i++) { const [x, k] = tell[i]; say(t, x, { k, hold: 1, v: 0.8 + i * 0.04 }); t += Math.max(long(x) + Math.round(lerp(14, 2, i / 6)), Math.round(L / 9)); } }
  if (how === 'signal') { // one note, like a light far off. Its accents are already the measure; then it starts to move, and it was the idea
    for (const m of M) { const p = (m.t - sec.start) / L; if (p < 0.5) { let s = 0; m.g.forEach((x, j) => { out.push({ t: m.t + s, n: at(g[0].k), l: 1.2, v: r3(j === 0 ? 0.72 : 0.5 + p * 0.2) }); if (p > 0.22 && x >= 6) out.push({ t: m.t + s + x - 2, n: at(g[0].k), l: 0.8, v: 0.42 }); if (p > 0.36 && j === m.g.length - 1) out.push({ t: m.t + s + 2, n: at(g[1].k), l: 1.4, v: 0.5 }); s += x; }); } else say(m.t, p < 0.68 ? T.head(g) : p < 0.85 ? T.three(g) : g, { stop: m.t + m.len }); } }
  if (how === 'bones') M.forEach((m, i) => { const p = i / M.length; if (p < 0.45) return; say(m.t + (i % 2 ? m.g[0] : 0), p < 0.65 ? T.end(g) : i % 2 ? T.three(g) : g, { stop: m.t + m.len, v: 0.9 }); }); // first the rhythm, naked. The idea arrives on it, from its end
  if (how === 'choir') { const top = g.map((n) => n.k); M.forEach((m, i) => { const p = i / M.length; if (i % 2 === 0) { const n = near(tones(m.t), at(top[Math.floor(i / 2) % top.length])); out.push({ t: m.t + (p > 0.5 ? m.g[0] : 0), n, l: m.len * 1.6, v: r3(0.42 + p * 0.25) }); } if (p >= 0.72) say(m.t + 2, i % 2 ? T.three(g) : g, { stop: m.t + m.len }); }); } // the idea as a slow chant, one note every two measures
  if (how === 'wrong') { let t = sec.start + 2; [[g, 0, 1], [g.slice(0, -1), 0, 1], [T.back(g), -2, 0.9], [g.slice(0, 2), 0, 1], [T.slow(g), -3, 0.9], [g, 0, 1], [g, 2, 1.05]].forEach(([x, k, v], i) => { if (t > sec.end - 6) return; say(t, x, { k, v }); t += long(x) + [9, 13, 18, 7, 6, 3, 2][i] + (i < 4 ? q.int(0, 3) : 0); }); } // it starts, stops, tries again, backwards, lower. Then it finds the way
  return clean(out);
}

// ---------------------------------------------------------------- the chords and the pad
function pad(c, live) {
  const { sec, out } = c; let prev = null, i = 0; while (i < sec.M.length) { let j = i + 1; while (j < sec.M.length && j - i < 4 && sec.chords[j].deg === sec.chords[i].deg) j++; const t = sec.M[i].t, end = j < sec.M.length ? sec.M[j].t : sec.end; const V = (prev = voicing(sec.key, sec.chords[i], prev, 48, 68)); const e = energy(sec, t), p = (t - sec.start) / (sec.end - sec.start);
    const size = sec.act === 'open' ? (p < 0.25 ? 1 : p < 0.55 ? 2 : 3) : sec.act === 'close' ? (p > 0.6 ? 1 : 2) : 3; if (live('P', t)) V.slice(0, size).forEach((n, k) => out.atmos.push({ t: t + (sec.act === 'open' ? k * 2 : 0), n, l: end - t - (sec.act === 'open' ? k * 2 : 0), v: r3(0.36 + 0.18 * e) })); i = j; }
}
function stabs(c, live) {
  const { sec, out } = c; const q = rngOf(`${c.id}:stabs`); let prev = null; const who = c.voices.includes('stab') ? 'riff' : 'stab'; const on = q.pick([[1], [0, 2], [1, 3], [2], [0, 1]]); const off = q.pick([0, 0, 2, -1]); const press = sec.act === 'strain';
  for (const m of sec.M) { const V = (prev = voicing(sec.key, sec.chords[m.i], prev, 55, 72)); let s = 0; m.g.forEach((x, j) => { const t = m.t + s + off; const say = press ? j === 0 || (m.i / sec.n > 0.5 && j % 2 === 0) : on.includes(j % 4) && m.i % 4 !== 2; if (say && t >= sec.start && live('A', t)) for (const n of V) out[who].push({ t, n, l: j === m.g.length - 1 && m.i % 4 === 3 ? 3 : 1.1, v: r3((0.48 + 0.3 * energy(sec, t)) * (j ? 0.92 : 1)) }); s += x; }); }
}

// ---------------------------------------------------------------- the drums: they follow the steps of the measure, not a grid of four
function drums(c, live) {
  const { sec, out } = c; const q = rngOf(`${c.id}:drums:${c.kit}`); const n = sec.n; const quiet = sec.beat; const ghost = q.pick([1, 2, 3]); const ring = q.chance(0.5); const kickAlso = q.pick([[-2], [3], [-3], [2, -1]]); const push = (id, t, k, v) => { if (t >= sec.start && t < sec.end && live('K', t)) out[id].push({ t, n: k, l: 1, v: r3(clamp(v, 0.15, 1)) }); };
  for (const m of sec.M) { const p = m.i / n; const e = energy(sec, m.t); const lastM = m.i === n - 1; const starts = []; m.g.reduce((s, x) => { starts.push(s); return s + x; }, 0); const back = m.g.length < 3 ? [1] : m.g.length === 3 ? [m.i % 2 && quiet === 'press' ? 1 : 2] : [1, 3]; const level = 0.68 + 0.3 * e; const enter = quiet === 'enter' ? (p < 0.3 ? 1 : p < 0.6 ? 2 : 3) : 3;
    if (lastM && sec.i < 99 && sec.act !== 'close' && sec.act !== 'open') { // the end of a part: everybody on the steps, then a hole or a run of toms made with the kick
      starts.forEach((s, j) => { push('kick', m.t + s, 36, level); if (j === m.g.length - 1) { push('snare', m.t + s, 38, 0.85); if (e > 0.6) push('snare', m.t + s + m.g[j] - 1, 38, 0.6); } }); push('hat', m.t + starts[starts.length - 1] + 2, 46, 0.6); continue; }
    if (quiet === 'half') { push('kick', m.t, 36, level); if (m.i % 2) push('kick', m.t + starts[1] - 1, 36, level * 0.75); push('snare', m.t + starts[Math.ceil((m.g.length - 1) / 2)], 38, 0.8); }
    else if (quiet === 'drive') { for (let s = 0; s < m.len; s += 4) push('kick', m.t + s, 36, level); if (m.len % 4) push('kick', m.t + m.len - 2, 36, level * 0.7); for (const j of back) if (starts[j] !== undefined) push('snare', m.t + starts[j], 38, 0.88); }
    else if (quiet === 'press') { starts.forEach((s, j) => { push('kick', m.t + s, 36, level); if (p > 0.5 && m.g[j] >= 6) push('kick', m.t + s + 3, 36, level * 0.8); }); push('snare', m.t + starts[back[0]], 38, 0.8); if (p > 0.75) push('snare', m.t + m.len - 2, 38, 0.6); }
    else { push('kick', m.t, 36, level); if (enter > 1) starts.forEach((s, j) => { if (j && !back.includes(j)) push('kick', m.t + s, 36, level * 0.85); }); if (enter > 1) for (const k of kickAlso) if (m.i % 2 || k > 0) push('kick', m.t + (k < 0 ? m.len + k : starts[1] + k), 36, level * 0.72); if (enter > 2 || (quiet !== 'enter' && quiet !== 'leave')) for (const j of back) if (starts[j] !== undefined) push('snare', m.t + starts[j], 38, 0.84); if (m.i % 4 === 3 && enter > 2 && e > 0.45) push('snare', m.t + m.len - ghost, 38, 0.38); }
    if (enter < 2 || quiet === 'leave' && p > 0.4) continue; const step = quiet === 'half' ? 4 : e > 0.78 && quiet === 'drive' ? 2 : 2; starts.forEach((s, j) => { for (let k = 0; k < m.g[j]; k += step) { if (e < 0.5 && k === 0) continue; const open = ring && j === m.g.length - 1 && k === m.g[j] - 2 && m.i % 2 === 1; push('hat', m.t + s + k, open ? 46 : e > 0.9 && k === 0 ? 51 : 42, (k === 0 ? 0.62 : k % 4 === 2 ? 0.56 : 0.4) * (0.75 + 0.3 * e)); } if (e > 0.7 && j === ghost % m.g.length) push('hat', m.t + s + m.g[j] - 1, 42, 0.3); });
  }
  if (sec.act === 'both' || sec.world) push('hat', sec.start, 49, 0.78);
}

// ---------------------------------------------------------------- the bass: it knows the steps of the measure and the rhythm of the idea
function bass(c, live) {
  const { sec, out } = c; const q = rngOf(`${c.id}:bass`); const list = []; const S = scaleIn(sec.key, [28, 50]); const root = (i) => { let m = degreeToMidi(sec.key, chordOf2(sec, i).deg, 1); while (m > 43) m -= 12; while (m < 30) m += 12; return m; }; const walk = (a, b) => { const i = S.indexOf(near(S, b)); return S[clamp(i + (a < b ? -1 : 1), 0, S.length - 1)]; };
  const how = sec.act === 'open' || sec.act === 'echo' ? 'hold' : sec.act === 'close' ? 'hold' : sec.act === 'other' ? q.pick(['hold', 'steps']) : sec.act === 'both' ? q.pick(['idea', 'jump', 'run']) : sec.act === 'phase' ? 'run' : sec.act === 'strain' ? 'steps' : q.pick(['jump', 'idea', 'steps']); const g = c.G; const add = (t, n, l, v, x) => { if (t < sec.end && live('B', t)) list.push({ t, n, l, v: r3(clamp(v, 0.2, 1)), ...(x ? { x: 1 } : {}) }); }; const slap = c.slap && !['hold'].includes(how);
  for (const m of sec.M) { const R = root(m.i), N = root(Math.min(sec.n - 1, m.i + 1)); const e = energy(sec, m.t), v = 0.62 + 0.3 * e; const starts = []; m.g.reduce((s, x) => { starts.push(s); return s + x; }, 0); const lastG = starts.length - 1; const p = m.i / sec.n;
    if (how === 'hold') { const fresh = m.i === 0 || sec.chords[m.i].deg !== sec.chords[m.i - 1].deg || m.i % 4 === 0 || !list.length; if (fresh) { let k = m.i + 1; while (k < sec.n && k % 4 && sec.chords[k].deg === sec.chords[m.i].deg) k++; const end = k < sec.n ? sec.M[k].t : sec.end; add(m.t, R, end - m.t - 1, v); if (sec.act === 'open' && p > 0.6 || sec.act === 'other') add(end - 2, walk(R, k < sec.n ? root(k) : R), 1.6, v * 0.8); } continue; }
    if (how === 'steps') starts.forEach((s, j) => { add(m.t + s, j === lastG && N !== R ? walk(R, N) : R + (j % 3 === 2 && p > 0.4 ? 12 : 0), Math.min(m.g[j] - 0.6, sec.act === 'strain' ? 2.5 : 4), v * (j ? 0.92 : 1), slap && j % 2); if (sec.act === 'strain' && p > 0.6) add(m.t + s + 3, R, 0.8, v * 0.75, slap); });
    if (how === 'jump') starts.forEach((s, j) => { add(m.t + s, R, 1.6, v * (j ? 0.9 : 1), slap); if (m.g[j] >= 4) add(m.t + s + 3, R + 12, 0.8, v * 0.86, slap); if (m.g[j] >= 6) add(m.t + s + 5, near(S, R + 7), 0.8, v * 0.75, slap); if (j === lastG && m.i % 2) add(m.t + s + m.g[j] - 1, walk(R, N), 0.9, v * 0.8, slap); });
    if (how === 'run') { let k = 0; for (let s = 0; s < m.len; s += 2, k++) { if (k % 5 === 3 && e < 0.9) continue; add(m.t + s, s >= m.len - 2 ? walk(R, N) : k % 3 === 2 ? R + 12 : R, 1.3, v * (starts.includes(s) ? 1 : 0.8), slap && k % 3 === 2); } }
    if (how === 'idea') { for (const n of g) if (n.s < m.len) add(m.t + n.s, near(S, R + (n === g[0] ? 0 : (MODES[sec.key.mode][((n.k - g[0].k) % 7 + 7) % 7]))), Math.min(n.l * 0.8, m.len - n.s), v * (n === g[0] ? 1 : 0.88), slap && n.l < 3); if (long(g) < m.len - 3) add(m.t + m.len - 2, walk(R, N), 1.5, v * 0.8, slap); }
  }
  for (const n of clean(list)) out.bass.push(n);
}
const chordOf2 = (sec, i) => sec.chords[clamp(i, 0, sec.chords.length - 1)];

// ---------------------------------------------------------------- cut into bars of sixteen steps, only for the transport
function finish(p) {
  const bars = Array.from({ length: p.bars }, (_, b) => { const mid = b * 16 + 8; const sec = p.parts.find((s) => mid < s.end) || p.parts[p.parts.length - 1]; const m = sec.M.filter((x) => x.t <= mid).pop() || sec.M[0]; return { bpm: clamp(Math.round(p.bpm * p.tempo(b * 16) * 10) / 10, 60, 156), part: sec.i, key: sec.key, chord: sec.chords[m.i], over: b * 16 >= p.body, notes: {} }; });
  for (const [id, list] of Object.entries(p.out)) for (const n of list) { const b = Math.floor(n.t / 16); if (!bars[b]) continue; const cut = id === 'atmos' || id === 'fx' || !p.hard ? n.l : Math.min(n.l, Math.max(0.5, p.body - n.t)); (bars[b].notes[id] ??= []).push({ s: r3(n.t - b * 16), n: n.n, l: cut, v: n.v, ...(n.x ? { x: n.x } : {}) }); }
  for (const b of bars) { for (const l of Object.values(b.notes)) l.sort((x, y) => x.s - y.s || x.n - y.n); } const { out, tempo, ...rest } = p; void out; void tempo; return { ...rest, score: bars };
}
export const chordText = (key, chord) => chordName(key, chord);
