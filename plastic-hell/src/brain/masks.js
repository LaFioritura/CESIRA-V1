// SOUND MASKS: one look for the whole piece, 0-100, worn by the machine's songs and by yours. The sound itself is made in the audio engine (class Mask).
export const MASKS = [['none', 'NONE', '#ffffff', 'the mix as it is'], ['french', 'FRENCH', '#ff2a4f', 'crushed and dirty: everything pumps together'], ['tape', 'TAPE', '#ffb300', 'warm and soft, slightly alive. No hiss'], ['night', 'NIGHT', '#7d8bff', 'dark, wide and far away']];
const KEY = { french: 'm.mkFrench', tape: 'm.mkTape', night: 'm.mkNight' };
export function readMask(o) { const id = o && KEY[o.id] ? o.id : 'none'; const a = o && Number.isFinite(+o.amount) && o.amount !== null ? Math.max(0, Math.min(1, +o.amount)) : 0.6; return { id, amount: a }; }
export const maskParams = (m) => Object.entries(KEY).map(([id, key]) => ({ key, value: m && m.id === id ? m.amount : 0 }));
