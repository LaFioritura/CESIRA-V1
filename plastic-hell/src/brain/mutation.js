// MUTATION & EVOLUTION ENGINE — context-aware, reversible (brain pushes undo first).
import { T, clonePattern, onsets, genRhythm } from './patterns.js';
import { buildProgression, modulate, keyName, MODES } from './theory.js';
import { clamp } from './rng.js';
import { AGENT_DEFS, AGENT_IDS } from './agents.js';

export const MUTATION_TYPES = ['rhythmic', 'harmonic', 'structural', 'timbral', 'density', 'relational', 'chaos'];
const MELODIC = ['bass', 'acid', 'riff', 'lead', 'stab'];
const DRUMS = ['kick', 'snare', 'hat', 'noise'];

function snapStrong(p, harmony) {
  if (harmony > 0.6 || !p.lanes.n) return p;
  p.lanes.n.forEach((c, s) => { if (c && s % 4 === 0) { const m = ((c.d % 7) + 7) % 7; if (![0, 2, 4].includes(m)) c.d += m === 1 || m === 3 ? -1 : 1; } });
  return p;
}

export function mutateAgent(brain, id, type, I, rng) {
  const a = brain.agents[id]; if (!a) return null;
  if (!a.pattern && type !== 'relational' && type !== 'timbral') return null;
  let p = a.pattern ? clonePattern(a.pattern) : null; let label = '';
  const isMel = MELODIC.includes(id);
  switch (type) {
    case 'rhythmic': {
      if (I < 0.3) { p = T.varyRhythm(p, rng, 1); label = 'one onset moved'; }
      else if (I < 0.65) { const k = rng.pick([1, 2, 3, -1, -2]); p = T.ratchet(T.displace(p, k), rng, I); if (id === 'kick') p.lanes.kick[0] = p.lanes.kick[0] || { v: 1, p: 1, r: 1 }; label = `displaced ${k > 0 ? '+' : ''}${k} steps with ratchets`; }
      else if (isMel && p.lanes.n) {
        const cells = onsets(p.lanes.n).map((s) => p.lanes.n[s]);
        const style = rng.pick(['tresillo', 'sixteenth', 'stutter', 'call', 'octave']);
        const r = genRhythm(rng, id === 'bass' ? 'bass' : 'riff', id === 'bass' ? rng.pick(['offbeat', 'syncop', 'rolling', 'pump']) : style);
        const lane = new Array(16).fill(null); r.forEach(([s, l], i) => { const c = cells[i % Math.max(1, cells.length)] || { d: 0, o: 0, v: 0.8 }; lane[s] = { ...c, l }; });
        p = { ...p, len: 16, lanes: { n: lane } }; label = 'new rhythm, same contour';
      } else {
        const styles = { kick: ['four', 'gallop', 'broken', 'half'], snare: ['back', 'broken', 'half'], hat: ['offbeat', 'sixteen', 'swing', 'broken'], noise: ['tex'] }[id] || ['x'];
        const st = rng.pick(styles.filter((s) => s !== a.style)) || a.style;
        const ctx = brain.contextForBar(); p = a.generate(rng, ctx, st) || p; a.style = st;
        if (id === 'kick' && I < 0.85) p.lanes.kick[0] = p.lanes.kick[0] || { v: 1, p: 1, r: 1 };
        label = `subdivision → ${st}`;
      }
      break;
    }
    case 'harmonic': {
      if (!isMel) { label = 'pitch-less agent: timbre shift instead'; return mutateAgent(brain, id, 'timbral', I, rng); }
      p = T.varyPitch(p, rng, Math.ceil(I * 4)); label = `${Math.ceil(I * 4)} pitches bent`;
      if (I > 0.5) { if (rng.chance(0.5)) { p = T.invert(p); label += ', inverted'; } else { const k = rng.pick([2, -2, 3, 4]); p = T.transpose(p, k); label += `, shifted ${k} degrees`; } }
      if (I > 0.8) { p = T.octave(p, rng.chance(0.5) ? 1 : -1); label += ', octave jump'; }
      p = snapStrong(p, brain.macros.harmony);
      break;
    }
    case 'structural': {
      const op = I < 0.35 ? 'fragment' : I < 0.7 ? rng.pick(['retrograde', 'fragment']) : rng.pick(['augment', 'retrograde']);
      p = T[op](p); label = op; break;
    }
    case 'timbral': {
      const keys = brain.timbreKeys(id);
      for (const k of keys) brain.setTimbre(id, k, clamp((a.timbre[k] ?? 0.5) + (rng.next() - 0.5) * I * 1.2));
      return { label: `${a.name}: timbre reshaped (${keys.join('/')})`, pattern: false };
    }
    case 'density': {
      const dense = (onsets(Object.values(p.lanes)[0]).length / p.len) > 0.45;
      if (dense) { p = T.thin(p, rng, I); label = 'thinned'; } else { p = T.densify(p, rng, I); label = 'densified'; }
      if (id === 'kick') [0, 4, 8, 12].forEach((s) => { if (I < 0.85 && a.style === 'four') p.lanes.kick[s] = p.lanes.kick[s] || { v: 1, p: 1, r: 1 }; });
      break;
    }
    case 'relational': {
      const def = AGENT_DEFS.find((d) => d.id === id); const opts = def.relations.filter((r) => r !== a.relation);
      a.relation = rng.pick(opts) || a.relation;
      return { label: `${a.name} now ${a.relation.toUpperCase()}`, pattern: false };
    }
    case 'chaos': {
      const t = rng.pick(['rhythmic', 'harmonic', 'structural', 'density', 'relational']);
      return mutateAgent(brain, id, t, clamp(I + 0.2), rng);
    }
    default: return null;
  }
  const m = brain.memory.addMotif({ kind: a.motifKind(), agent: id, pattern: p, bar: brain.bar, parent: a.motifId, transform: `${type}:${label}`, fitness: 0.45 });
  a.setPattern(p, m.id, brain, `mutated (${type}) → ${m.id}`);
  if (brain.anti && ['kick', 'snare', 'hat'].includes(a.id)) brain.anti.seed('mutation', a.id);
  return { label: `${a.name}: ${label} → ${m.id}`, pattern: true };
}

