// Pattern / motif representation, generators, transformations and similarity.
//
// Pattern = { len, lanes: { laneName: Array(len) of Cell|null } }
// Drum cell    = { v: velocity 0..1, p: probability 0..1, r: ratchet 1..4 }
// Melodic cell = { d: degree, o: octave offset, l: length(steps), v, p, a: accent, s: slide, c: chromatic semis }
import { clamp } from './rng.js';

export const STEPS = 16;

export function emptyLane(len) { return new Array(len).fill(null); }
export function clonePattern(p) {
  if (!p) return p;
  const lanes = {};
  for (const k of Object.keys(p.lanes)) lanes[k] = p.lanes[k].map((c) => (c ? { ...c } : null));
  return { ...p, lanes };
}

export function euclid(k, n, rot = 0) {
  const out = new Array(n).fill(0);
  for (let i = 0; i < n; i++) out[(i + rot) % n] = (i * k) % n < k ? 1 : 0;
  return out;
}

export const stepsFrom = (arr, len = STEPS) => { const l = emptyLane(len); for (const s of arr) l[s % len] = true; return l; };
export const onsets = (lane) => lane.reduce((acc, c, i) => (c ? (acc.push(i), acc) : acc), []);
export const countNotes = (p) => Object.values(p.lanes).reduce((s, l) => s + l.filter(Boolean).length, 0);

// ---------- DRUMS ----------
export function genKick(rng, style, energy) {
  const len = STEPS; const k = emptyLane(len);
  const put = (s, v = 1) => { k[s] = { v, p: 1, r: 1 }; };
  if (style === 'four') { [0, 4, 8, 12].forEach((s) => put(s)); if (rng.chance(0.25 * energy)) put(rng.pick([14, 15, 10]), 0.7); }
  else if (style === 'gallop') { [0, 4, 8, 12].forEach((s) => put(s)); put(rng.pick([3, 7, 11, 15]), 0.65); if (rng.chance(0.4)) put(rng.pick([10, 14]), 0.6); }
  else if (style === 'broken') { const opts = [[0, 6, 8, 11, 14], [0, 3, 8, 10], [0, 7, 10, 12], [0, 4, 7, 10, 12], [0, 6, 10, 12, 15]]; rng.pick(opts).forEach((s, i) => put(s, i === 0 ? 1 : 0.85)); }
  else if (style === 'half') { put(0); put(rng.pick([10, 11, 8])); }
  else if (style === 'roll') { for (let s = 0; s < 16; s += 2) put(s, 0.75 + s / 64); }
  return { len, lanes: { kick: k }, style };
}

export function genSnare(rng, style, energy, aggression) {
  const len = STEPS; const sn = emptyLane(len), cl = emptyLane(len), pc = emptyLane(len);
  const back = style === 'half' ? [8] : style === 'broken' ? rng.pick([[4, 12, 14], [6, 12], [4, 11, 12]]) : [4, 12];
  for (const s of back) { if (rng.chance(0.75)) sn[s] = { v: 0.95, p: 1, r: 1 }; if (rng.chance(0.55 + aggression * 0.3) || !sn[s]) cl[s] = { v: 0.9, p: 1, r: 1 }; }
  if (rng.chance(0.3 + energy * 0.4)) for (const g of rng.shuffle([7, 9, 15, 3, 14]).slice(0, rng.int(1, 2))) if (!sn[g] && !cl[g]) sn[g] = { v: 0.25 + rng.next() * 0.15, p: 0.7, r: 1 };
  if (rng.chance(0.25 + aggression * 0.45)) { const e = euclid(rng.int(3, 5), 16, rng.int(0, 15)); e.forEach((on, i) => { if (on && !sn[i] && !cl[i] && i % 4 !== 0) pc[i] = { v: 0.5 + rng.next() * 0.3, p: 0.85, r: 1 }; }); }
  return { len, lanes: { snare: sn, clap: cl, perc: pc }, style };
}

