// THE GOVERNOR — one authority over the whole machine (BOTS: GOVERNED).
// Many bots propose (negotiation, conflicts, obsession, strategies...). Each of them can switch an instrument on, and nobody
// used to be responsible for switching it off. The governor writes ONE score per section, before it is played:
//   WHO    which voices play in every 4-bar block: a block can add, swap or take away (genre by genre)
//   WHEN   the breathing of each voice inside the block (the main idea rests, the second voice answers in the hole)
//   REST   planned silences at the end of the blocks: kick out, bass out, last beat empty, a whole empty bar
//   SAME   a groove is a loop: a bar that comes back with the same chord is played the same way
//   TUNES  melodies, bass lines and chords are written as phrases (writer.js, MELODY: WRITTEN); LOOPS = the one-bar generators
//   KNOBS  every song has its own rig (sends, pan, EQ, width, drive) and every part moves it on purpose
// Choices come from hashes of the seed, not from the random stream. What the human holds is never touched.
import { hash01 } from './colour.js';
import { fingerprint } from './patterns.js';
import { clamp, lerp } from './rng.js';
import { degreeToMidi, midiToName } from './theory.js';
import { MIX, MIX_MODES } from '../tuning.js';
import { writeHarmony, phraseChords, voicings, voicing, lead, answer, handTo, bassBar, retune, toPattern, RANGES } from './writer.js';
import { nearMine } from './mysounds.js';
import { GENRES, GENRE_W } from './song.js';
import { drumBar, accents, together } from './crew.js';
import { vary, thirds, swell } from './develop.js';
import { turn } from './knobs.js';
import { CHARACTERS, arrangement, characterOf, companion, play, songForm, songHarmony } from './songwriter.js';

const MEL = ['riff', 'bass', 'acid', 'stab', 'lead'];
const DRUM_OF = { K: 'kick', S: 'snare', H: 'hat' };
const ALL = ['kick', 'snare', 'hat', 'bass', 'acid', 'riff', 'stab', 'noise', 'atmos', 'lead'];
export const HOLD_BARS = 96; // a knob the human moved stays theirs this long (faders: for good)

