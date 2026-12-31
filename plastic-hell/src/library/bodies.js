// PLASTIC HELL — BODIES: the ways an instrument can make its sound, next to the analog voice it was born with (0).
// The numbers are the ones the worklet knows. The choice is a pure function of seed, song and character: same seed, same notes, same instruments.
import { hash01 } from '../brain/colour.js';

export const BODY_NAMES = ['ANALOG', 'E.PIANO', 'CLAV', 'ORGAN', 'VOX', 'STRINGS', 'CHOIR', 'GLASS', 'TALKBOX', 'GUITAR', 'SYNC', 'BRASS', 'STRING BASS'];
export const BODIES = { bass: [12], riff: [2, 8, 9, 10, 11], stab: [1, 2, 3, 4, 5, 11], atmos: [5, 6, 7], lead: [1, 6, 7, 8, 10] };
const ANALOG = { bass: 1.3, riff: 1, stab: 0.5, atmos: 0.6, lead: 1 }; // how often the voice as it was keeps its place
const LOVES = { // what suits the character of the song
  anthem: { riff: 11, stab: 11, atmos: 5, lead: 8 }, slapfunk: { bass: 12, riff: 9, stab: 2, lead: 8 }, organ: { stab: 3, atmos: 6, lead: 6 }, stomp: { riff: 9, stab: 11, lead: 10 },
  disco: { bass: 12, stab: 1, atmos: 5, riff: 2 }, slow: { stab: 1, atmos: 6, lead: 7 }, cutup: { riff: 8, stab: 4, bass: 12 }, race: { riff: 10, lead: 10, atmos: 7 },
  iron: { riff: 9, stab: 11, atmos: 6 }, crypt: { lead: 6, stab: 1, atmos: 6 }, vertigo: { riff: 10, lead: 10, atmos: 5 }, limp: { riff: 2, stab: 1, bass: 12, atmos: 7 }, requiem: { stab: 3, lead: 6, atmos: 6 }, panic: { stab: 5, riff: 9, atmos: 5 },
};
export function pickBody(seed, n, agent, character) {
  const list = BODIES[agent]; if (!list) return 0; const love = (LOVES[character] || {})[agent];
  const w = [[0, ANALOG[agent]], ...list.map((id) => [id, id === love ? 2.6 : 0.5])]; let x = hash01(`${seed}:${n}:body:${agent}`) * w.reduce((s, [, a]) => s + a, 0);
  for (const [id, a] of w) { x -= a; if (x < 0) return id; } return 0;
}