export function genHat(rng, style, energy, density) {
  const len = STEPS; const cH = emptyLane(len), oH = emptyLane(len), mt = emptyLane(len);
  const accents = [1, 0.45, 0.7, 0.5];
  if (style === 'offbeat') {
    [2, 6, 10, 14].forEach((s) => { oH[s] = { v: 0.85, p: 1, r: 1 }; });
    if (density > 0.4) for (let s = 0; s < 16; s++) if (!oH[s] && (s % 2 === 0 || rng.chance(density * 0.6))) cH[s] = { v: 0.35 + accents[s % 4] * 0.3, p: 0.85, r: 1 };
  } else if (style === 'sixteen') {
    for (let s = 0; s < 16; s++) cH[s] = { v: 0.3 + accents[s % 4] * 0.55, p: s % 2 ? 0.75 + density * 0.25 : 1, r: 1 };
    if (rng.chance(0.6)) oH[rng.pick([2, 6, 10, 14])] = { v: 0.7, p: 1, r: 1 };
  } else if (style === 'house') { // classic house: open hat on every offbeat, light closed 16ths around it, accent on the "a"
    [2, 6, 10, 14].forEach((s) => { oH[s] = { v: 0.8, p: 1, r: 1 }; });
    for (let s = 0; s < 16; s++) if (!oH[s]) cH[s] = { v: s % 4 === 0 ? 0.42 : s % 4 === 3 ? 0.6 : 0.3, p: s % 4 === 1 ? 0.55 + density * 0.4 : 1, r: 1 };
  } else if (style === 'garage') { // 2-step / garage shuffle: offbeat hats, skipping 16ths, an open hat at the end of the bar
    [2, 6, 10].forEach((s) => { cH[s] = { v: 0.85, p: 1, r: 1 }; });
    [3, 7, 11, 15].forEach((s) => { cH[s] = { v: 0.4, p: 0.8, r: 1 }; });
    oH[14] = { v: 0.75, p: 1, r: 1 }; if (rng.chance(0.5)) cH[9] = { v: 0.35, p: 0.7, r: 1 };
  } else if (style === 'swing') {
    for (let s = 0; s < 16; s += 2) cH[s] = { v: s % 4 === 0 ? 0.8 : 0.55, p: 1, r: 1 };
    for (let s = 3; s < 16; s += 4) if (rng.chance(0.5)) cH[s] = { v: 0.35, p: 0.6, r: 1 };
    oH[14] = { v: 0.6, p: 0.8, r: 1 };
  } else { // broken
    const e = euclid(rng.int(7, 11), 16, rng.int(0, 7));
    e.forEach((on, i) => { if (on) cH[i] = { v: 0.4 + rng.next() * 0.5, p: 0.9, r: rng.chance(0.12) ? rng.int(2, 3) : 1 }; });
    if (rng.chance(0.5)) oH[rng.pick([6, 10, 14])] = { v: 0.6, p: 1, r: 1 };
  }
  if (energy > 0.55 && rng.chance(0.5)) { const e = euclid(rng.int(3, 6), 16, rng.int(0, 15)); e.forEach((on, i) => { if (on) mt[i] = { v: 0.35 + rng.next() * 0.3, p: 0.7, r: 1 }; }); }
  return { len, lanes: { closed: cH, open: oH, metal: mt }, style };
}

// ---------- MELODIC ----------
const RHYTHMS = {
  bass: {
    offbeat: () => [[2, 2], [6, 2], [10, 2], [14, 2]],
    octave: () => [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, 1]),
    rolling: () => [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15].map((s) => [s, 1]),
    syncop: () => [[0, 2], [3, 2], [6, 2], [8, 1], [11, 2], [14, 2]],
    sustained: () => [[0, 6], [8, 5], [14, 2]],
    pump: () => [[1, 2], [3, 1], [5, 2], [7, 1], [9, 2], [11, 1], [13, 2], [15, 1]],
  },
  riff: {
    tresillo: () => [[0, 2], [3, 2], [6, 2], [8, 1], [10, 1], [11, 2], [14, 2]],
    octave: () => [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, 1]),
    sixteenth: (rng) => euclid(rng.int(9, 12), 16, rng.int(0, 3)).map((on, i) => (on ? [i, 1] : null)).filter(Boolean),
    stutter: () => [[0, 1], [1, 1], [2, 1], [6, 1], [7, 1], [10, 1], [11, 1], [12, 2]],
    call: () => [[0, 2], [2, 1], [3, 2], [6, 2], [8, 3], [12, 1], [14, 2]],
    pedal: (rng) => euclid(rng.int(6, 9), 16, rng.int(0, 2)).map((on, i) => (on ? [i, 1] : null)).filter(Boolean),
  },
};