// Block letters. K kick · H hats · S snare · B bass · M the main idea · C the second voice, answering · P pad.
// Lower case = the light version: k beats 1 and 3 · h offbeats only · s one backbeat · b half a bar of bass · m half of the phrase.
const four = {
  INTRO: [['K', 'Kh', 'KhB', 'KhBm'], ['P', 'Pm', 'KP', 'KhB'], ['Kh', 'KhS', 'KhB', 'KSB']],
  VERSE: [['KhB', 'KhBm', 'KHSB', 'KhBM'], ['KhSB', 'KBM', 'BM', 'KhBM'], ['KB', 'KhBM', 'KhSB', 'SBM']],
  PRE: [['hBm', 'hB', 'SP', 'P'], ['KhM', 'KM', 'M', 'P']],
  CHORUS: [['KHSBM', 'KhBMC', 'KHSBM', 'KSBMP'], ['KhSBM', 'KHSBM', 'KBMP', 'KHSBM'], ['KHBM', 'KHSBM', 'HSBM', 'KHSBM']],
  BRIDGE: [['PM', 'P', 'Pm', 'M'], ['B', 'Bh', 'BM', 'P'], ['P', 'Pb', 'PM', 'hM']],
  OUTRO: [['KhBm', 'KhB', 'Kh', 'P'], ['KBM', 'KB', 'K', 'P']],
};
export const PROFILES = {
  house: { ...four, swing: 0.1, support: ['stab', 'riff', 'lead', 'acid'], voices: { VERSE: 4, CHORUS: 5 },
    main: ['11101110', '11111100'], sing: ['11111110', '11101111'], bass: ['11111111', '11111110'],
    rests: ['kickHalf', 'beat4', 'bassBar', 'none'], breath: ['half', 'drumBar'], space: { dly: 1, rev: 1.05 }, dirt: 0.35, width: 0.55, filter: 0.36,
    colours: { dry: 1, clear: 1.4, natural: 1, wide: 0.5, raw: 0 },
    forms: [['house', [['INTRO', 8], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['VERSE', 16], ['BRIDGE', 8], ['CHORUS', 16], ['OUTRO', 8]]], ['house, long break', [['INTRO', 8], ['VERSE', 16], ['CHORUS', 16], ['BRIDGE', 16], ['PRE', 8], ['CHORUS', 32], ['OUTRO', 8]]]] },
  techno: { // few voices, long blocks: the event is what goes away, and the knobs do the talking
    INTRO: [['K', 'K', 'Kh', 'KB'], ['KB', 'KB', 'KBh', 'KBh']],
    VERSE: [['KB', 'KBh', 'KBH', 'KBm'], ['KBh', 'Bh', 'KBh', 'KBm'], ['KBH', 'KBH', 'KH', 'KBM']],
    PRE: [['Bh', 'B', 'M', 'M'], ['HB', 'HM', 'M', 'P']],
    CHORUS: [['KBHM', 'KBHM', 'KHM', 'KBHSM'], ['KBM', 'KBHM', 'BHM', 'KBHM'], ['KHM', 'KBHM', 'KBSM', 'KBHM']],
    BRIDGE: [['M', 'MP', 'P', 'M'], ['B', 'BM', 'M', 'hM']], OUTRO: [['KBh', 'KB', 'K', 'K']],
    swing: 0, support: ['acid', 'riff', 'stab', 'lead'], voices: { VERSE: 3, CHORUS: 4 },
    main: ['11111111', '11110000'], sing: ['11111111', '11111110'], bass: ['11111111'],
    rests: ['none', 'kickBar', 'kickHalf', 'none'], breath: ['drumBar', 'kickBar'], space: { dly: 1.25, rev: 0.7 }, dirt: 0.6, width: 0.42, filter: 0.42,
    colours: { dry: 1.6, clear: 1, natural: 1, wide: 0.3, raw: 0.5 },
    forms: [['techno, long blocks', [['INTRO', 8], ['VERSE', 16], ['CHORUS', 16], ['BRIDGE', 8], ['CHORUS', 32], ['VERSE', 16], ['CHORUS', 16], ['OUTRO', 16]]], ['techno, one break', [['INTRO', 16], ['VERSE', 32], ['BRIDGE', 16], ['CHORUS', 32], ['OUTRO', 16]]]] },
  disco: {
    INTRO: [['Kh', 'KhB', 'KhSB', 'KHSB'], ['B', 'KB', 'KhB', 'KHSB'], ['Pm', 'P', 'KhP', 'KhB']],
    VERSE: [['KHSB', 'KHSBm', 'KSB', 'KHSBm'], ['KhSB', 'KhBM', 'KHSB', 'SBM']],
    PRE: [['KSP', 'SBP', 'SP', 'P'], ['HSM', 'SM', 'M', 'P']],
    CHORUS: [['KHSBM', 'KHSBC', 'KHSBM', 'KHSBP'], ['KhSBM', 'KHSBM', 'KHSBC', 'KHSBM']],
    BRIDGE: [['HS', 'HSB', 'HSBm', 'KHS'], ['P', 'PM', 'PB', 'P'], ['B', 'BS', 'BSM', 'BM']], OUTRO: [['KHSB', 'KhB', 'B', 'P']],
    swing: 0.05, support: ['stab', 'lead', 'riff', 'acid'], voices: { VERSE: 5, CHORUS: 5 },
    main: ['11101110', '11001100'], sing: ['11111110', '11101110'], bass: ['11111111', '11111110'],
    rests: ['beat4', 'drumHalf', 'half', 'none'], breath: ['half', 'beat4'], space: { dly: 0.6, rev: 1 }, dirt: 0.12, width: 0.68, filter: 0.34,
    colours: { dry: 1, clear: 1.6, natural: 0.6, wide: 0.6, raw: 0 },
    forms: [['disco song', [['INTRO', 8], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['BRIDGE', 8], ['CHORUS', 16], ['OUTRO', 8]]], ['disco, chorus first', [['INTRO', 4], ['CHORUS', 8], ['VERSE', 16], ['CHORUS', 16], ['BRIDGE', 16], ['CHORUS', 16], ['OUTRO', 8]]]] },
  garage: { // holes in the kick, the bass speaks when the drums rest
    INTRO: [['h', 'Sh', 'KSh', 'KSh'], ['P', 'Pm', 'hP', 'KSh']],
    VERSE: [['KSh', 'KShB', 'KSB', 'KShBm'], ['KSHB', 'ShB', 'KSHm', 'KSB']],
    PRE: [['Shm', 'Sm', 'm', 'P'], ['BM', 'M', 'P', 'P']],
    CHORUS: [['KSHBM', 'KSHB', 'KSHBM', 'KSBM'], ['KShBM', 'KSHBC', 'SHBM', 'KSHBM']],
    BRIDGE: [['PM', 'P', 'B', 'Bh'], ['M', 'Mh', 'PM', 'P']], OUTRO: [['KShB', 'KSh', 'h', 'P']],
    swing: 0.22, support: ['stab', 'lead', 'riff'], voices: { VERSE: 4, CHORUS: 5 },
    main: ['11001100', '11101000'], sing: ['11101110', '11111100'], bass: ['11101110', '11111100'],
    rests: ['half', 'kickBar', 'beat4', 'drumHalf'], breath: ['bar', 'half'], space: { dly: 1.1, rev: 0.75 }, dirt: 0.3, width: 0.5, filter: 0.4,
    colours: { dry: 1.6, clear: 1.2, natural: 0.8, wide: 0.4, raw: 0 },
    forms: [['garage', [['INTRO', 8], ['VERSE', 16], ['CHORUS', 16], ['VERSE', 16], ['BRIDGE', 8], ['CHORUS', 16], ['OUTRO', 8]]], ['garage, two drops', [['INTRO', 8], ['VERSE', 8], ['PRE', 8], ['CHORUS', 16], ['BRIDGE', 8], ['VERSE', 8], ['PRE', 4], ['CHORUS', 16], ['OUTRO', 8]]]] },
  breaks: { // drums and bass carry it: the break stops and starts
    INTRO: [['KSH', 'KSH', 'KSHB', 'KSB'], ['m', 'hm', 'KSm', 'KSH']],
    VERSE: [['KSHB', 'KSB', 'KSHm', 'KSHB'], ['KSH', 'KSHB', 'BM', 'KSHB']],
    PRE: [['HB', 'B', 'M', 'P'], ['KSM', 'SM', 'M', 'M']],
    CHORUS: [['KSHBM', 'KSHBM', 'KSHC', 'KSHBM'], ['KSBM', 'KSHBM', 'BM', 'KSHBM']],
    BRIDGE: [['P', 'PM', 'PB', 'B'], ['KSH', 'KS', 'KSH', 'M']], OUTRO: [['KSHB', 'KSH', 'KS', 'P']],
    swing: 0.08, support: ['lead', 'stab', 'riff', 'acid'], voices: { VERSE: 4, CHORUS: 5 },
    main: ['11001100', '11110000'], sing: ['11101110', '11111100'], bass: ['11111110', '11101110'],
    rests: ['drumHalf', 'bar', 'half', 'bassBar'], breath: ['bar', 'drumBar'], space: { dly: 0.8, rev: 0.8 }, dirt: 0.7, width: 0.5, filter: 0.44,
    colours: { dry: 1.4, clear: 1, natural: 1.1, wide: 0.4, raw: 0.6 },
    forms: [['breaks', [['INTRO', 8], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['BRIDGE', 16], ['CHORUS', 16], ['OUTRO', 8]]], ['breaks, hook first', [['INTRO', 4], ['CHORUS', 8], ['VERSE', 16], ['CHORUS', 16], ['BRIDGE', 8], ['VERSE', 8], ['CHORUS', 16], ['OUTRO', 8]]]] },
  acid: { // one line and a drum machine: when the acid line speaks the bass is silent
    INTRO: [['K', 'Kh', 'Khm', 'KhM'], ['m', 'M', 'KM', 'KhM']],
    VERSE: [['KB', 'KhB', 'KhB', 'KM'], ['KM', 'KhM', 'hM', 'KhM']],
    PRE: [['hM', 'SM', 'M', 'M']],
    CHORUS: [['KHM', 'KHSM', 'KM', 'KHSM'], ['KhM', 'KHM', 'HSM', 'KHSM']],
    BRIDGE: [['M', 'M', 'PM', 'P'], ['P', 'Pm', 'M', 'hM']], OUTRO: [['KhM', 'Kh', 'K', 'K']],
    swing: 0.03, support: ['stab', 'riff'], voices: { VERSE: 3, CHORUS: 4 },
    main: ['11111111', '11111100'], sing: ['11111111', '11111110'], bass: ['11111111'],
    rests: ['kickBar', 'none', 'kickHalf', 'drumHalf'], breath: ['drumBar', 'kickBar'], space: { dly: 1.3, rev: 0.6 }, dirt: 0.75, width: 0.45, filter: 0.46,
    colours: { dry: 1.5, clear: 0.8, natural: 1.2, wide: 0.3, raw: 0.7 },
    forms: [['acid track', [['INTRO', 8], ['VERSE', 16], ['CHORUS', 16], ['BRIDGE', 8], ['CHORUS', 32], ['OUTRO', 16]]], ['acid, two climbs', [['INTRO', 8], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['OUTRO', 8]]]] },
  electro: { // STYLE: FRENCH ELECTRO. Few things, very loud, and then nothing: the slap bass is the singer, the cut is the drum fill
    INTRO: [['KS', 'KS', 'KSB', 'KSB'], ['P', 'PM', 'P', 'KP'], ['B', 'KB', 'KSB', 'KSB']],
    VERSE: [['KSB', 'KSB', 'KSBh', 'KSBM'], ['KSB', 'B', 'KSBh', 'KSBM'], ['KB', 'KSB', 'KSM', 'KSBM']],
    PRE: [['P', 'PM', 'M', 'M'], ['SB', 'B', 'PM', 'M']],
    CHORUS: [['KSBM', 'KSHBM', 'KSM', 'KSHBM'], ['KSHBM', 'KSBC', 'KSHBM', 'KSBM'], ['KSBM', 'BM', 'KSHBM', 'KSHBMP']],
    BRIDGE: [['P', 'PM', 'P', 'PM'], ['M', 'PM', 'B', 'KSB'], ['B', 'BM', 'P', 'PM']], OUTRO: [['KSB', 'KS', 'B', 'P'], ['KSBM', 'KSB', 'P', 'P']],
    swing: 0.04, support: ['riff', 'stab', 'lead'], voices: { VERSE: 4, CHORUS: 5 },
    main: ['11111111', '11101110'], sing: ['11111111', '11111110'], bass: ['11111111', '11111110'],
    rests: ['beat4', 'half', 'beat4', 'drumHalf'], breath: ['bar', 'half', 'half'], space: { dly: 0.3, rev: 0.5 }, dirt: 0.85, width: 0.5, filter: 0.32,
    colours: { dry: 1.5, clear: 0.4, natural: 1.3, wide: 0.15, raw: 0.9 },
    forms: [['anthem', [['INTRO', 8], ['VERSE', 16], ['CHORUS', 16], ['VERSE', 8], ['BRIDGE', 16], ['CHORUS', 16], ['CHORUS', 16], ['OUTRO', 8]]], ['hook first', [['INTRO', 4], ['CHORUS', 8], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['BRIDGE', 8], ['CHORUS', 16], ['OUTRO', 8]]], ['cut-up', [['INTRO', 8], ['VERSE', 16], ['PRE', 4], ['CHORUS', 16], ['BRIDGE', 8], ['VERSE', 16], ['PRE', 4], ['CHORUS', 16], ['OUTRO', 8]]]] },
  downtempo: { // the space is the instrument
    INTRO: [['P', 'Pm', 'PM', 'kP'], ['M', 'PM', 'kPb', 'kPB']],
    VERSE: [['KSB', 'KSBm', 'KSPB', 'BM'], ['kBP', 'KShB', 'KSBm', 'KSP']],
    PRE: [['PB', 'PM', 'P', 'M'], ['hP', 'P', 'M', 'P']],
    CHORUS: [['KSBM', 'KShBM', 'KSPM', 'KShBM'], ['KShPM', 'KSBM', 'PM', 'KShBM']],
    BRIDGE: [['P', 'M', 'PM', 'P'], ['B', 'BM', 'P', 'M']], OUTRO: [['KSP', 'kP', 'P', 'P']],
    swing: 0.18, support: ['lead', 'stab', 'riff'], voices: { VERSE: 4, CHORUS: 5 }, bpm: [84, 100],
    main: ['11001100', '11110000', '11000000'], sing: ['11101110', '11001110'], bass: ['11111100', '11101110'],
    rests: ['half', 'drumBar', 'bar', 'beat4'], breath: ['bar', 'half'], space: { dly: 1.5, rev: 1.7 }, dirt: 0.08, width: 0.75, filter: 0.4,
    colours: { dry: 0.3, clear: 1.2, natural: 0.8, wide: 1.6, raw: 0 },
    forms: [['downtempo', [['INTRO', 8], ['VERSE', 16], ['CHORUS', 8], ['VERSE', 8], ['BRIDGE', 8], ['CHORUS', 16], ['OUTRO', 8]]], ['downtempo, slow bloom', [['INTRO', 8], ['VERSE', 8], ['CHORUS', 16], ['BRIDGE', 16], ['CHORUS', 16], ['OUTRO', 8]]]] },
};
// FLOW form has no song parts: its section types take the same roles
const ROLE = { INTRO: 'INTRO', GROOVE: 'VERSE', DEVELOPMENT: 'VERSE', BUILD: 'PRE', TENSION: 'VERSE', DROP: 'CHORUS', RELEASE: 'CHORUS', BURST: 'CHORUS', BREAKDOWN: 'BRIDGE', VALLEY: 'BRIDGE' };
const RESTS = { // what stops, and from which step of the last bar of a block
  none: null, kickHalf: { off: ['K'], from: 8 }, kickBar: { off: ['K'], from: 0 }, bassBar: { off: ['B'], from: 0 }, drumHalf: { off: ['K', 'S', 'H'], from: 8 },
  drumBar: { off: ['K', 'S', 'H'], from: 0 }, beat4: { off: 'all', from: 12 }, half: { off: 'all', from: 8 }, bar: { off: 'all', from: 0 },
};
const REST_SAY = { kickHalf: 'the kick steps out for half a bar', kickBar: 'one bar without the kick', bassBar: 'one bar without the bass', drumHalf: 'the drums stop for half a bar', drumBar: 'one bar without drums', beat4: 'the last beat is empty', half: 'half a bar of silence', bar: 'a whole empty bar' };
// how each part moves the global knobs, relative to the rig of the song (mul = × the rig, add = + the rig); slow = over the whole part
const PART_KNOBS = {
  INTRO: { distortion: [0, 0], saturation: [0.5, 0], width: [1, -0.1], feedback: [1, 0.1], resonance: [1, 0], slow: false },
  VERSE: { distortion: [0.3, 0], saturation: [0.7, 0], width: [1, -0.12], feedback: [1, 0], resonance: [1, 0], slow: false },
  PRE: { distortion: [0.6, 0], saturation: [0.8, 0], width: [0.45, 0], feedback: [1, 0.22], resonance: [1, 0.2], slow: true },
  CHORUS: { distortion: [1, 0], saturation: [1, 0], width: [1, 0.14], feedback: [1, -0.05], resonance: [1, 0], slow: false },
  BRIDGE: { distortion: [0, 0], saturation: [0.5, 0], width: [1, 0.24], feedback: [1, 0.25], resonance: [1, 0.05], slow: true },
  OUTRO: { distortion: [0, 0], saturation: [0.5, 0], width: [0.8, 0], feedback: [1, 0.2], resonance: [1, 0], slow: true },
};
const KNOBS = ['distortion', 'saturation', 'width', 'feedback', 'resonance'];
const OPEN = { INTRO: [-0.18, 0.02], VERSE: [-0.12, 0.04], PRE: [-0.05, 0.2], CHORUS: [0.1, 0.04], BRIDGE: [-0.2, 0.05], OUTRO: [0, -0.25] }; // the filter of the leading sound, from → to
const r3 = (x) => +x.toFixed(3);

