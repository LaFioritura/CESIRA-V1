// The song the machine is playing, as a list of bars. Works on a CLONE of the brain: the live one never notices.
// It takes the song you hear if what is left of it still has a verse and a chorus, otherwise the next whole song.
import { CHARACTERS } from '../brain/songwriter.js';
const PART = { DROP: 'CHORUS', RELEASE: 'CHORUS', BREAKDOWN: 'BRIDGE', VALLEY: 'BRIDGE' };
export function takeSong(c, max = 280) {
  let plans = [], song = null; const whole = () => ['VERSE', 'CHORUS'].every((p) => plans.some((x) => x.part === p));
  for (let i = 0; i < max; i++) {
    const p = c.nextBar(); const n = c.form === 'piece' ? c.piece.n : c.song.song ? c.song.song.n : 0; if (song !== null && n !== song) { if (whole()) break; plans = []; } song = n;
    const g = c.gov.active() && c.gov.s; plans.push({ id: p.section.id, part: c.director.section.part || (g && g.part) || PART[p.section.type] || 'VERSE', notes: p.notes, chord: c.lastCtx.chord, key: { ...c.key }, bpm: c.targetBpm, swing: p.swing, style: c.gov.s && c.gov.s.song && CHARACTERS[c.gov.s.song].dark ? 'dark' : (c.song.song && c.song.song.genre) || 'electro' });
  }
  const f = plans[0]; const ks = plans.filter((x) => x.key.root === f.key.root && x.key.mode === f.key.mode); // a last chorus in another key is the same music moved: one copy is enough
  return { plans: ks, info: { key: f.key, bpm: Math.round(f.bpm), swing: f.swing, style: f.style } };
}
