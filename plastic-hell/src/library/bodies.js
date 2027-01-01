// PLASTIC HELL — BODIES: the ways an instrument can make its sound, next to the analog voice it was born with (0).
// The numbers are the ones the worklet knows. The choice is a pure function of seed, song and character: same seed, same notes, same instruments.
import { hash01 } from '../brain/colour.js';

export const BODY_NAMES = ['ANALOG', 'E.PIANO', 'CLAV', 'ORGAN', 'VOX', 'STRINGS', 'CHOIR', 'GLASS', 'TALKBOX', 'GUITAR', 'SYNC', 'BRASS', 'STRING BASS', 'PICK BASS', 'UPRIGHT', 'FRETLESS'];
export const BODIES = { bass: [12, 13, 14, 15], acid: [2, 8, 9, 10, 11], riff: [2, 8, 9, 10, 11], stab: [1, 2, 3, 4, 5, 11], atmos: [5, 6, 7], lead: [1, 6, 7, 8, 10] };
const ANALOG = { bass: 1.3, riff: 1, stab: 0.5, atmos: 0.6, lead: 1 }; // how often the voice as it was keeps its place
const LOVES = { // what suits the character of the song
  anthem: { riff: 11, stab: 11, atmos: 5, lead: 8 }, slapfunk: { bass: 12, riff: 9, stab: 2, lead: 8 }, organ: { stab: 3, atmos: 6, lead: 6 }, stomp: { riff: 9, stab: 11, lead: 10 },
  disco: { bass: 12, stab: 1, atmos: 5, riff: 2 }, slow: { stab: 1, atmos: 6, lead: 7 }, cutup: { riff: 8, stab: 4, bass: 12 }, race: { riff: 10, lead: 10, atmos: 7 },
  iron: { riff: 9, stab: 11, atmos: 6 }, crypt: { lead: 6, stab: 1, atmos: 6 }, vertigo: { riff: 10, lead: 10, atmos: 5 }, limp: { riff: 2, stab: 1, bass: 12, atmos: 7 }, requiem: { stab: 3, lead: 6, atmos: 6 }, panic: { stab: 5, riff: 9, atmos: 5 },
};
const STRING = { slapfunk: 12, disco: 13, cutup: 12, limp: 14, crypt: 15, slow: 15, iron: 13 };
const stringOf = (seed, n, character) => (hash01(`${seed}:${n}:string`) < 0.5 && STRING[character]) || BODIES.bass[Math.floor(hash01(`${seed}:${n}:which`) * 4)]; // when a song wants a bass with strings, which one
// GUITAR is short, thin and bright: the machine keeps it for one song in six of those it would have given it, the others go to fuller sounds. By hand it is always there
const FULL = [0, 11, 8, 0, 10]; const rare = (seed, n, agent) => (hash01(`${seed}:${n}:guitar:${agent}`) < 0.16 ? 9 : FULL[Math.floor(hash01(`${seed}:${n}:instead:${agent}`) * FULL.length)]);
export function pickBody(seed, n, agent, character) {
  const list = agent === 'bass' ? [12] : BODIES[agent]; if (!list || agent === 'acid') return 0; /* ACID changes instrument only by your hand */ const love = (LOVES[character] || {})[agent];
  const w = [[0, ANALOG[agent]], ...list.map((id) => [id, id === love ? 2.6 : 0.5])]; let x = hash01(`${seed}:${n}:body:${agent}`) * w.reduce((s, [, a]) => s + a, 0);
  for (const [id, a] of w) { x -= a; if (x < 0) return id === 12 ? stringOf(seed, n, character) : id === 9 ? rare(seed, n, agent) : id; } return 0;
}