export class Governor {
  constructor(brain) { this.brain = brain; this.on = false; this.write = true; this.style = 'auto'; this.crew = false; this.pen = false; this.mood = undefined; this.cache = new Map(); this.s = null; this.count = {}; this.lines = {}; this.rig = null; this.wrote = {}; this.ramps = []; this.loop = {}; this.rigKey = null; }
  active() { const b = this.brain; return this.on && b.mode !== 'manual' && !b.freezeAll; }
  h(key) { const b = this.brain; return hash01(`${b.seed}:${b.form === 'song' && b.song.song ? b.song.song.n : b.form === 'piece' ? `p${b.piece.n}` : b.intel && b.intel.act ? b.intel.act.n : 0}:${key}`); }
  pick(list, key) { return list[Math.min(list.length - 1, Math.floor(this.h(key) * list.length))]; }
  held(id) { return this.brain.composer.humanHeld(id); }
  can(id) { const b = this.brain; return b.agents[id].enabled && b.canModify(id) && !this.held(id); }

  // ---------------------------------------------------------------- MELODY: WRITTEN — phrases instead of one-bar loops (writer.js)
  writes() { return this.on && this.write; }
  who(n, genre) { if (!(this.pen && this.write && genre === 'electro')) return null; const S = this.brain.song; const bpm = S && S.home && S.home.bpm; return bpm ? companion(this.brain.seed, n, this.mood, bpm, S.song && S.song.n < n ? S.song.character : null) : characterOf(this.brain.seed, n, this.mood); } // SONGWRITER: the character of song n
  harmony(n, genre, key) { const b = this.brain; const c = this.who(n, genre); if (c) return songHarmony(c, `${b.seed}:${n}`, key.root, b.macros.harmony); return writeHarmony(`${b.seed}:${n}`, genre, key.root, b.macros.harmony); }
  human(id) { const b = this.brain; const a = b.agents[id]; if ((a.ownUntil || 0) > b.bar) return true; const m = a.motifId && b.memory.getMotif(a.motifId); return !!m && ['user', 'learned', 'user-derived'].includes(m.origin); } // your idea is played as you wrote it
  // the whole phrase of a voice in this part: c = its letter in the score, solo = the main voice is silent in this block
  phrase(id, solo = false) {
    const b = this.brain; const s = this.s; if (s.song) return this.songPhrase(id); const part = ['VERSE', 'BRIDGE'].includes(s.part) ? s.part : 'CHORUS'; const seedKey = `${b.seed}:${s.N}`; const chords = phraseChords(b.prog); const degs = chords.map((c) => c.deg);
    const ck = [seedKey, s.genre, part, id, s.M, s.C, solo, b.key.root, b.key.mode, degs.join(), chords.map((c) => +!!c.seventh).join('')].join('|'); if (this.cache.has(ck)) return this.cache.get(ck);
    const o = { seedKey, genre: s.genre, part, id, key: { ...b.key }, chords }; let bars = null; const L = chords.length;
    if (id === 'bass') bars = chords.map((c, i) => bassBar(o, i, c, chords[(i + 1) % L], s.M === 'bass'));
    else if (id === 'atmos') bars = voicings(b.key, chords, ...RANGES.atmos).map((v) => v.map((n) => ({ s: 0, n, l: 16, v: 0.45 })));
    else if (id === s.M) bars = lead(o);
    else { const own = !this.brain.agents[s.M] || s.M === 'noise' || s.M === 'bass'; const first = own ? chords.map(() => []) : this.phrase(s.M).bars; bars = solo && id !== 'stab' && s.M !== 'stab' && !own ? handTo(id, first) : solo || (own && id === 'stab') ? lead(o) : answer(o, s.M === 'bass' ? this.phrase('bass').bars : first); }
    const p = { id, key: { ...b.key }, degs, bars }; if (this.cache.size > 80) this.cache.clear(); this.cache.set(ck, p); return p;
  }
  // SONGWRITER: what this voice plays in this part of the song. A song says something for sixteen bars, not for one
  songPhrase(id) {
    const b = this.brain; const s = this.s; const song = b.song.song; const own = phraseChords(b.prog); const L = Math.max(4, Math.min(16, s.len)); const role = id === 'bass' ? 'B' : id === 'atmos' ? 'P' : id === s.M ? 'M' : id === s.A ? 'A' : 'C'; const chords = Array.from({ length: L }, (_, i) => own[i % own.length]);
    const key = { ...b.key }; const ck = ['song', b.seed, s.N, s.song, s.part, s.occ, s.last, id, role, s.M, L, key.root, key.mode, chords.map((c) => c.deg).join()].join('|'); if (this.cache.has(ck)) return this.cache.get(ck);
    const bars = play({ name: s.song, seedKey: `${b.seed}:${s.N}`, key, chords, hookChords: phraseChords(song.progs.CHORUS), part: s.part, occ: s.occ, last: s.last, id, role, M: s.M, L }); const p = { id, key, degs: chords.map((c) => c.deg), bars }; if (this.cache.size > 80) this.cache.clear(); this.cache.set(ck, p); return p;
  }
  say(p) { return p.bars.map((x) => [...new Set(x.map((n) => n.s))].map((q) => midiToName(x.find((n) => n.s === q).n)).join(' ') || '…').join(' | '); }
  // the bar of a phrase that sounds now, over the chord that sounds now
  barOf(p, i, ctx) { const k = i % p.bars.length; return retune(p.bars[k], p.key, p.degs[k], ctx.key, ctx.chord.deg).map((n) => ({ ...n })); }
  touchKick(n, by, ctx) { // the kick owns its attack; slap and reverse keep their own way of playing
    const a = this.brain.agents.bass; const voice = a.voice || 'normal'; const kicks = (by.kick || []).map((x) => x.s).sort((x, y) => x - y); const long = a.env === 'long' || a.env === 'free' || (this.s && this.s.genre === 'downtempo');
    return n.map((x, i) => { let { s, l } = x; const nk = kicks.find((k) => k > s + 0.01); if (kicks.includes(s)) { s += 0.12; l -= 0.12; } if (voice === 'slap') l = Math.min(l, 1.2); if (voice === 'reverse') l = Math.min(nk ?? 16, n[i + 1] ? n[i + 1].s : 16) - s - 0.08; else if (nk !== undefined && !long) l = Math.min(l, nk - s - 0.08); return { ...x, s, l: Math.max(0.35, l), ...(voice === 'normal' ? {} : { x: voice === 'slap' ? 1 : 2 }) }; });
  }
  // writes the final notes of the written voices into the bar; returns who they are. Works also when the brain is stopped (MANUAL, FREEZE): the phrase goes on
  compose(by, ctx, v = null, bis = ctx.barInSection) {
    const b = this.brain; const done = new Set(); if (!this.writes()) return done; const s = this.s; const w = {};
    for (const id of ['bass', 'acid', 'riff', 'stab', 'lead', 'atmos']) {
      const a = b.agents[id]; if (!by[id] || !a.enabled || !a.level) continue; const mine = v && v[id] && !this.held(id);
      if (mine && !this.human(id)) { const solo = id === s.C && !v[s.M]; a.phrase = this.crew && !s.song ? this.grow(this.phrase(id, solo), id, bis) : this.phrase(id, solo); }
      else if (mine) a.phrase = null; else if (!a.phrase) continue;
      if (!a.phrase) continue; const i = mine && !s.song && s.part === 'PRE' && id === s.M && !['bass', 'stab'].includes(id) ? bis % 2 : bis; /* before the chorus only the head of its tune, again and again */
      const loop = id === 'atmos' ? 0 : turn(b, 'repetition'); let n = this.barOf(a.phrase, loop > 0.7 ? i % 1 : loop > 0.2 ? i % 2 : i, ctx); /* REPETITION up: one or two bars of the phrase, hypnotic */ if (this.crew && id !== 'atmos' && id !== 'bass') n = swell(n, i, a.phrase.bars.length);
      if (id === 'atmos') { const len = by.atmos.length ? by.atmos[0].l : 0; a.now = toPattern(n, ctx.key, ctx.chord.deg, a.oct, true); if (len) by.atmos = n.map((x) => ({ ...x, l: len, v: by.atmos[0].v, ...(by.atmos[0].a ? { a: 1 } : {}) })); continue; }
      a.now = toPattern(n, ctx.key, ctx.chord.deg, a.oct + (id === 'lead' ? 1 : 0), id === 'stab'); if (id === 'bass') n = this.touchKick(n, by, ctx); w[id] = n; done.add(id);
    }
    if (b.form === 'song' && ctx.section && v) b.song.feel(w, ctx); // half time, stop time and the end of the song shape the written phrases too
    for (const id of done) { const n = w[id].filter((x) => x.s < (ctx.flags.gap || 16)); by[id] = n; b.agents[id].publish(ctx, n); b.agents[id].lastNotes = n; }
    return done;
  }
  // a human is about to touch the notes: the pattern in the hands is the bar that is sounding; if it changes, the voice plays it as it is
  before() { if (!this.on) return null; const o = {}; const A = this.brain.agents; for (const id of ['bass', 'acid', 'riff', 'stab', 'lead']) if (A[id].phrase && A[id].now) { o[id] = { old: A[id].pattern, fp: fingerprint(A[id].now), motif: A[id].motifId }; A[id].pattern = JSON.parse(JSON.stringify(A[id].now)); } return o; }
  after(o, always = null) {
    const b = this.brain; const sec = b.director.section; for (const [id, x] of Object.entries(o || {})) { const a = b.agents[id];
      if (id === always || a.motifId !== x.motif || !a.pattern || fingerprint(a.pattern) !== x.fp) { a.phrase = null; a.ownUntil = sec ? sec.start + sec.len : b.bar + 16; } else a.pattern = x.old; }
  }