export function mutate(brain, { target = 'all', type = 'chaos', intensity = 0.5 }, rng) {
  const I = clamp(intensity); const out = [];
  if (target === 'harmony' || (target === 'all' && type === 'harmonic' && rng.chance(0.4))) {
    if (I < 0.4) { brain.prog = buildProgression(rng, brain.key, brain.P, brain.macros.harmony, brain.prog.id); out.push(`HARMONY: new progression ${brain.prog.id}`); }
    else if (I < 0.75) { const modes = Object.keys(MODES).filter((m) => m !== brain.key.mode && (brain.P.modes[m] || 0) > 0.1); brain.key = { ...brain.key, mode: rng.pick(modes.length ? modes : Object.keys(MODES)) }; out.push(`HARMONY: tonal colour → ${keyName(brain.key)}`); }
    else { const { key } = modulate(rng, brain.key, brain.P); brain.key = key; brain.prog = buildProgression(rng, key, brain.P, brain.macros.harmony); out.push(`HARMONY: modulation → ${keyName(key)} (${brain.prog.id})`); }
    return out;
  }
  if (target === 'arrangement' || (target === 'all' && type === 'structural' && rng.chance(0.35))) {
    const d = brain.director; if (brain.piece.on) { brain.piece.another('ARRANGEMENT'); out.push('ARRANGEMENT: this piece is left, another one begins'); return out; }
    if (I < 0.5) { d.replan(rng); out.push(`ARRANGEMENT: upcoming sections re-planned → ${d.queue.map((s) => s.type).join(' → ')}`); }
    else { brain.cutSection(rng.pick(['TENSION', 'BREAKDOWN', 'BURST', 'DROP'])); out.push(`ARRANGEMENT: section cut short → ${d.queue[0].type}`); }
    return out;
  }
  const ids = target === 'all'
    ? rng.shuffle(AGENT_IDS.filter((id) => brain.agents[id].playing && !brain.agents[id].locked && !brain.agents[id].frozen && id !== 'fx')).slice(0, Math.max(1, Math.round(1 + I * 3)))
    : [target];
  for (const id of ids) {
    const t = type === 'chaos' && target === 'all' ? rng.pick(MUTATION_TYPES.filter((x) => x !== 'chaos')) : type;
    const r = mutateAgent(brain, id, t, I, rng); if (r) out.push(r.label);
  }
  if (type === 'chaos' && I > 0.6) { brain.macros.chaos = clamp(brain.macros.chaos + 0.1); out.push('CHAOS: entropy raised'); }
  return out;
}
export { MELODIC, DRUMS };
