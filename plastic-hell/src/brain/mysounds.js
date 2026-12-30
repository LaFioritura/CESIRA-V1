// MY SOUNDS — sounds designed by the human, kept with a name and used by the machine while it composes.
// Choosing one never consumes the composition's random numbers: same seed, same notes, your timbre.
import { hash01 } from './colour.js';
import { clamp } from './rng.js';
import { BODIES } from '../library/bodies.js';

export const MINE_MODES = ['off', 'mix', 'only']; // the machine uses: its own sounds · both · only mine (for the instruments that have one)
export const MAX_PER_AGENT = 24;
// every knob the engine really has for the three signature voices, with the engine's own default when a bank sound does not set it
export const DESIGN = {
  kick: { click: 0.5, pitch: 0.4, tune: 0.45, model: 0.5, decay: 0.4, drive: 0.3 },
  bass: { env: 0.55, glide: 0.3, cutoff: 0.45, sub: 0.55, wave: 0, model: 0, decay: 0.45, drive: 0.4, res: 0.35 },
  lead: { attack: 0, cutoff: 0.6, wave: 0.3, fm: 0.45, release: 0.5, drive: 0.4, res: 0.25 },
};
const KEYS = /^(tune|decay|drive|click|tone|cutoff|res|env|detune|crush|motion|size|fm|pitch|snap|wave|sub|glide|oct|attack|release|ftype|model|layer)$/;

export const isMine = (id) => typeof id === 'string' && id.startsWith('my:');
export const cleanName = (s) => String(s || '').replace(/\s+/g, ' ').trim().toUpperCase().slice(0, 18);
export function makeSound(agent, name, timbre) {
  const params = { ...(DESIGN[agent] || {}) }; for (const [k, v] of Object.entries(timbre)) if (KEYS.test(k) && Number.isFinite(v)) params[k] = +clamp(v).toFixed(3);
  return { id: `my:${agent}:${name}`, agent, name, params };
}
// accept only well-formed sounds (they can come from a project file)
export function cleanLibrary(list, agentIds) {
  const out = new Map();
  for (const s of Array.isArray(list) ? list : []) {
    const name = cleanName(s && s.name); if (!name || !agentIds.includes(s.agent) || !s.params || typeof s.params !== 'object') continue;
    const snd = makeSound(s.agent, name, s.params); if (Number.isInteger(s.syn) && (BODIES[s.agent] || []).includes(s.syn)) snd.syn = s.syn; if ([...out.values()].filter((x) => x.agent === s.agent).length < MAX_PER_AGENT) out.set(snd.id, snd);
  }
  return [...out.values()];
}
export function pickMine(b, agent) {
  const mode = b.mineMode; if (mode === 'off') return null;
  let pool = b.mySounds.filter((s) => s.agent === agent); if (!pool.length) return null;
  const key = `${b.seed}:${b.bar}:${agent}`;
  if (mode === 'mix' && hash01(key + ':who') >= 0.5) return null;
  if (pool.length > 1) pool = pool.filter((s) => s.id !== b.agents[agent].preset);
  return pool[Math.floor(hash01(key) * pool.length) % pool.length];
}
// your sound as you designed it (null when the agent plays a bank sound)
export function mineBase(b, agent) { const p = b.agents[agent].preset; if (!isMine(p)) return null; const s = b.mySounds.find((x) => x.id === p); return s ? s.params : null; }
// the DJ still plays the knobs, but AROUND your sound instead of dragging it to the machine's usual values
const DJ_MID = { cutoff: 0.32, res: 0.38, env: 0.6, decay: 0.42 };
export function aroundMine(b, agent, key, to) { const base = mineBase(b, agent); return base && base[key] !== undefined ? clamp(base[key] + (to - (DJ_MID[key] ?? 0.45)) * 0.5) : to; }
export function nearMine(b, agent, key, v) { const base = mineBase(b, agent); return base && base[key] !== undefined ? clamp(v, Math.max(0, base[key] - 0.12), Math.min(1, base[key] + 0.12)) : v; }