  // ---------------------------------------------------------------- a song is shaped by its genre (called while it is being written)
  genreWeights(w) { return Object.fromEntries(Object.entries(w).map(([k, v]) => [k, Math.sqrt(v)])); } // the taste of the personality still counts, but every genre gets its turn
  shape(genre, n) {
    const c = this.who(n, genre); if (c) return songForm(c, `${this.brain.seed}:${n}`, this.mood); const G = PROFILES[genre]; const k = `${this.brain.seed}:${n}:form`; const [name, parts] = G.forms[Math.floor(hash01(k) * G.forms.length)];
    const bpm = G.bpm ? Math.round(lerp(G.bpm[0], G.bpm[1], hash01(k + 'bpm'))) : null; return { name, parts, bpm };
  }
  feelFor(genre, part, feel) { if (this.pen && this.write && genre === 'electro') return part === 'OUTRO' ? 'outro' : 'straight'; // half time and stop time only where the genre speaks that language
    if (feel === 'half' && ['VERSE', 'INTRO'].includes(part) && !['garage', 'breaks', 'downtempo'].includes(genre)) return 'straight';
    if (feel === 'stop' && ['techno', 'acid', 'downtempo'].includes(genre)) return 'straight';
    return feel;
  }

  // ---------------------------------------------------------------- the score of a section
  section(sec) {
    const b = this.brain; const A = b.agents; const plan = b.composer.plan; if (!plan) return;
    const song = b.form === 'song' && b.song.song; const act = b.intel.act ? b.intel.act.n : 0; const N = song ? `s${song.n}` : `a${act}`;
    let genre = sec.genre;
    if (this.style === 'electro') genre = 'electro'; else if (!genre || !PROFILES[genre] || (genre === 'electro' && !song)) { const w = Object.entries(this.genreWeights(GENRE_W[b.P.dominant] || GENRE_W.destroyer)); const tot = w.reduce((t, x) => t + x[1], 0); let r = (song ? this.h('genre') : hash01(`${b.seed}:1:genre`)) * tot; /* FLOW is one long piece: one genre */ genre = w[0][0]; for (const [k, v] of w) { r -= v; if (r <= 0) { genre = k; break; } } }
    const part = sec.part || ROLE[sec.type] || 'VERSE'; const G = PROFILES[genre];
    if (this.count.N !== N) { this.count = { N }; this.lines = {}; } const occ = this.count[part] || 0; this.count[part] = occ + 1;
    this.newRig(N, genre, song);
    // who leads, who answers
    const en = (id) => A[id] && A[id].enabled;
    let M = plan.protagonist; if (!en(M) || !(MEL.includes(M) || M === 'noise')) M = MEL.find(en) || 'bass';
    if (song && ['PRE', 'BRIDGE', 'OUTRO', 'INTRO'].includes(part) && !sec.fgHint) { const x = part === 'BRIDGE' ? (song.verse === 'bass' ? song.hook : song.verse) : song.hook; if (en(x)) M = x; } // these parts talk about the ideas of the song, not about new ones
    const sup = G.support.filter((id) => en(id) && id !== M).concat(!b.noiseOff() && en('noise') && M !== 'noise' ? ['noise'] : []);
    const C = sup.length ? sup[Math.floor(this.h('second') * Math.min(2, sup.length))] : null;
    // the blocks: the second verse is not the first one, the last chorus is the full one
    const Q = genre === 'acid' && !['acid', 'bass'].includes(M) ? PROFILES.techno : G;
    let table = Q[part] || Q.VERSE; if (b.bar < 4) { const beat = table.filter((r) => /[KHS]/i.test(r[0])); if (beat.length) table = beat; } /* the very first bars are heard at once: they start with a beat, not with a lone bass or a distant pad */ const shapeN = (Math.floor(this.h(`blocks:${part}`) * table.length) + occ) % table.length; const states = table[shapeN];
    // SONGWRITER: the theme belongs to one voice for the whole song; the others know what to do around it
    const dna = song && song.character && genre === 'electro' && this.pen && this.writes() ? song.character : null; let A2 = null, C2 = C; const last = !!dna && part === 'CHORUS' && !song.parts.slice(sec.partIdx + 1).some((p) => p.part === 'CHORUS');
    if (dna) { const hook = en(song.hook) ? song.hook : MEL.find((x) => x !== 'bass' && en(x)) || 'bass'; if (part !== 'VERSE') M = hook; else M = song.verse === 'bass' && en('bass') ? 'bass' : hook; C2 = M === 'bass' && hook !== 'bass' ? hook : ['lead', 'riff', 'acid'].find((x) => x !== M && x !== hook && en(x)) || null; A2 = [M, C2].includes('stab') || !en('stab') ? null : 'stab'; }
    const nb = Math.max(1, Math.ceil(sec.len / 4)); const blocks = [];
    for (let i = 0; i < nb; i++) blocks.push(states[Math.min(states.length - 1, nb < states.length && part !== 'INTRO' ? Math.round((i * (states.length - 1)) / Math.max(1, nb - 1)) : Math.floor((i * states.length) / nb))]);
    if (dna) blocks.splice(0, nb, ...arrangement(part, { occ, last, bassLeads: M === 'bass', len: sec.len, name: dna, first: b.bar < 4, key: `${b.seed}:${N}` }));
    if (sec.isolated) blocks.fill('M');
    for (let i = 0; i < nb; i++) { // a voice alone says its whole sentence; stop time without a kick needs something that rings in the stops
      if (blocks[i] === 'm') blocks[i] = 'M'; if (sec.feel === 'stop' && !/[KP]/i.test(blocks[i]) && en('atmos')) blocks[i] += 'P';
    }
    if (genre === 'electro' && M === 'bass') for (let i = 0; i < nb; i++) if (/m/i.test(blocks[i])) { blocks[i] = blocks[i].replace(/m/gi, ''); if (!/b/i.test(blocks[i])) blocks[i] += 'B'; } /* the bass is the singer: it is there from the first bar, not only when its turn comes */
    // the rests: one at the end of every second block, and a real breath before the chorus
    const next = b.director.queue[0]; const nextPart = next ? next.part || ROLE[next.type] : null; const rests = {};
    for (let i = 1; i < nb - 1; i += 2) { const k = this.pick(G.rests, `rest:${sec.start}:${i}`); if (k !== 'none') rests[(i + 1) * 4 - 1] = k; }
    if (nextPart === 'CHORUS') rests[sec.len - 1] = this.pick(G.breath, `breath:${occ}`); else if (part !== 'OUTRO' && part !== 'INTRO') { const k = this.pick(G.rests, `end:${sec.start}`); if (k !== 'none') rests[sec.len - 1] = k; }
    const sings = part === 'CHORUS';
    const mask = { M: this.pick(sings ? G.sing : G.main, `mask:${part}`), B: this.pick(G.bass, `bass:${part}`) }; mask.C = [...mask.M].map((x) => (x === '1' ? '0' : '1')).join(''); if (!mask.C.includes('1')) mask.C = '00010001';
    if (dna) { mask.M = mask.B = mask.C = '11111111'; for (const k of Object.keys(rests)) if (+k !== sec.len - 1) delete rests[k]; if (nextPart !== 'CHORUS') delete rests[sec.len - 1]; else rests[sec.len - 1] = this.h(`breath:${occ}`) < 0.5 ? 'half' : 'beat4'; if (CHARACTERS[dna].dark && ['VERSE', 'CHORUS'].includes(part) && sec.len > 8 && this.h(`hole:${part}`) < 0.35) rests[this.pick([4, 6, 8], `hole:${part}:at`)] = this.pick(['half', 'beat4'], `hole:${part}:how`); /* in the dark the floor can go away where nobody expects it */ } /* the sentence has its own rests */
    this.s = { id: sec.id, start: sec.start, len: sec.len, genre, part, occ, M, C: C2, blocks, rests, mask, N, ...(dna ? { song: dna, A: A2, last } : {}) };
    this.loop = {}; sec.pending = [];
    Object.assign(plan, { open: false, protagonist: M, supporters: C2 ? [C2] : [], timeline: [], spaces: [], carpet: true, foundation: blocks.some((x) => /b/i.test(x)) });
    if (sec.orch) sec.orch.fg = [M]; b.composer.lastProtagonist = M;
    this.material(sec, song, G);
    b.say('plan', `GOVERNOR · ${GENRES[genre].label} · ${part}${occ ? ` ${occ + 1}` : ''}: ${blocks.map((x) => this.spell(x)).join(' → ')}`);
    if (this.writes()) for (const id of new Set([M, C2])) if (id && RANGES[id] && this.can(id) && !this.human(id) && blocks.some((x) => (id === M ? /m/i : /c/i).test(x))) b.say('song', `WRITTEN · ${part.toLowerCase()} ${id === M ? 'tune' : 'answer'} for ${A[id].name}: ${this.say(this.phrase(id))}`);
    this.knobs(sec, G, part);
  }
  padLift() { const s = this.s; if (!s || !this.active()) return 0; const on = [...this.brain.composer.plan.allowed].filter((x) => x !== 'atmos').length; return on === 0 ? 7 : on === 1 ? 4 : 0; } // dB: with little around it the pad is the scene, not a carpet
  spell(x) { return [...x].map((c) => { const id = this.agentOf(c); return id ? this.brain.agents[id].name : null; }).filter(Boolean).join('+') || 'silence'; }
  agentOf(c) { const u = c.toUpperCase(); const s = this.s; return DRUM_OF[u] || (u === 'B' ? 'bass' : u === 'P' ? 'atmos' : u === 'M' ? s.M : u === 'C' ? s.C : u === 'A' ? s.A || null : null); }