export function genRhythm(rng, kind, style) {
  const table = RHYTHMS[kind] || RHYTHMS.riff;
  const f = table[style] || Object.values(table)[0];
  return f(rng);
}

// Degree Markov walk. Returns an array of {d, o} for each onset.
export function genContour(rng, n, opts) {
  const { octaveJumps = 0.4, popness = 0.4, chromatic = 0.1, range = [-2, 7], anchor = 0, strong = [], repeatBias = 0.3 } = opts;
  const out = []; let d = anchor; let o = 0;
  for (let i = 0; i < n; i++) {
    if (i === 0) { out.push({ d, o: 0, c: 0 }); continue; }
    const w = { 0: 0.25 + repeatBias, 1: 0.25 + popness * 0.4, '-1': 0.25 + popness * 0.4, 2: 0.25, '-2': 0.25, 3: 0.12, '-3': 0.1, 4: 0.12, '-4': 0.08, oct: octaveJumps * 0.8, back: 0.25 };
    const mv = rng.weighted(w);
    if (mv === 'oct') { o = o === 0 ? 1 : 0; }
    else if (mv === 'back') { d = anchor; o = rng.chance(0.3) ? 1 - o : o; }
    else d += Number(mv);
    if (d < range[0]) d += 7; if (d > range[1]) d -= 7;
    if (strong.includes(i)) { const ct = [0, 2, 4]; const m = ((d % 7) + 7) % 7; if (!ct.includes(m)) d += rng.chance(0.5) ? 1 : -1; }
    const c = chromatic > 0 && rng.chance(chromatic * 0.18) ? (rng.chance(0.5) ? 1 : -1) : 0;
    out.push({ d, o, c });
  }
  return out;
}

export function genMelodic(rng, kind, style, P, extra = {}) {
  let rhythm = genRhythm(rng, kind === 'bass' ? 'bass' : 'riff', style);
  if (extra.avoid) rhythm = rhythm.filter(([s]) => !extra.avoid[s] || rng.chance(0.15));
  if (!rhythm.length) rhythm = [[2, 2], [10, 2]];
  const strongIdx = rhythm.map(([s], i) => (s % 4 === 0 ? i : -1)).filter((i) => i >= 0);
  const contour = genContour(rng, rhythm.length, {
    octaveJumps: kind === 'bass' && style === 'octave' ? 0 : P.octaveJumps,
    popness: P.popness, chromatic: kind === 'acid' ? P.chromatic + 0.2 : P.chromatic * 0.5,
    range: kind === 'bass' ? [-2, 5] : [-3, 8], anchor: extra.anchor ?? 0, strong: strongIdx,
    repeatBias: kind === 'bass' ? 0.6 : style === 'pedal' ? 1.2 : 0.25,
  });
  const lane = emptyLane(STEPS);
  rhythm.forEach(([s, l], i) => {
    const c = contour[i];
    let o = c.o;
    if (kind === 'bass' && style === 'octave') o = i % 2;
    lane[s] = { d: c.d, o, c: c.c, l, v: s % 4 === 0 ? 0.95 : 0.75 + rng.next() * 0.2, p: 1, a: rng.chance(kind === 'acid' ? 0.3 : 0.15), s: kind === 'acid' && rng.chance(0.22) };
  });
  return { len: STEPS, lanes: { n: lane }, style, follow: extra.follow || (kind === 'bass' ? 'chord' : 'chord') };
}

export function genAcid(rng, P) {
  const lane = emptyLane(STEPS);
  const k = rng.int(9, 14);
  const e = euclid(k, 16, rng.int(0, 3));
  const contour = genContour(rng, k, { octaveJumps: 0.9, popness: 0.2, chromatic: P.chromatic + 0.25, range: [-3, 6], repeatBias: 0.8 });
  let j = 0;
  e.forEach((on, i) => {
    if (!on) return; const c = contour[j++];
    lane[i] = { d: c.d, o: c.o, c: c.c, l: rng.chance(0.2) ? 2 : 1, v: 0.8, p: 1, a: rng.chance(0.35), s: rng.chance(0.25) };
  });
  return { len: STEPS, lanes: { n: lane }, style: 'acid', follow: 'chord' };
}

