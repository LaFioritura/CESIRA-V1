// ONE WORD FOR ONE THING: the same knob has the same name in SOUND LAB, MY SOUND, COMPOSE and the MIXER.
export const KNOB_NAME = { cutoff: 'BRIGHT', res: 'BITE', drive: 'DIRT', decay: 'LENGTH', release: 'TAIL', oct: 'OCTAVE', ftype: 'TYPE', fm: 'METAL', env: 'PLUCK' };
export const knobName = (k) => KNOB_NAME[k] || k.toUpperCase();
export const SEND_NAME = { vol: 'VOLUME', pan: 'LEFT·RIGHT', dly: 'ECHO', rev: 'ROOM' };
// with DRUMS: NEW these do nothing: they come back with BEFORE and CLASSIC
const UNUSED = { kick: ['model'], snare: ['layer'], hat: ['drive', 'tone'] };
export const silent = (st, id, k) => !!st.kit && (UNUSED[id] || []).includes(k);
// WHICH SWITCHES DO SOMETHING NOW. A switch that cannot be heard in this FORM is not on the panel; its value is kept for when it comes back
export function useful(st) {
  const piece = st.form === 'piece', ruled = !piece && st.gov === 'governed', written = ruled && (st.melody || 'written') === 'written'; const pen = written && st.style === 'electro' && st.form === 'song';
  return { gov: !piece, style: ruled, melody: ruled, crew: written, pen, mood: piece || (pen && !!st.pen), noise: !piece, chaosMode: !piece };
}