  // the ideas of a part stay the ideas of that part: bass line and second voice come back with it
  material(sec, song, G) {
    const b = this.brain; const A = b.agents; const s = this.s; const end = sec.start + sec.len; const rng = b.rng; const style = GENRES[s.genre];
    const family = ['VERSE', 'CHORUS', 'BRIDGE'].includes(s.part) ? s.part : s.part === 'PRE' ? 'VERSE' : 'CHORUS'; const mem = (this.lines[family] = this.lines[family] || {});
    if (!song) for (const [id, st] of [['kick', style.kick], ['snare', style.snare], ['hat', style.hat]]) if (this.can(id) && A[id].style !== st) { A[id].planHoldUntil = 0; A[id].ensurePattern(rng, b.contextForBar(), b, st); A[id].style = st; }
    if (this.can('bass')) { const v = A.bass.voice; if (v && v !== 'normal' && !style.bass.includes(v)) A.bass.voice = 'normal'; } // a slap bass is not a techno bass
    if (s.genre === 'electro' && this.can('bass')) { A.bass.voice = this.h('slap') < (s.song ? CHARACTERS[s.song].slap : 0.8) ? 'slap' : 'normal'; A.bass.env = s.song && CHARACTERS[s.song].long ? 'long' : 'tight'; }
    for (const id of new Set(['bass', s.M, s.C, 'atmos'].filter(Boolean))) {
      const a = A[id]; if (!this.can(id)) continue;
      const songOwns = song && song.motifs[s.part] && song.motifs[s.part].agent === id; const old = mem[id] && b.memory.getMotif(mem[id]);
      if (!songOwns && old && a.motifId !== old.id) { a.planHoldUntil = 0; if (id === 'riff') b.riffHold = null; a.setPattern(old.pattern, old.id, b, `the ${s.part.toLowerCase()} idea`); }
      else if (!songOwns && !old && id === 'bass') { // a bass line in the language of the genre
        const st = family === 'CHORUS' ? style.bass[0] : this.pick(style.bass, `line:${family}`); const p = a.generate(rng, b.contextForBar(), st);
        if (p) { a.planHoldUntil = 0; const m = b.memory.addMotif({ kind: a.motifKind(), agent: id, pattern: p, bar: b.bar }); if (a.setPattern(p, m.id, b, `${style.label} bass`)) a.style = st; }
      }
      if (!a.pattern) a.ensurePattern(rng, b.contextForBar(), b);
      if (a.motifId) { mem[id] = a.motifId; const m = b.memory.getMotif(a.motifId); if (m) m.protected = true; }
      a.planHoldUntil = end;
    }
  }

  // ---------------------------------------------------------------- every bar: exactly who is on, and nobody else
  blockAt(bis) { const s = this.s; return s.blocks[Math.min(s.blocks.length - 1, Math.floor(bis / 4))]; }
  voices(bis) {
    const b = this.brain; const s = this.s; const G = PROFILES[s.genre]; const out = {};
    let x = this.blockAt(bis); if (s.M === 'bass' && s.genre !== 'electro') x = x.replace(/[bB]/g, '');
    // the DENSITY knob: down takes voices away, up lets one more in
    const d = b.macros.density - b.P.density; const cap = Math.max(1, (s.song ? 7 : G.voices[s.part] || 4) + Math.round(d * 5)); const drop = ['C', 'P', 'A', 'h', 's', 'S', 'H', 'm', 'b', 'B', 'k', 'K'];
    if (d > 0.12 && ['VERSE', 'CHORUS'].includes(s.part)) for (const c of ['P', 'C']) if (x.length < cap && !x.toUpperCase().includes(c)) x += c;
    if (d < -0.12 || x.length > cap) for (const c of drop) if (x.length > cap) x = x.replace(c, '');
    for (const c of x) { const id = this.agentOf(c); if (id && b.agents[id].enabled) out[id] = c; }
    return out;
  }
  bar() {
    const b = this.brain; const sec = b.director.section; if (!sec) return; if (!this.s || this.s.id !== sec.id) this.section(sec); if (!this.s) return;
    const bis = b.bar - sec.start; const v = this.voices(bis); const A = b.agents; const plan = b.composer.plan; const was = plan.allowed;
    plan.allowed = new Set(Object.keys(v)); plan.protagonist = this.s.M;
    for (const id of ALL) {
      if (!b.canModify(id) || this.held(id)) continue; const a = A[id];
      if (!v[id]) { a.level = 0; continue; }
      a.level = id === this.s.M || DRUM_OF[v[id].toUpperCase()] || plan.allowed.size === 1 ? 2 : 1;
      if (!a.pattern) a.ensurePattern(b.rng, b.contextForBar(), b); if (id === 'noise' && a.role !== 'replace') a.role = id === this.s.M ? 'replace' : 'perc';
      if (id === 'atmos') a.carpet = true;
    }
    if (bis > 0 && bis % 4 === 0 && was) { const inn = [...plan.allowed].filter((x) => !was.has(x)), out = [...was].filter((x) => !plan.allowed.has(x) && x !== 'fx'); if (inn.length || out.length) b.say('arrange', [out.length ? `${out.map((x) => A[x].name).join(', ')} out` : '', inn.length ? `${inn.map((x) => A[x].name).join(', ')} in` : ''].filter(Boolean).join(' · ')); }
    const rest = this.s.rests[bis]; if (rest) b.say('space', `REST: ${REST_SAY[rest]}`);
  }