export function genLead(rng, P) {
  const len = 32; const lane = emptyLane(len);
  const starts = rng.pick([[0, 6, 12, 16, 22, 28], [2, 8, 14, 18, 24], [0, 3, 6, 12, 16, 19, 22, 28], [4, 10, 16, 20, 26]]);
  const contour = genContour(rng, starts.length, { octaveJumps: 0.3, popness: 0.9 + P.popness * 0.5, chromatic: 0, range: [0, 9], anchor: rng.pick([0, 2, 4]), strong: [0], repeatBias: 0.15 });
  starts.forEach((s, i) => {
    const next = starts[i + 1] ?? len; const l = Math.max(1, Math.min(next - s, rng.int(2, 6)));
    lane[s] = { d: contour[i].d, o: 0, c: 0, l, v: 0.85, p: 1, a: i === 0, s: rng.chance(0.25) };
  });
  return { len, lanes: { n: lane }, style: 'hook', follow: 'chord' };
}

export function genStab(rng, style) {
  const lane = emptyLane(STEPS);
  const opts = { offbeat: [2, 6, 10, 14], syncop: [3, 6, 11, 14], push: [0, 3, 6, 14], charleston: [0, 3, 8, 11], sparse: [6, 14], house: [2, 5, 10, 13] };
  const st = opts[style] ? style : rng.pick(Object.keys(opts));
  for (const s of opts[st]) lane[s] = { d: 0, o: 0, c: 0, l: rng.chance(0.3) ? 2 : 1, v: 0.8 + rng.next() * 0.2, p: 1, a: false, s: false };
  return { len: STEPS, lanes: { n: lane }, style: st, follow: 'chord' };
}

export function genPad() {
  const lane = emptyLane(STEPS);
  lane[0] = { d: 0, o: 0, c: 0, l: 16, v: 0.7, p: 1, a: false, s: false };
  return { len: STEPS, lanes: { n: lane }, style: 'drone', follow: 'chord' };
}

