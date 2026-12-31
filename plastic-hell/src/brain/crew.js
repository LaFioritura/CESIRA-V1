// THE CREW — every genre has musicians who know it (CREW: ON). Pure functions of the song: no random stream.
//   the DRUMMER   a groove of two bars per part, a turn every four, a fill that leads into the next part, cymbals that grow
//   the BAND      an idea that comes back is developed, the last chorus sings in two voices (develop.js)
//   TOGETHER      once per phrase everybody hits the same accents: that is what a band sounds like
import { hash01 } from './colour.js';
// kick: X hard x normal o soft · snare: S backbeat s ghost · cymbals: X x o closed, O open, R ride
// each part has pairs of bars [a, b]; up = the cymbals of the second half of the part
export const KIT = {
  electro: {
    VERSE: [{ k: ['X..x..X...X.....', 'X..x..X...X..x..'], s: ['....S.......S...', '....S.......S..s'], h: ['................', '..............O.'], up: ['..x...x...x...x.', '..x...x...x...O.'] }, { k: ['X.....X..xX.....', 'X.....X...X...x.'], s: ['....S.......S...', '....S..s....S...'], h: ['x...x...x...x...', 'x...x...x...x.o.'], up: ['x.o.x.o.x.o.x.o.', 'x.o.x.o.x.o.x.O.'] }],
    CHORUS: [{ k: ['X...X...X...X...', 'X...X...X..xX...'], s: ['....S.......S...', '....S.......S..s'], h: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.O.'], up: ['x.O.x.O.x.O.x.O.', 'x.O.x.O.x.O.xoO.'] }, { k: ['X...X..xX...X...', 'X...X...X...X.x.'], s: ['....S.......S...', '....S..s....S...'], h: ['..O...O...O...O.', '..O...O...O..oO.'], up: ['R.O.R.O.R.O.R.O.', 'R.O.R.O.R.O.RoO.'] }],
    turn: { k: 'X...X...X.X.....', s: '....S.......S.ss' }, fill: [{ k: 'X...X...X.......', s: '....S.....s.SSSS' }, { k: 'X...X...........', s: '....S...S..S..S.' }, { k: 'X..X..X.........', s: '........S.S.SSSS' }] },
  house: {
    VERSE: [{ k: ['X...X...X...X...', 'X...X...X...X..o'], s: ['....S.......S...', '....S.......S..s'], h: ['..x...x...x...x.', '..x...x...x..ox.'], up: ['o.O.o.O.o.O.o.O.', 'o.O.o.O.o.O.ooO.'] }, { k: ['X...X...X...X...', 'X...X...X..oX...'], s: ['....S.......S...', '....S..s....S...'], h: ['..O...O...O...O.', '..O...O...O..oO.'], up: ['x.O.x.O.x.O.x.O.', 'xoO.xoO.xoO.xoO.'] }],
    CHORUS: [{ k: ['X...X...X...X...', 'X...X...X...X.o.'], s: ['....S..s....S...', '....S..s.s..S...'], h: ['xoO.xoO.xoO.xoO.', 'xoO.xoO.xoO.xoOo'], up: ['R.O.R.O.R.O.R.O.', 'R.O.R.O.R.O.RoO.'] }],
    turn: { k: 'X...X...X...X.x.', s: '....S..s.s..S.s.' }, fill: [{ k: 'X...X...X.......', s: '....S.......S.SS' }, { k: 'X...X...X...X...', s: '....S..S..S.S.S.' }] },
  techno: {
    VERSE: [{ k: ['X...X...X...X...', 'X...X...X...X...'], s: ['................', '..............s.'], h: ['..x...x...x...x.', '..x...x...x...x.'], up: ['oox.oox.oox.oox.', 'oox.oox.oox.ooxo'] }, { k: ['X...X...X...X...', 'X...X...X...X..o'], s: ['................', '.......s........'], h: ['oooooooooooooooo', 'oooooooooooooooo'], up: ['ooxoooxoooxoooxo', 'ooxoooxoooxoooOo'] }],
    CHORUS: [{ k: ['X...X...X...X...', 'X...X...X...X...'], s: ['....S.......S...', '....S.......S..s'], h: ['ooOoooOoooOoooOo', 'ooOoooOoooOoooOo'], up: ['R.O.R.O.R.O.R.O.', 'RoO.RoO.RoO.RoO.'] }, { k: ['X...X...X...X...', 'X...X...X...X..x'], s: ['............S...', '............S.s.'], h: ['..O...O...O...O.', '..O...O...O...O.'], up: ['R.R.R.R.R.R.R.R.', 'R.R.R.R.R.R.R.R.'] }],
    turn: { k: 'X...X...X...X.xx', s: '....S.......S...' }, fill: [{ k: 'X...X...X.......', s: '........s.s.ssSS' }, { k: 'X...X...X...X...', s: '............ssSS' }] },
  disco: {
    VERSE: [{ k: ['X...X...X...X...', 'X...X...X...X...'], s: ['....S.......S...', '....S.......S..s'], h: ['x.O.x.O.x.O.x.O.', 'x.O.x.O.x.O.xoO.'], up: ['xoO.xoO.xoO.xoO.', 'xoO.xoO.xoO.xoOo'] }, { k: ['X...X...X...X...', 'X...X...X..xX...'], s: ['....S..s....S...', '....S..s.s..S...'], h: ['xoxoxoxoxoxoxoxo', 'xoxoxoxoxoxoxoO.'], up: ['x.O.x.O.x.O.x.O.', 'xoO.x.O.xoO.x.O.'] }],
    CHORUS: [{ k: ['X...X...X...X...', 'X...X...X...X.x.'], s: ['....S..s....S...', '....S..s....S..s'], h: ['xoO.xoO.xoO.xoO.', 'xoO.xoO.xoO.xoOo'], up: ['R.O.R.O.R.O.R.O.', 'RoO.RoO.RoO.RoO.'] }],
    turn: { k: 'X...X...X...X.x.', s: '....S..s....S.ss' }, fill: [{ k: 'X...X...X...X...', s: '....S...S.S.SSSS' }, { k: 'X...X...X.......', s: '....S..S..S.SsSs' }] },
  garage: {
    VERSE: [{ k: ['X.........X.....', 'X..x......X.....'], s: ['....S.......S...', '....S..s....S..s'], h: ['..x..ox...x..ox.', '..x..ox..ox...O.'], up: ['x.xo..x.x.xo..x.', 'x.xo..x.xoxo..O.'] }, { k: ['X.....x...X.....', 'X.........X..x..'], s: ['....S..s....S...', '....S.......S.s.'], h: ['..x...xo..x...xo', '..x...xo..x..oO.'], up: ['xox..ox.xox..ox.', 'xox..ox.xox..oO.'] }],
    CHORUS: [{ k: ['X..x......X..x..', 'X.....x...X.....'], s: ['....S..s....S..s', '....S..s.s..S...'], h: ['xoxo.oxoxoxo.oxo', 'xoxo.oxoxoxo.oO.'], up: ['x.O..ox.x.O..ox.', 'x.O..ox.x.O.xoO.'] }],
    turn: { k: 'X.....x...X.x...', s: '....S..s....S.ss' }, fill: [{ k: 'X.....x.........', s: '....S..s.sS.S.SS' }, { k: 'X...............', s: '....S.....S..S.S' }] },
  breaks: {
    VERSE: [{ k: ['X.x.......xx....', 'X.x.......x..x..'], s: ['....S..s.s..S..s', '....S..s.s....S.'], h: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.O.'], up: ['xox.x.xox.x.xox.', 'xox.x.xox.x.x.O.'] }, { k: ['X.....x...X.....', 'X..x......X...x.'], s: ['....S..s....S...', '....S..s.s..S..s'], h: ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.xox.O.'], up: ['x.O.x.x.x.O.x.x.', 'x.O.x.x.x.O.x.O.'] }],
    CHORUS: [{ k: ['X.x.......xx....', 'X.x...x...x..x..'], s: ['....S..s.s..S..s', '....S..s.s..S.s.'], h: ['R.R.R.R.R.R.R.R.', 'R.R.R.R.R.R.R.O.'], up: ['R.RoR.RoR.RoR.Ro', 'R.RoR.RoR.RoR.O.'] }],
    turn: { k: 'X.x.......x.....', s: '....S..s.s.sS.ss' }, fill: [{ k: 'X.x.............', s: '....S..s..SsS.SS' }, { k: 'X.....X.........', s: '....S...ssSsSsSS' }] },
  acid: {
    VERSE: [{ k: ['X...X...X...X...', 'X...X...X...X...'], s: ['................', '............s...'], h: ['..x...x...x...x.', '..x...x...x...x.'], up: ['oooooooooooooooo', 'ooooooooooooooOo'] }, { k: ['X...X...X...X...', 'X...X...X...X..o'], s: ['....S.......S...', '....S.......S..s'], h: ['................', '..............O.'], up: ['..O...O...O...O.', '..O...O...O...O.'] }],
    CHORUS: [{ k: ['X...X...X...X...', 'X...X...X...X.x.'], s: ['....S.......S...', '....S.......S.s.'], h: ['ooOoooOoooOoooOo', 'ooOoooOoooOoooOo'], up: ['xoOoxoOoxoOoxoOo', 'xoOoxoOoxoOoxoOo'] }],
    turn: { k: 'X...X...X...X.xx', s: '....S.......S.ss' }, fill: [{ k: 'X...X...X.......', s: '....S...s.s.SSSS' }, { k: 'X...X...X...X...', s: '........S..S..S.' }] },
  downtempo: {
    VERSE: [{ k: ['X......x..x.....', 'X.........x..o..'], s: ['....S.......S...', '....S..s....S...'], h: ['x.o.x.o.x.o.x.o.', 'x.o.x.o.x.o.x.O.'], up: ['xoo.xoo.xoo.xoo.', 'xoo.xoo.xoo.x.O.'] }, { k: ['X.....o...X.....', 'X..o......X.....'], s: ['....S.......S...', '....S.......S..s'], h: ['..x...x...x...x.', '..x...x...x..ox.'], up: ['o.x.o.x.o.x.o.x.', 'o.x.o.x.o.x.o.O.'] }],
    CHORUS: [{ k: ['X......x..X.....', 'X..o...x..X.....'], s: ['....S..s....S...', '....S..s....S..s'], h: ['R.o.R.o.R.o.R.o.', 'R.o.R.o.R.o.R.O.'], up: ['R.oxR.o.R.oxR.o.', 'R.oxR.o.R.oxR.O.'] }],
    turn: { k: 'X......x..x.....', s: '....S..s....S.s.' }, fill: [{ k: 'X.........x.....', s: '....S.......S.ss' }, { k: 'X...............', s: '....S.....s.S...' }] },
};
// the kits of the dark songs (MOOD): grooves of three bars, first beats that are missing, a hat that counts in fives. No turn: they go round on their own
export const NIGHT = {
  iron: {
    VERSE: [{ k: ['X.....X...X.....', 'X..X......X.....', '..X...X..X......'], s: ['....S.......S...', '....S.......S...', '....S......S....'], h: ['................', '................', '..............O.'], up: ['x.....x.....x...', '..x.....x.....x.', '....x.....x...O.'] }],
    CHORUS: [{ k: ['X..X..X..X..X...', 'X..X..X...X.x...', 'X..X..X..X....x.'], s: ['....S.......S...', '....S.......S...', '....S......S....'], h: ['x.....x.....x...', '..x.....x.....x.', '....x.....x...O.'], up: ['R.....R.....R...', '..R.....R.....R.', '....R.....R...O.'] }],
    fill: [{ k: 'X..X..X.........', s: '........S..S..S.' }, { k: 'X.....X.........', s: '....S.....S..SS.' }] },
  doom: {
    VERSE: [{ k: ['X...............', '......x...X.....', 'X......x........'], s: ['........S.......', '........S.......', '........S.....s.'], h: ['x.....o.....x...', '..o.....x.....o.', '....x.....o.....'], up: ['R.....R.....R...', '..R.....R.....R.', '....R.....R.....'] }, { k: ['X.........x.....', 'X...............', '..X.......X.....'], s: ['........S.......', '........S....s..', '........S.......'], h: ['x...o...x...o...', 'x...o...x...o...', 'x...o...x.....O.'], up: ['x.o.x.o.x.o.x.o.', 'x.o.x.o.x.o.x.o.', 'x.o.x.o.x.o...O.'] }],
    CHORUS: [{ k: ['X.....x...X.....', 'X.........x..X..', '...X...X..X.....'], s: ['........S.......', '........S.......', '........S....s..'], h: ['R...R...R...R...', 'R...R...R...R...', 'R...R...R.....O.'], up: ['R...R.o.R...R.o.', 'R...R.o.R...R.o.', 'R...R.o.R.....O.'] }],
    fill: [{ k: 'X...............', s: '........S.....S.' }, { k: 'X.....X.........', s: '........S..S.S..' }] },
  limp: {
    VERSE: [{ k: ['X....x.....X....', '..X......X......', 'X....X......x...'], s: ['....S........S..', '....S.......S...', '.....S......S...'], h: ['x..x..x..x..x..x', '..x..x..x..x..x.', '.x..x..x..x...O.'], up: ['x..x..x..x..x..x', '..x..x..x..x..x.', '.x..x..x..x...O.'] }],
    CHORUS: [{ k: ['X....x.....X..x.', '..X..X...X......', 'X....X......X...'], s: ['....S........S..', '....S..s....S...', '.....S...s..S...'], h: ['R..R..R..R..R..R', '..R..R..R..R..R.', '.R..R..R..R...O.'], up: ['R.xR.xR.xR.xR.xR', '..R.xR.xR.xR.xR.', '.R.xR.xR.xR...O.'] }],
    fill: [{ k: 'X....X..........', s: '....S.....S..S..' }, { k: 'X...............', s: '.....S..S..S....' }] },
  vertigo: {
    VERSE: [{ k: ['X...X...X...X...', 'X...X...X...X...', 'X...X...X.......'], s: ['................', '............s...', '..........s..s..'], h: ['x....x....x....x', '....x....x....x.', '...x....x....x..'], up: ['O....x....O....x', '....O....x....O.', '...x....O....x..'] }],
    CHORUS: [{ k: ['X...X...X...X...', 'X...X...X...X..x', 'X...X...X..X....'], s: ['............S...', '............S...', '..........S..S..'], h: ['O....O....O....O', '....O....O....O.', '...O....O....O..'], up: ['R.R..O.R..O.R..O', '.R..O.R..O.R..O.', 'R..O.R..O.R..O..'] }],
    fill: [{ k: 'X...X...X.......', s: '..........S..S.S' }, { k: 'X...X...........', s: '.....S....S....S' }] },
  panic: {
    VERSE: [{ k: ['X..X..X.....X...', '..X...X..X......', 'X..X..X.....x..X'], s: ['....S.......S...', '....S.....S.....', '....S.......S...'], h: ['................', 'x....x....x....x', '................'], up: ['x....x....x....x', '....x....x....x.', '...x....x....O..'] }],
    CHORUS: [{ k: ['X..X..X..X..X...', 'X...X...X..X..X.', 'X..X..X...X.X...'], s: ['....S.......S...', '....S.......S...', '....S.....S.....'], h: ['x....x....x....x', '....x....x....x.', '...x....x....O..'], up: ['O....x....O....x', '....x....O....x.', '...O....x....O..'] }],
    fill: [{ k: 'X..X..X.........', s: '........S.S..S.S' }, { k: 'X...............', s: '....S..S..S..S..' }] },
};
const VK = { X: 1, x: 0.82, o: 0.5 }, VS = { S: 0.92, s: 0.34 }, VH = { X: 0.85, x: 0.68, o: 0.4, O: 0.72, R: 0.62 };
const pick = (list, key) => list[Math.min(list.length - 1, Math.floor(hash01(key) * list.length))];
const read = (str, f) => { const out = []; for (let i = 0; i < 16; i++) { const c = str[i]; if (c !== '.' && c !== undefined) out.push(f(c, i)); } return out; };
// one bar of drums. o = { seedKey, genre, part, occ, bis, len, rest (a silence is written here), last (the last chorus), fill }
export function drumBar(o) {
  const K = KIT[o.genre] || NIGHT[o.genre]; if (!K) return null; const loud = ['CHORUS'].includes(o.part); const fam = K[loud ? 'CHORUS' : 'VERSE']; const g = fam[(Math.floor(hash01(`${o.seedKey}:kit:${loud}`) * fam.length) + (loud ? 0 : o.occ)) % fam.length]; // the second verse has another groove, the chorus is always recognised
  const last = o.bis === o.len - 1, turn = o.bis % 4 === 3; const two = o.bis % g.k.length; let k = g.k[two], s = g.s[two]; const high = o.bis >= o.len / 2 && o.part !== 'INTRO' || loud && o.last; let h = (high ? g.up : g.h)[two];
  if ((last && !o.rest) || o.fill) { const f = pick(K.fill, `${o.seedKey}:fill:${o.part}:${o.occ}:${last ? 'end' : o.bis}`); k = f.k; s = f.s; h = h.slice(0, 8) + '........'; } else if (turn && !o.rest && K.turn) { const t = K.turn; k = loud || !['electro', 'breaks'].includes(o.genre) ? t.k : k; s = t.s; }
  const hat = read(h, (c, i) => ({ s: i, n: c === 'O' ? 46 : c === 'R' ? 51 : 42, v: VH[c] * (i % 4 === 2 ? 1.06 : 1), l: c === 'O' ? 1.6 : 1 })); if (o.bis === 0 && loud || o.bis === 8 && loud && o.last) { const i = hat.findIndex((n) => n.s === 0); if (i >= 0) hat.splice(i, 1); hat.unshift({ s: 0, n: 49, v: 0.8, l: 4 }); } // the chorus is announced once
  return { kick: read(k, (c, i) => ({ s: i, n: 36, v: VK[c], l: 1 })), snare: read(s, (c, i) => ({ s: i, n: 38, v: VS[c], l: 1 })), hat };
}
// the accents everybody hits together, in the last half of the bar
const HITS = { electro: ['8 11 14', '8 10 12 14', '8 11 12 14'], house: ['8 11 14', '10 13'], disco: ['8 10 11 14', '8 11 14'], garage: ['8 11 14', '10 13 15'], breaks: ['8 11 13', '8 10 13'], downtempo: ['8 14', '10 14'] }; // techno and acid do not stop to bow
export const accents = (o) => (HITS[o.genre] ? pick(HITS[o.genre], `${o.seedKey}:hits`).split(' ').map(Number) : null);
export function together(by, at) {
  for (const id of ['bass', 'riff', 'stab', 'lead']) { const n = by[id]; if (!n || !n.length) continue; const before = n.filter((x) => x.s < 8).map((x) => ({ ...x, l: Math.min(x.l || 1, 8 - x.s) })); const src = n.filter((x) => x.s >= 8); const ref = src.length ? src : n; const first = Math.min(...ref.map((x) => x.s)); const chord = ref.filter((x) => Math.abs(x.s - first) < 0.2);
    by[id] = [...before, ...at.flatMap((s, i) => { const near = ref.filter((x) => Math.abs(x.s - s) < 1.01); const use = near.length ? near.filter((x) => x.s === near[0].s) : chord; return use.map((x) => ({ ...x, s, l: i === at.length - 1 ? 1.6 : 0.8, v: 0.95 })); })]; }
  if (by.kick && by.kick.length) by.kick = [...by.kick.filter((x) => x.s < 8), ...at.map((s) => ({ s, n: 36, v: 0.95, l: 1 }))];
  if (by.snare && by.snare.length) by.snare = [...by.snare.filter((x) => x.s < 8), ...at.slice(1).map((s) => ({ s, n: 38, v: 0.85, l: 1 }))];
  if (by.hat && by.hat.length) by.hat = by.hat.filter((x) => x.s < 8);
}