  // ---------------------------------------------------------------- FRENCH ELECTRO: the cut. The machine samples itself: a slice of the bar comes back, or the whole mix sticks
  cutAt(bis) { const s = this.s; if (s.genre !== 'electro' || !['VERSE', 'CHORUS', 'PRE'].includes(s.part) || bis % 2 === 0 || s.rests[bis] || (s.song && (bis % 8 !== 7 || !(CHARACTERS[s.song].cut || s.occ)))) return null; return this.pick(bis % 4 === 3 ? ['slice', 'stick', 'half', 'roll'] : [null, null, 'half', 'slice'], `cut:${s.part}:${bis % 8}`); } // same place, same cut: it is part of the riff
  cut(by, ctx, bis) {
    const b = this.brain; const how = this.cutAt(bis); if (!how || b.mode === 'chaos' || turn(b, 'chaos') < -0.4) return; /* CHAOS down: nobody cuts the bar */ if (how === 'stick') { if (!ctx.rerender) b.pendingAuto.push({ s: 12, key: 'fx.stutter', to: 2, dur: 0 }, { s: 15.95, key: 'fx.stutter', to: 0, dur: 0 }); return; }
    const copy = (n, from, len, to) => n.filter((x) => x.s >= from && x.s < from + len).map((x) => ({ ...x, s: x.s - from + to, l: Math.min(x.l || 1, len - (x.s - from)) }));
    for (const id of ['bass', 'riff', 'stab', 'lead', 'acid']) { const n = by[id]; if (!n || !n.length || this.held(id) || this.human(id)) continue;
      const head = n.filter((x) => x.s < (how === 'half' ? 8 : how === 'roll' ? 12 : 8)).map((x) => ({ ...x, l: Math.min(x.l || 1, (how === 'roll' ? 12 : 8) - x.s) })); const out = how === 'half' ? [...head, ...copy(n, 0, 8, 8)] : how === 'slice' ? [...head, ...[8, 11, 14].flatMap((t) => copy(n, 0, Math.min(3, 16 - t), t))] : [...head, ...[12, 13, 14, 15].flatMap((t) => copy(n, 0, 1, t))];
      by[id] = out; b.agents[id].lastNotes = out; }
  }
  // the sounds of this style: whatever preset comes out, the bass bites, the riff is torn and short, the kick is dry
  dress(ids) {
    const b = this.brain; if (!this.on || this.style !== 'electro' || !this.rigKey) return; const W = { bass: { drive: [0.6, 0.9], env: [0.45, 0.7], decay: [0.25, 0.45], cutoff: [0.34, 0.5], sub: [0.45, 0.7], model: [0, 1] }, riff: { drive: [0.45, 0.8], cutoff: [0.45, 0.7], release: [0.05, 0.25], attack: [0, 0.02] }, stab: { cutoff: [0.5, 0.75], decay: [0.3, 0.6] }, kick: { decay: [0.3, 0.45], drive: [0.3, 0.55] }, snare: { decay: [0.25, 0.45] } };
    for (const id of ids) for (const [k, [lo, hi]] of Object.entries(W[id] || {})) { if (b.agents[id].timbre[k] === undefined || b.bar - (b.userTouched[`snd.${id}`] ?? -999) < HOLD_BARS) continue; if (this.brain.mySounds.some((x) => x.id === b.agents[id].preset)) continue; b.setTimbre(id, k, r3(lerp(lo, hi, this.h(`dress:${id}:${k}`)))); }
  }

  // ---------------------------------------------------------------- CREW: musicians who know the genre (crew.js, develop.js)
  finale() { const b = this.brain; const s = this.s; const song = b.form === 'song' && b.song.song; const sec = b.director.section; return !!song && s.part === 'CHORUS' && s.occ > 0 && sec.partIdx !== undefined && !song.parts.slice(sec.partIdx + 1).some((p) => p.part === 'CHORUS'); } // the last chorus of the song
  // an idea that comes back is developed: the first time it is stated as it was written, then its second half changes, and the last chorus sings in two voices
  grow(p, id, bis) {
    const s = this.s; const evo = turn(this.brain, 'evolution'); if (evo < -0.4) return p; /* EVOLUTION down: the idea comes back as it was written; up: it changes from the first time, and more */ const more = evo > 0.7 ? 2 : evo > 0.3 ? 1 : 0; const again = s.occ * 2 + (bis >= Math.max(8, p.bars.length) ? 1 : 0) + more; const two = this.finale() && bis >= s.len / 2 && ['riff', 'lead'].includes(id) && id === s.M; if (!again || id === 'atmos' || !['VERSE', 'CHORUS', 'BRIDGE'].includes(s.part)) return p;
    const ck = `grow|${this.brain.seed}|${s.N}|${s.genre}|${s.part}|${id}|${s.M}|${s.C}|${again}|${two}|${JSON.stringify(p.bars)}`; if (this.cache.has(ck)) return this.cache.get(ck);
    const [lo, hi] = RANGES[id] || RANGES.riff; let bars = vary(p.bars, { key: p.key, chords: p.degs.map((deg) => ({ deg })), lo, hi, seed: `${this.brain.seed}:${s.N}:${s.part}:${id}:${again}`, depth: id === 'bass' ? 1 : Math.min(3, 1 + s.occ + more), tune: id !== 'stab', ...(id === 'bass' ? { ops: ['pickup', 'breath'] } : {}) }); if (two) bars = bars.map((b) => thirds(b, p.key, lo, hi + 7));
    const q = { ...p, bars }; if (this.cache.size > 80) this.cache.clear(); this.cache.set(ck, q); return q;
  }
  // the drums are written like everything else. Your own beat, a locked drum, a roll or a fill you asked for are left alone
  drummer(by, ctx, bis, rest) {
    const done = new Set(); if (!this.crew || !this.writes()) return done; const b = this.brain; const s = this.s; const f = ctx.flags; const early = s.song && s.part !== 'PRE' && ctx.section.type !== 'BUILD' && bis < s.len - 2; /* SONGWRITER: in a verse or a chorus the drummer rolls only into the next part, not over the tune. A build you asked for stays */ if (((f.kickRoll || f.snareRoll) && !early) || b.mode === 'chaos' || !['INTRO', 'VERSE', 'CHORUS', 'BRIDGE', 'OUTRO'].includes(s.part) || !['straight', 'outro', undefined].includes(ctx.section.feel) || (b.agents.noise.role === 'replace' && b.agents.noise.playing)) return done;
    const thin = b.snr === 'on'; const bar = drumBar({ seedKey: `${b.seed}:${s.N}`, genre: s.song ? CHARACTERS[s.song].kit[s.part === 'CHORUS' ? 'CHORUS' : 'VERSE'] : s.genre, part: s.part, occ: s.occ, bis, len: s.len, rest: !!rest, last: this.finale(), fill: !!f.fill }); const left = ctx.section.feel === 'outro' ? s.len - bis : 99; const stop = Math.min(f.gap || 16, f.dropBeat ? 12 : 16, left === 1 ? 1 : 16); if (left <= 4) { bar.snare = []; bar.hat = []; } /* the song still thins out and ends */ if (!bar) return done;
    if (thin) { bar.snare = bar.snare.filter((n) => n.v > 0.5 && !(s.part === 'VERSE' && !s.occ && bis < 4 && n.s < 8)); if (bar.snare.length > 3) bar.snare = bar.snare.filter((n, i, l) => !i || n.s - l[i - 1].s > 1 || i === l.length - 1); } /* SNARE: DRUM = no little hits in between, a first verse that waits, fills you can count */
    for (const id of ['kick', 'snare', 'hat']) { if (!by[id] || !by[id].length && !this.voices(bis)[id] || !this.can(id) || this.human(id)) continue; by[id] = bar[id].filter((n) => n.s < stop).map((n) => ({ ...n })); done.add(id); } return done;
  }
  tutti(bis) { const s = this.s; if (s.song && (!s.occ || !['stomp', 'slapfunk', 'cutup', 'anthem'].includes(s.song))) return false; return s.part === 'CHORUS' && bis % 8 === 3 && bis !== s.len - 1; } // once per phrase, always in the same place
  hit(by, ctx) {
    const b = this.brain; const at = this.writes() && b.mode !== 'chaos' && accents({ genre: this.s.genre, seedKey: `${b.seed}:${this.s.N}` }); if (!at) return; const mine = {}; for (const id of ['kick', 'snare', 'hat', 'bass', 'riff', 'stab', 'lead']) if (by[id] && by[id].length && this.can(id) && !this.human(id)) mine[id] = by[id]; if (Object.keys(mine).filter((x) => !DRUM_OF[x[0].toUpperCase()]).length < 2) return;
    together(mine, at); for (const id of Object.keys(mine)) { by[id] = mine[id]; b.agents[id].lastNotes = mine[id]; } if (!ctx.rerender) b.say('arrange', 'TOGETHER: everybody on the same accents');
  }