// ---------- TRANSFORMS ----------
export const T = {
  transpose(p, k) { const q = clonePattern(p); for (const c of q.lanes.n || []) if (c) c.d += k; return q; },
  invert(p) {
    const q = clonePattern(p); const lane = q.lanes.n; if (!lane) return q;
    const first = lane.find(Boolean); if (!first) return q;
    for (const c of lane) if (c) c.d = first.d - (c.d - first.d);
    return q;
  },
  retrograde(p) {
    const q = clonePattern(p);
    for (const k of Object.keys(q.lanes)) {
      const lane = q.lanes[k]; const out = emptyLane(lane.length);
      lane.forEach((c, i) => { if (c) { const l = c.l || 1; const ni = (lane.length - i - l + lane.length) % lane.length; out[ni] = c; } });
      q.lanes[k] = out;
    }
    return q;
  },
  displace(p, k) {
    const q = clonePattern(p);
    for (const key of Object.keys(q.lanes)) { const lane = q.lanes[key]; const n = lane.length; q.lanes[key] = lane.map((_, i) => lane[(i - k + n * 4) % n]); }
    return q;
  },
  fragment(p) {
    const q = clonePattern(p);
    for (const key of Object.keys(q.lanes)) { const lane = q.lanes[key]; const h = lane.length / 2; q.lanes[key] = lane.map((_, i) => (lane[i % h] ? { ...lane[i % h] } : null)); }
    return q;
  },
  octave(p, dir) { const q = clonePattern(p); for (const c of q.lanes.n || []) if (c) c.o = clamp((c.o || 0) + dir, -1, 2); return q; },
  augment(p) {
    if (p.len >= 64) return clonePattern(p);
    const q = clonePattern(p); const len = p.len * 2;
    for (const key of Object.keys(q.lanes)) { const lane = q.lanes[key]; const out = emptyLane(len); lane.forEach((c, i) => { if (c) out[i * 2] = { ...c, l: (c.l || 1) * 2 }; }); q.lanes[key] = out; }
    q.len = len; return q;
  },
  varyPitch(p, rng, n = 1) {
    const q = clonePattern(p); const lane = q.lanes.n; if (!lane) return q;
    const idx = onsets(lane);
    for (let i = 0; i < n && idx.length; i++) { const c = lane[rng.pick(idx)]; c.d += rng.pick([-2, -1, 1, 2, 3, -3]); if (rng.chance(0.3)) c.o = c.o ? 0 : 1; }
    return q;
  },
  varyRhythm(p, rng, n = 1) {
    const q = clonePattern(p);
    const keys = Object.keys(q.lanes).filter((k) => q.lanes[k].some(Boolean));
    for (let i = 0; i < n; i++) {
      const key = rng.pick(keys.length ? keys : Object.keys(q.lanes)); const lane = q.lanes[key];
      const on = onsets(lane); const off = lane.map((c, j) => (c ? -1 : j)).filter((j) => j >= 0);
      if (on.length > 2 && (rng.chance(0.5) || !off.length)) { const s = rng.pick(on); if (!(key === 'kick' && s % 4 === 0)) lane[s] = null; }
      else if (off.length) { const s = rng.pick(off); const src = on.length ? lane[rng.pick(on)] : { v: 0.7, p: 1, r: 1, d: 0, o: 0, l: 1 }; lane[s] = { ...src, v: (src.v || 0.7) * 0.85, l: 1 }; }
    }
    return q;
  },
  densify(p, rng, amount = 0.3) {
    const q = clonePattern(p);
    for (const key of Object.keys(q.lanes)) {
      const lane = q.lanes[key]; const on = onsets(lane); if (!on.length) continue;
      for (let i = 0; i < lane.length; i++) if (!lane[i] && rng.chance(amount * 0.4)) lane[i] = { ...lane[rng.pick(on)], v: 0.5 + rng.next() * 0.3, l: 1 };
    }
    return q;
  },
  thin(p, rng, amount = 0.3) {
    const q = clonePattern(p);
    for (const key of Object.keys(q.lanes)) {
      const lane = q.lanes[key]; const on = onsets(lane);
      for (const s of on) if (on.length > 2 && rng.chance(amount * 0.5) && !(key === 'kick' && s % 4 === 0) && s % 8 !== 0) lane[s] = null;
    }
    return q;
  },
  ratchet(p, rng, amount = 0.3) {
    const q = clonePattern(p);
    for (const key of Object.keys(q.lanes)) for (const c of q.lanes[key]) if (c && rng.chance(amount * 0.3)) c.r = rng.pick([2, 3, 4]);
    return q;
  },
  reverse(p) { return T.retrograde(p); },
  // contraction (diminution): the phrase squeezed into half the time, then stated twice
  contract(p) {
    const q = clonePattern(p);
    for (const key of Object.keys(q.lanes)) { const lane = q.lanes[key]; const n = lane.length; const out = emptyLane(n); lane.forEach((c, i) => { if (c && i % 2 === 0) { const j = i / 2; out[j] = { ...c, l: Math.max(1, (c.l || 1) / 2) }; out[j + n / 2] = { ...c, l: Math.max(1, (c.l || 1) / 2) }; } }); q.lanes[key] = out; }
    return q;
  },
  // rhythmic reinterpretation: keep the pitch sequence, impose another idea's rhythm
  rhythmOf(p, src) {
    const q = clonePattern(p); const lane = q.lanes.n; const sl = src && (src.lanes.n || Object.values(src.lanes)[0]); if (!lane || !sl) return q;
    const pitches = lane.filter(Boolean); const on = sl.map((c, i) => (c ? i : -1)).filter((i) => i >= 0); if (!pitches.length || !on.length) return q;
    const out = emptyLane(lane.length); on.forEach((s, k) => { if (s < out.length) out[s] = { ...pitches[k % pitches.length], l: (sl[s] && sl[s].l) || 1 }; }); q.lanes.n = out; return q;
  },
  // harmonic reinterpretation: the same contour heard against the key instead of the chord (or vice versa), moved by a third
  reharm(p, k = 2) { const q = T.transpose(p, k); q.follow = p.follow === 'key' ? 'chord' : 'key'; return q; },
};

