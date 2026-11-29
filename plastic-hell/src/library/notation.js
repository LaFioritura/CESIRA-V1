// Compact notation for hand-written parts.
// DRUMS: 16 chars per lane.  X=accent  x=normal  o=ghost  2/3/4=ratchet  ?=50% chance  .=rest
// MELODIC: whitespace-separated tokens, one per 16th.  "."=rest  "_"=hold previous note
//   note = scale degree relative to the chord root (0 root, 2 third, 4 fifth, 6 seventh, -1 seventh below…)
//   suffixes: ' = octave up (repeatable), , = octave down, ! = accent, ~ = slide into next
export function drumLane(str) {
  const s = (str || '').replace(/\s+/g, '').padEnd(16, '.').slice(0, 16);
  return [...s].map((ch) => {
    switch (ch) {
      case 'X': return { v: 1, p: 1, r: 1 };
      case 'x': return { v: 0.8, p: 1, r: 1 };
      case 'o': return { v: 0.42, p: 1, r: 1 };
      case '?': return { v: 0.7, p: 0.5, r: 1 };
      case '2': case '3': case '4': return { v: 0.72, p: 1, r: Number(ch) };
      default: return null;
    }
  });
}

const NOTE = /^(-?\d+)('*)(,*)(!?)(~?)$/;
export function melLane(str) {
  const toks = str.trim().split(/\s+/);
  const lane = new Array(toks.length).fill(null);
  let last = null;
  toks.forEach((t, i) => {
    if (t === '.') { last = null; return; }
    if (t === '_') { if (last) last.l++; return; }
    const m = NOTE.exec(t);
    if (!m) throw new Error(`bad note token "${t}" in "${str}"`);
    const cell = { d: Number(m[1]), o: m[2].length - m[3].length, c: 0, l: 1, v: m[4] ? 1 : i % 4 === 0 ? 0.92 : 0.8, p: 1, a: !!m[4], s: !!m[5] };
    lane[i] = cell; last = cell;
  });
  return lane;
}

export function drumPattern(lanes) {
  const out = {}; for (const [k, v] of Object.entries(lanes)) out[k] = drumLane(v);
  return { len: 16, lanes: out };
}
export function melPattern(str, follow = 'chord') {
  const lane = melLane(str);
  const len = lane.length <= 16 ? 16 : lane.length <= 32 ? 32 : 64;
  while (lane.length < len) lane.push(null);
  return { len, lanes: { n: lane }, follow };
}