  // ---------------------------------------------------------------- the last word on the notes
  gate(by, ctx) {
    const b = this.brain; const s = this.s; if (!s || !ctx.section || ctx.section.id !== s.id) return; const A = b.agents;
    if (b.snr === 'on' && by.snare && by.snare.length > 8 && this.can('snare') && !this.human('snare')) { const seen = new Set(); by.snare = by.snare.filter((n) => { const k = Math.floor(n.s / 2); if (seen.has(k)) return false; seen.add(k); return true; }); } /* SNARE: DRUM = a roll is eight strokes, not a machine gun */
    const bis = ctx.barInSection; const v = this.voices(bis); const f = ctx.flags; const special = f.fill || f.gap || f.kickRoll || f.snareRoll || f.dropBeat || f.impact;
    const rest = RESTS[s.rests[bis]] || null; const half = (bis % 4) * 2; const alone = Object.keys(v).length === 1;
    const written = this.compose(by, ctx, v, bis); const drummer = this.drummer(by, ctx, bis, rest);
    if (v.atmos && by.atmos && !this.held('atmos')) by.atmos = this.pad(by.atmos, ctx, bis);
    for (const id of ALL) {
      if (!by[id] || this.held(id)) continue; const c = v[id]; if (!c) { by[id] = []; continue; }
      let n = by[id];
      if (!special && b.mode !== 'chaos' && A[id].pattern && id !== 'atmos' && !written.has(id) && !drummer.has(id)) { // a groove is a loop
        const key = [id, c, bis % 4, ctx.chord.deg, ctx.chord.seventh ? 1 : 0, fingerprint(A[id].pattern), A[id].relation, id === 'snare' && s.part === 'PRE' ? bis : ''].join('|');
        if (this.loop[key]) n = this.loop[key].map((x) => ({ ...x })); else this.loop[key] = n.filter((x) => x.n !== 49 || id !== 'hat').map((x) => ({ ...x }));
      }
      if (c === 'k') n = n.filter((x) => x.s % 8 < 1); if (c === 'b') n = n.filter((x) => x.s < 8);
      if (c === 'h') { const o = n.filter((x) => x.s % 4 === 2 || x.n === 49); n = o.length ? o : n.filter((x) => x.s % 2 === 0); }
      const role = id === s.M ? (id === 'bass' ? 'B' : 'M') : id === s.C ? 'C' : id === 'bass' ? 'B' : null;
      const m = role && !alone && (c === 'm' ? '11110000' : written.has(id) && role !== 'B' ? null : s.mask[role]); /* a written phrase has its own rests */ if (m) n = this.window(n, (st) => m[half + (st < 8 ? 0 : 1)] === '1');
      if (rest && (rest.off === 'all' ? !(id === 'atmos' && rest.from >= 12) : rest.off.includes(id === 'bass' ? 'B' : { kick: 'K', snare: 'S', hat: 'H' }[id] || '-'))) n = this.window(n, (st) => st < rest.from);
      if (alone && id === 'atmos') n = n.map((x) => ({ ...x, v: Math.max(x.v, 0.72) })); // a pad on its own is the front, not a carpet
      by[id] = n; A[id].lastNotes = n;
    }
    if (this.crew && this.tutti(bis) && !rest && !f.fill && !f.gap) this.hit(by, ctx); else if (!special) this.cut(by, ctx, bis);
    // silence is written, never an accident: a bar where nothing starts and nothing rings gets the pad
    const now = ctx.bar * 16; const notes = ALL.flatMap((id) => by[id] || []);
    if (!notes.length && !rest && !f.gap && (this.ring || 0) <= now + 2 && A.atmos.enabled && !this.held('atmos') && b.canModify('atmos')) { by.atmos = this.chord(ctx, 16); A.atmos.lastNotes = by.atmos; b.composer.plan.allowed.add('atmos'); A.atmos.level = 1; }
    if (!ctx.rerender) for (const id of ALL) for (const n of by[id] || []) this.ring = Math.max((this.ring || 0) > now + 80 ? 0 : this.ring || 0, now + n.s + (n.l || 1));
  }
  chord(ctx, l) { if (this.writes() && this.s) { const p = this.phrase('atmos'); const k = ctx.barInSection % p.bars.length; const v = p.degs[k] === ctx.chord.deg ? p.bars[k].map((n) => n.n) : voicing(ctx.key, ctx.chord, p.bars[k].map((n) => n.n), ...RANGES.atmos); return v.map((n) => ({ s: 0, n, v: 0.45, l })); }
    return (ctx.chord.seventh ? [0, 2, 4, 6] : [0, 2, 4, 7]).map((t) => ({ s: 0, n: degreeToMidi(ctx.key, ctx.chord.deg + t, this.brain.agents.atmos.oct), v: 0.45, l })); }
  // the pad enters with its block (not only when the chord changes) and leaves with it, or with the silence that follows
  pad(notes, ctx, bis) {
    const s = this.s; let left = 16; let until = s.len;
    for (let k = bis; k < s.len; k++) { const r = RESTS[s.rests[k]]; if (r && r.off === 'all' && r.from < 12) { until = k + r.from / 16; break; } if (k > bis && !this.voices(k).atmos) { until = k; break; } }
    left = (until - bis) * 16; if (left <= 0) return [];
    if (!notes.length && (bis === 0 || !this.voices(bis - 1).atmos || RESTS[s.rests[bis - 1]]?.off === 'all')) { let len = 16; for (let k = 1; k < 8 && ctx.chordAt(k).deg === ctx.chord.deg; k++) len += 16; notes = this.chord(ctx, Math.min(len, 64)); }
    return notes.map((n) => (n.s + n.l > left ? { ...n, l: Math.max(1, left - n.s) } : n));
  }
  // keep the notes that start where the voice may speak, and let none of them ring into its rest
  window(notes, open) { return notes.filter((n) => open(n.s)).map((n) => { if (n.s % 16 >= 8 || open(8)) { return !open(12) && n.s < 12 && n.s + (n.l || 1) > 12 ? { ...n, l: 12 - n.s } : n; } return n.s + (n.l || 1) > 8 ? { ...n, l: 8 - n.s } : n; }); }

  // ---------------------------------------------------------------- KNOBS: the rig of the song
  mine(key, value, base) { return key in this.wrote ? Math.abs(this.wrote[key] - value) < 0.0015 : base === undefined || Math.abs(base - value) < 0.0015; } // not what the governor wrote → a human moved it
  dirtFactor() { return this.brain.userTouched.mixMode === undefined; } // a mix behaviour chosen by the human is respected as it is
  newRig(N, genre, song) {
    const b = this.brain; if (this.rigKey === N) return; const first = !this.rigKey; this.rigKey = N;
    const G = PROFILES[genre]; const u = (k, lo, hi) => r3(lerp(lo, hi, this.h(`rig:${k}`)));
    const wild = { noise: 1.6, industrial: 1.4 }[b.P.dominant] || 1;
    const rig = { genre, sound: { distortion: r3(clamp(u('dist', 0.05, 0.4) * G.dirt * wild * 1.5)), saturation: r3(clamp(u('sat', 0.12, 0.42) * (0.6 + G.dirt * 0.6) * wild)), width: r3(clamp(G.width + u('width', -0.1, 0.12))), feedback: u('fb', 0.15, 0.5), resonance: u('res', 0.22, 0.5), pressure: genre === 'electro' ? u('press', 0.62, 0.8) : u('press', 0.36, 0.58), crush: 0 },
      hp: {}, lp: {}, tone: { subGain: u('sub', -1.2, 1.2), bassHarm: genre === 'electro' ? u('harm', 0.12, 0.35) : u('harm', -0.2, 0.15), mud: u('mud', -1.2, 0.8), formant: u('form', -0.25, 0.15), midMix: u('mid', -0.2, 0) }, reverbHp: Math.round(u('rvhp', 250, 520)), drive: r3(clamp(0.25 + G.dirt * 0.6 * wild, 0.2, 1)), dirt: clamp(G.dirt * wild) };
    const auto = b.pendingParams; const touched = b.userTouched;
    for (const id of ALL) {
      const wetD = ['kick', 'snare', 'bass'].includes(id) ? 0.6 : 1; const M = b.mixer[id];
      const want = { dly: r3(clamp(MIX.dly[id] * G.space.dly * u(`dly:${id}`, 0.45, 1.5) * wetD)), rev: r3(clamp(MIX.rev[id] * G.space.rev * u(`rev:${id}`, 0.45, 1.5) * wetD)), vol: r3(clamp(MIX.vol[id] * u(`vol:${id}`, 0.92, 1.07))), pan: ['kick', 'bass', 'snare'].includes(id) ? 0 : r3(u(`pan:${id}`, -0.32, 0.32)) };
      for (const [k, x] of Object.entries(want)) { const key = `mix.${id}.${k}`; const base = { dly: MIX.dly, rev: MIX.rev, vol: MIX.vol, pan: MIX.pan }[k][id] ?? 0; if (touched[key] !== undefined || !this.mine(key, M[k], base)) continue; M[k] = x; this.wrote[key] = x; }
      rig.hp[id] = MIX.hp[id] ? Math.round(MIX.hp[id] * u(`hp:${id}`, 0.8, 1.25)) : 0; rig.lp[id] = MIX.lp[id] ? Math.round(MIX.lp[id] * u(`lp:${id}`, 0.7, 1.2)) : 0;
    }
    this.rig = rig; if (song || !first) b.swing = touched.swing === undefined ? r3(clamp(G.swing + (b.rolled?.swing || 0), 0, 0.3)) : b.swing;
    for (const k of Object.keys(rig.sound)) this.knob(k, k === 'distortion' ? b.rolled?.distortion || 0 : k === 'crush' ? b.rolled ? b.sound.crush : 0 : rig.sound[k], 0, auto, true);
    if (!first) b.choosePalette(['kick', 'snare', 'hat', 'bass', 'riff', 'stab', 'lead', 'acid', 'atmos'], `${GENRES[genre].label}, a new song`); else this.dress(ALL); // a new song has its own sounds
    auto.push(...b.mixParams(), ...b.mixModeParams(), { key: 'm.reverbHp', value: rig.reverbHp });
    b.say('mix', `RIG of this ${song ? 'song' : 'act'}: ${GENRES[genre].label} · distortion ${Math.round(rig.sound.distortion * 100)} · warmth ${Math.round(rig.sound.saturation * 100)} · width ${Math.round(rig.sound.width * 100)} · echo ×${G.space.dly} · room ×${G.space.rev}`);
  }
  // what the brain sends to the engine (faders and mix behaviour), seen through the rig of the song
  eq(id, kind, value) { return this.on && this.rig && this.rig[kind][id] ? this.rig[kind][id] : value; }
  tone(list) {
    if (!this.on || !this.rig || !this.dirtFactor()) return list; const R = this.rig; const lim = { bassHarm: [0, 1], formant: [0, 1], midMix: [0.04, 1] };
    return list.map((p) => { const k = p.key.slice(2); if (k === 'masterDrive') return { ...p, value: r3(p.value * R.drive * 0.6) }; if (k === 'masterSat') return { ...p, value: r3(p.value * (0.45 + R.drive * 0.4)) }; if (k === 'drivemul') return { ...p, value: r3(p.value * (0.35 + R.drive * 0.5)) };
      if (k in R.tone) { const v = p.value + R.tone[k]; return { ...p, value: r3(lim[k] ? clamp(v, ...lim[k]) : v) }; } return p; });
  }