// ---------- SIMILARITY ----------
export function fingerprint(p) {
  if (!p) return '';
  return Object.entries(p.lanes).map(([k, l]) => k + ':' + l.map((c) => (c ? (c.d !== undefined ? `${c.d}.${c.o || 0}` : (c.v > 0.6 ? 'X' : 'x')) : '-')).join('')).join('|');
}

export function similarity(a, b) {
  if (!a || !b) return 0;
  const la = a.lanes.n || Object.values(a.lanes)[0], lb = b.lanes.n || Object.values(b.lanes)[0];
  const n = Math.max(la.length, lb.length);
  let inter = 0, uni = 0, pitchMatch = 0, pitchN = 0;
  for (let i = 0; i < n; i++) {
    const ca = la[i % la.length], cb = lb[i % lb.length];
    if (ca || cb) uni++;
    if (ca && cb) { inter++; if (ca.d !== undefined) { pitchN++; if (((ca.d - cb.d) % 7 + 7) % 7 === 0) pitchMatch++; } }
  }
  const r = uni ? inter / uni : 1;
  const ph = pitchN ? pitchMatch / pitchN : r;
  return 0.55 * r + 0.45 * ph;
}

// summary features for identity learning
export function features(p) {
  const lane = p.lanes.n || Object.values(p.lanes)[0];
  const on = onsets(lane);
  const off = on.filter((s) => s % 2 === 1).length;
  const sync = on.length ? off / on.length : 0;
  let jumps = 0; let prev = null;
  for (const s of on) { const c = lane[s]; if (prev && c.d !== undefined && (c.o !== prev.o || Math.abs(c.d - prev.d) >= 4)) jumps++; prev = c; }
  return { density: on.length / lane.length, syncopation: sync, octaveJumps: on.length > 1 ? jumps / (on.length - 1) : 0 };
}

// ---------- COMPOSITIONAL GRAMMAR (round C1): hooks built from short cells, idiomatic basslines ----------
const HOOK_CELLS = {
  4: [[[0, 1], [2, 1]], [[0, 1], [1, 1], [2, 1]], [[0, 2], [3, 1]], [[0, 1], [2, 1], [3, 1]], [[0, 1], [3, 1]]],
  8: [[[0, 2], [3, 2], [6, 2]], [[0, 1], [2, 1], [3, 1], [6, 2]], [[0, 2], [3, 1], [4, 1], [6, 1]], [[0, 1], [1, 1], [3, 2], [6, 1], [7, 1]], [[0, 3], [4, 1], [6, 2]], [[0, 1], [3, 1], [6, 1], [7, 1]]],
};
// a palette is a tiny pitch vocabulary: [degree, octave]
const PALETTES = {
  pedal: [[0, 0], [0, 0], [6, -1]],
  octave: [[0, 0], [0, 1]],
  power: [[0, 0], [4, 0], [0, 1]],
  minor: [[0, 0], [2, 0], [4, 0]],
  seventh: [[0, 0], [6, 0], [4, 0]],
  climb: [[0, 0], [2, 0], [3, 0], [4, 0]],
};

export function genHook(rng, P, style) {
  const st = style || rng.weighted(P.riffStyles);
  const cellLen = st === 'octave' || st === 'stutter' ? 4 : st === 'sixteenth' ? rng.pick([4, 8]) : 8;
  let cell = rng.pick(HOOK_CELLS[cellLen]);
  if (st === 'stutter') cell = [[0, 1], [1, 1], [2, 1]];
  if (st === 'tresillo') cell = [[0, 2], [3, 2], [6, 2]];
  const palName = st === 'octave' ? 'octave' : st === 'pedal' ? 'pedal' : rng.weighted({ power: 1, seventh: 0.9, minor: 0.7, octave: 0.5 + P.octaveJumps * 0.5, climb: P.popness * 0.8, pedal: P.hypnotic * 0.5 });
  const pal = PALETTES[palName];
  // pitch order inside the cell: start on the root, then walk the palette with repetition
  const seq = cell.map((_, i) => (i === 0 ? pal[0] : pal[(i + (rng.chance(0.3) ? 1 : 0)) % pal.length]));
  const answer = seq.map((p, i) => (i === seq.length - 1 ? rng.pick(pal.filter((q) => q !== p).concat([[4, 0], [6, 0]])) : p));
  const len = st === 'call' || (cellLen === 8 && rng.chance(0.35)) ? 32 : 16;
  const lane = emptyLane(len); const reps = len / cellLen;
  for (let r = 0; r < reps; r++) {
    const last = r === reps - 1 || (len === 32 && r === reps / 2 - 1 && rng.chance(0.3));
    const pitches = last ? answer : seq;
    cell.forEach(([s, l], i) => { const [d, o] = pitches[i]; lane[r * cellLen + s] = { d, o, c: 0, l, v: s === 0 ? 0.95 : 0.82, p: 1, a: i === 0, s: false }; });
  }
  return { len, lanes: { n: lane }, style: st, follow: palName === 'pedal' ? 'key' : 'chord', palette: palName };
}

export function genBassLine(rng, P, style, avoid) {
  const st = style || rng.weighted(P.bassStyles);
  const lane = emptyLane(STEPS);
  const put = (s, d, o, l = 1, v = 0.85) => { if (!(avoid && avoid[s] && !['sustained', 'syncop', 'slap', 'reverse'].includes(st))) lane[s] = { d, o, c: 0, l, v, p: 1, a: false, s: false }; };
  if (st === 'octave') for (let s = 0; s < 16; s += 2) put(s + (rng.chance(0.3) ? 0 : 0), 0, (s / 2) % 2, 1, s % 4 === 0 ? 0.9 : 0.8);
  else if (st === 'offbeat') { [2, 6, 10, 14].forEach((s) => put(s, 0, 0, 2)); if (rng.chance(0.5)) put(15, rng.pick([4, 6]), 0, 1, 0.7); }
  else if (st === 'rolling') { for (let s = 0; s < 16; s++) if (s % 4 !== 0) put(s, 0, s % 4 === 3 ? 1 : 0, 1, s % 2 ? 0.78 : 0.85); }
  else if (st === 'syncop') { [[0, 0, 0], [3, 0, 0], [6, 0, 1], [8, 0, 0], [11, 6, 0], [14, 4, 0]].forEach(([s, d, o]) => put(s, d, o, 2)); }
  else if (st === 'slap') { // house / funk slap: thumb on the root, octave pops, ghost notes in between
    const v2 = rng.int(0, 2);
    const rows = [[[0, 0, 0, 1, 0.95], [2, 0, 0, 0.5, 0.42], [3, 0, 1, 0.5, 0.92], [6, 0, 0, 1, 0.85], [7, 0, 1, 0.5, 0.82], [10, 4, 0, 1, 0.85], [11, 4, 1, 0.5, 0.9], [14, 0, 1, 0.5, 0.88]],
      [[0, 0, 0, 1.5, 0.95], [3, 0, 1, 0.5, 0.9], [5, 0, 0, 0.5, 0.45], [6, 6, 0, 1, 0.85], [8, 0, 0, 1, 0.9], [11, 0, 1, 0.5, 0.92], [13, 0, 0, 0.5, 0.45], [14, 4, 1, 0.5, 0.85]],
      [[1, 0, 0, 0.5, 0.45], [2, 0, 0, 1, 0.92], [3, 0, 1, 0.5, 0.88], [7, 0, 1, 0.5, 0.9], [9, 0, 0, 0.5, 0.45], [10, 0, 0, 1, 0.9], [11, 0, 1, 0.5, 0.88], [15, 6, 1, 0.5, 0.8]]][v2];
    rows.forEach(([s, d, o, l, v]) => put(s, d, o, l, v));
  } else if (st === 'reverse') { // reverse bass: every note swells on the offbeat and cuts into the next kick
    const deg = rng.chance(0.4) ? [0, 0, 0, rng.pick([4, 6, 3])] : [0, 0, 0, 0];
    [2, 6, 10, 14].forEach((s, i) => put(s, deg[i], i === 3 && rng.chance(0.3) ? 1 : 0, 2, 0.9));
  } else if (st === 'sustained') { put(0, 0, 0, 6, 0.9); put(8, 0, 0, 5); put(14, rng.pick([4, 6]), 0, 2, 0.75); }
  else { [1, 3, 5, 7, 9, 11, 13, 15].forEach((s) => put(s, 0, s % 8 === 7 ? 1 : 0, 1, 0.8)); } // pump
  if (!lane.some(Boolean)) lane[2] = { d: 0, o: 0, c: 0, l: 2, v: 0.85, p: 1, a: false, s: false };
  return { len: STEPS, lanes: { n: lane }, style: st, follow: 'chord' };
}