  // ---------------------------------------------------------------- KNOBS: moved on purpose, part by part (they turn on screen too)
  free(k) { const b = this.brain; if (b.bar - (b.userTouched[`m.${k}`] ?? -9999) < HOLD_BARS) return false; return !(['distortion', 'saturation', 'pressure', 'crush'].includes(k) && !this.dirtFactor()); }
  knob(k, to, bars, out, params = false) {
    const b = this.brain; if (!this.free(k)) return; to = r3(clamp(to)); const from = b.sound[k] ?? 0; this.ramps = this.ramps.filter((r) => r.k !== k);
    if (Math.abs(from - to) < 0.004) return;
    if (params) { b.sound[k] = to; out.push({ key: `m.${k}`, value: to }); return; }
    out.push({ s: 0, key: `m.${k}`, to, dur: Math.max(4, Math.round(bars * 16)) }); if (bars <= 1) b.sound[k] = to; else this.ramps.push({ k, from, to, start: b.bar, bars });
  }
  timbre(id, k, from, to, bars, out) {
    const b = this.brain; const T = b.agents[id].timbre; if (T[k] === undefined || b.designing === id || b.bar - (b.userTouched[`snd.${id}`] ?? -999) < HOLD_BARS) return;
    const key = `${id}.${k}`; const w = this.wrote[key]; const base = w && Math.abs(w.now - T[k]) < 0.0015 && w.preset === b.agents[id].preset ? w.base : T[k];
    const lim = (x) => r3(nearMine(b, id, k, clamp(x, 0.08, 0.95))); const a = lim(base + from), z = lim(base + to); this.ramps = this.ramps.filter((r) => r.key !== key);
    out.push({ s: 0, key, to: a, dur: 0 }, { s: 0, key, to: z, dur: Math.round(bars * 16) }); T[k] = a; this.wrote[key] = { base, now: a, preset: b.agents[id].preset }; this.ramps.push({ id, t: k, key, from: a, to: z, start: b.bar, bars });
  }
  knobs(sec, G, part) {
    const b = this.brain; const s = this.s; const K = PART_KNOBS[part] || PART_KNOBS.VERSE; const out = b.pendingAuto; const R = this.rig.sound; const bars = K.slow ? sec.len : 0.5; const moved = [];
    for (const k of KNOBS) { const [mul, add] = K[k]; const lift = k === 'distortion' && part === 'CHORUS' && !s.occ ? 0.5 : 1; /* the first chorus keeps something for the last one */ const to = clamp(R[k] * mul * lift + add + (k === 'distortion' ? (b.rolled?.distortion || 0) * 0.5 : 0)); if (this.free(k) && Math.abs((b.sound[k] ?? 0) - to) > 0.03) moved.push(`${k} ${Math.round((b.sound[k] ?? 0) * 100)}→${Math.round(to * 100)}`); this.knob(k, to, bars, out); }
    // the signature gesture of house, disco and techno: the whole mix opens during the verse
    if (part === 'VERSE' && this.free('filter') && this.h(`sweep:${s.occ}`) < 0.6) { b.sound.filter = G.filter; out.push({ s: 0, key: 'm.filter', to: G.filter, dur: 4 }); this.ramps = this.ramps.filter((r) => r.k !== 'filter'); const n = Math.min(sec.len, 8); out.push({ s: 0, key: 'm.filter', to: b.rolled?.filter ?? 0.5, dur: n * 16 }); this.ramps.push({ k: 'filter', from: G.filter, to: b.rolled?.filter ?? 0.5, start: b.bar, bars: n }); moved.push(`filter ${Math.round(G.filter * 100)}→50`); }
    else this.knob('filter', b.rolled?.filter ?? 0.5, 0.5, out);
    const shade = s.song && CHARACTERS[s.song].dark ? 0.08 : 0; const [from, to] = (OPEN[part] || OPEN.VERSE).map((x) => x - shade); for (const id of new Set([s.M, s.C])) if (['riff', 'lead', 'acid'].includes(id)) this.timbre(id, 'cutoff', from, to, sec.len, out);
    this.timbre('atmos', 'cutoff', from * 0.7, to * 0.7, sec.len, out); if (s.M === 'riff') this.timbre('riff', 'release', part === 'BRIDGE' ? 0.25 : part === 'VERSE' ? -0.08 : 0, part === 'BRIDGE' ? 0.35 : 0.05, sec.len, out);
    this.timbre('snare', 'decay', part === 'CHORUS' ? 0.06 : -0.05, part === 'PRE' ? 0.2 : 0, sec.len, out);
    if (moved.length) b.say('dj', `KNOBS for the ${part.toLowerCase()}: ${moved.join(' · ')}`);
  }
  // end of the bar: the other bots keep their gestures, but the amount of dirt is a decision of the song; the knobs on screen follow the ramps
  finish(auto) {
    const b = this.brain; const dirt = this.dirtFactor() && this.rig ? this.rig.dirt : 1;
    if (dirt < 1) for (const a of auto) if (a.key === 'auto.drive' && !a.gesture) a.to = r3(a.to * dirt * 0.7);
    for (const a of auto) if (a.key === 'auto.level' && a.to < 0 && !a.gesture && !a.w) a.to = r3(a.to * 0.4); // fewer voices are already quieter: no need to turn the calm parts down twice
    this.ramps = this.ramps.filter((r) => {
      const p = clamp((b.bar - r.start + 1) / r.bars); const x = r3(r.from + (r.to - r.from) * p);
      if (r.k) { if (!this.free(r.k)) return false; b.sound[r.k] = x; } else { const T = b.agents[r.id].timbre; const w = this.wrote[r.key]; if (!w || Math.abs(w.now - T[r.t]) > 0.0015) return false; T[r.t] = x; w.now = x; }
      return p < 1;
    });
  }
  colourWeights(mode) { return this.on && this.s && mode !== 'destroyed' && this.dirtFactor() ? { ...PROFILES[this.s.genre].colours, ...(this.brain.bar < 32 || !['CHORUS', 'BRIDGE'].includes(this.s.part) ? { raw: 0 } : {}) } : null; }

  state() { const s = this.s; if (!this.on || !s) return null; const bis = Math.max(0, this.brain.bar - 1 - s.start); return { character: s.song ? CHARACTERS[s.song].label : null, genre: s.genre, part: s.part, melody: this.write ? 'written' : 'loops', block: Math.min(s.blocks.length, Math.floor(bis / 4) + 1), of: s.blocks.length, now: this.spell(this.blockAt(bis)), next: s.blocks[Math.floor(bis / 4) + 1] ? this.spell(s.blocks[Math.floor(bis / 4) + 1]) : null }; }
  serialize() { const { on, write, style, crew, pen, mood, s, count, lines, rig, wrote, ramps, loop, rigKey, ring } = this; return { on, write, style, crew, pen, mood, s, count, lines, rig, wrote, ramps, loop, rigKey, ring }; }
  restore(o) { if (o) Object.assign(this, JSON.parse(JSON.stringify(o))); else this.on = true; } // a session saved before the governor existed: it starts governing at the next bar
}