// ---------- RIFF ENGINE 2.0 — memorable two-bar phrases: rhythmic identity + A / A′ answer + phrase ending ----------
const RIFF_RHYTHMS = [ // [step, length] cells over 8 steps (half a bar) — syncopated identities
  [[0, 2], [3, 2], [6, 2]], [[0, 1], [2, 1], [3, 2], [6, 1], [7, 1]], [[0, 2], [3, 1], [4, 1], [6, 2]], [[0, 1], [1, 1], [3, 2], [6, 2]],
  [[0, 3], [3, 1], [4, 2], [7, 1]], [[0, 1], [3, 1], [4, 1], [6, 1], [7, 1]], [[1, 1], [2, 1], [4, 2], [6, 2]], [[0, 2], [2, 1], [3, 1], [5, 3]],
];
const RIFF_PALETTES = { root5: [0, 4, 7], minor: [0, 2, 4], seventh: [0, 6, 4], power8: [0, 7, 4, -1], phryg: [0, 1, 4], climb: [0, 2, 3, 4], pedal: [0, 0, 7] };
export function genRiff2(rng, P, opts = {}) {
  const cell = rng.pick(RIFF_RHYTHMS);
  const palName = opts.palette || rng.weighted({ root5: 1, minor: 0.8, seventh: 0.9, power8: 0.7 + P.octaveJumps * 0.4, phryg: (P.chromatic || 0) * 1.5, climb: P.popness * 0.8, pedal: P.hypnotic * 0.6 });
  const pal = RIFF_PALETTES[palName];
  // the motif: a pitch contour over the cell, anchored on the root, never more than 3 distinct pitches
  const contour = cell.map((_, i) => (i === 0 ? pal[0] : pal[rng.int(0, pal.length - 1)]));
  const toCell = (d) => ({ d: d >= 7 ? d - 7 : d, o: d >= 7 ? 1 : 0, c: 0 });
  const ending = rng.pick([[4], [6], [7], [2, 4], [-1, 0]]); // phrase endings: fifth, seventh, octave, rising, falling back
  const lane = emptyLane(32);
  const place = (offset, pitches) => cell.forEach(([s, l], i) => { const q = toCell(pitches[i]); lane[offset + s] = { ...q, l, v: s === 0 ? 0.95 : 0.84, p: 1, a: i === 0, s: false }; });
  place(0, contour); place(8, contour); place(16, contour); // A A A
  const answer = contour.map((x, i) => (i >= contour.length - ending.length ? ending[i - (contour.length - ending.length)] : x));
  place(24, answer); // A′ — the phrase ending makes it a sentence
  return { len: 32, lanes: { n: lane }, style: 'riff2', follow: palName === 'pedal' ? 'key' : 'chord', palette: palName, cell: cell.map(([s]) => s).join('') };
}

// a counter-riff lives in the gaps of a riff, a third/fifth above, with its own rhythm
export function counterRiff(src, rng) {
  const lane = src.lanes.n; const len = lane.length; const out = emptyLane(len);
  const busy = new Set(onsets(lane));
  for (let s = 0; s < len; s++) {
    if (busy.has(s) || busy.has(s - 1)) continue;
    if (s % 2 === 1 && rng.chance(0.45)) out[s] = { d: rng.pick([2, 4, 4, 6]), o: 1, c: 0, l: 1, v: 0.78, p: 1, a: false, s: false };
  }
  if (!out.some(Boolean)) out[6] = { d: 4, o: 1, c: 0, l: 2, v: 0.8, p: 1, a: false, s: false };
  return { len, lanes: { n: out }, style: 'counter', follow: 'chord' };
}
