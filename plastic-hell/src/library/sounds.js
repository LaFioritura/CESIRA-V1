// PLASTIC HELL — SOUND BANK. Hand-designed archetypes per agent + deterministic variants ("II", "III", "IV").
// Every value is a voice parameter of the worklet (0..1). Tags as in parts.js (d i a p n).
const A = {
  kick: [
    ['FRENCH KICK', 'dn', { tune: 0.44, decay: 0.38, drive: 0.55, click: 0.7, pitch: 0.5, model: 0.9 }],
    ['909 PUNCH', 'dpa', { tune: 0.42, decay: 0.42, drive: 0.25, click: 0.55, pitch: 0.42, model: 0.5 }],
    ['808 LONG', 'dpa', { tune: 0.3, decay: 0.75, drive: 0.15, click: 0.25, pitch: 0.3, model: 0.1 }],
    ['SLAMMER', 'dni', { tune: 0.5, decay: 0.3, drive: 0.8, click: 0.8, pitch: 0.6, model: 0.95 }],
    ['PLASTIC THUMP', 'dp', { tune: 0.45, decay: 0.38, drive: 0.4, click: 0.6, pitch: 0.4 }],
    ['RUBBER BOOT', 'dp', { tune: 0.35, decay: 0.5, drive: 0.4, click: 0.3, pitch: 0.3 }],
    ['CONCRETE', 'in', { tune: 0.5, decay: 0.3, drive: 0.85, click: 0.8, pitch: 0.55 }],
    ['DEEP 909ISH', 'da', { tune: 0.3, decay: 0.6, drive: 0.35, click: 0.5, pitch: 0.35 }],
    ['TIGHT PUNCH', 'pd', { tune: 0.6, decay: 0.22, drive: 0.6, click: 0.7, pitch: 0.5 }],
    ['DISTORTO', 'dn', { tune: 0.45, decay: 0.45, drive: 1, click: 0.6, pitch: 0.6 }],
    ['LONG BOOM', 'a', { tune: 0.25, decay: 0.85, drive: 0.3, click: 0.2, pitch: 0.25 }],
    ['ZAP KICK', 'np', { tune: 0.55, decay: 0.3, drive: 0.7, click: 0.9, pitch: 0.95 }],
    ['DISCO SOFT', 'p', { tune: 0.4, decay: 0.4, drive: 0.25, click: 0.4, pitch: 0.3 }],
    ['IRON GATE', 'i', { tune: 0.55, decay: 0.2, drive: 0.9, click: 1, pitch: 0.45 }],
  ],
  snare: [
    ['FRENCH SNARE', 'dn dry', { tune: 0.55, decay: 0.22, drive: 0.5, tone: 0.6, snap: 0.75, layer: 0.35 }],
    ['DRY SNARE', 'dipan dry', { tune: 0.55, decay: 0.18, drive: 0.3, tone: 0.6, snap: 0.72, layer: 0 }],
    ['METAL SNARE', 'in dry', { tune: 0.62, decay: 0.2, drive: 0.45, tone: 0.7, snap: 0.8, layer: 0.6 }],
    ['TIGHT SNARE', 'dip dry', { tune: 0.62, decay: 0.12, drive: 0.35, tone: 0.68, snap: 0.8 }],
    ['WOOD SNARE', 'dpa dry', { tune: 0.45, decay: 0.16, drive: 0.25, tone: 0.45, snap: 0.6 }],
    ['FAT CLAP', 'dp', { tune: 0.5, decay: 0.5, drive: 0.4, tone: 0.5, snap: 0.6 }],
    ['DRY SNAP', 'dpi dry', { tune: 0.6, decay: 0.3, drive: 0.5, tone: 0.65, snap: 0.85 }],
    ['ROOM CLAP', 'pa', { tune: 0.45, decay: 0.75, drive: 0.25, tone: 0.45, snap: 0.5 }],
    ['TIN SNARE', 'in', { tune: 0.75, decay: 0.35, drive: 0.65, tone: 0.8, snap: 0.9 }],
    ['BODY SNARE', 'dp', { tune: 0.35, decay: 0.45, drive: 0.45, tone: 0.35, snap: 0.3 }],
    ['CRUSHED', 'n', { tune: 0.5, decay: 0.4, drive: 1, tone: 0.6, snap: 0.8 }],
    ['FAR CLAP', 'a', { tune: 0.4, decay: 0.9, drive: 0.2, tone: 0.4, snap: 0.4 }],
    ['ELECTRO RIM', 'pi', { tune: 0.85, decay: 0.2, drive: 0.5, tone: 0.9, snap: 0.7 }],
  ],
  hat: [
    ['909 HAT', 'dpa', { tune: 0.55, decay: 0.32, drive: 0.05, tone: 0.55 }],
    ['CRISP', 'dpa', { tune: 0.5, decay: 0.36, drive: 0.1, tone: 0.42 }],
    ['SILK', 'pa', { tune: 0.6, decay: 0.45, drive: 0.05, tone: 0.75 }],
    ['TIN CAN', 'in', { tune: 0.35, decay: 0.3, drive: 0.4, tone: 0.2 }],
    ['LONG SIZZLE', 'da', { tune: 0.55, decay: 0.7, drive: 0.15, tone: 0.6 }],
    ['TICK', 'ip', { tune: 0.7, decay: 0.15, drive: 0.2, tone: 0.5 }],
    ['DIRTY', 'n', { tune: 0.45, decay: 0.4, drive: 0.7, tone: 0.35 }],
    ['808 METAL', 'dp', { tune: 0.5, decay: 0.4, drive: 0.15, tone: 0.15 }],
    ['DEEP HOUSE HAT', 'dp', { tune: 0.5, decay: 0.28, drive: 0.03, tone: 0.5 }],
    ['GARAGE TICK', 'pa', { tune: 0.65, decay: 0.2, drive: 0.02, tone: 0.7 }],
  ],
  bass: [ // mono synth models: 0 MOOG · 0.5 FM · 0.9 SATURATED/FOLDED. cutoff, res, drive, decay, env, wave, sub, glide
    ['FRENCH FOLD', 'dn', { cutoff: 0.42, res: 0.35, drive: 0.55, decay: 0.4, env: 0.6, wave: 0.1, sub: 0.45, glide: 0.2, model: 0.9 }],
    ['MINI FAT', 'dpa', { cutoff: 0.32, res: 0.3, drive: 0.35, decay: 0.4, env: 0.55, wave: 0, sub: 0.6, glide: 0.25, model: 0 }],
    ['FM PUNCH', 'dpi', { cutoff: 0.5, res: 0.2, drive: 0.4, decay: 0.3, env: 0.5, wave: 0, sub: 0.5, glide: 0.15, model: 0.5 }],
    ['FM METAL', 'in', { cutoff: 0.6, res: 0.3, drive: 0.5, decay: 0.25, env: 0.8, wave: 1, sub: 0.4, glide: 0.1, model: 0.5 }],
    ['FOLD GRIND', 'ni', { cutoff: 0.48, res: 0.45, drive: 0.8, decay: 0.35, env: 0.55, wave: 0.4, sub: 0.3, glide: 0.1, model: 0.95 }],
    ['ROUND BASS', 'dpa', { cutoff: 0.26, res: 0.2, drive: 0.25, decay: 0.5, env: 0.4, wave: 0.2, sub: 0.75, glide: 0.3 }],
    ['PLUCK MOOG', 'dp', { cutoff: 0.22, res: 0.35, drive: 0.3, decay: 0.22, env: 0.7, wave: 0, sub: 0.5, glide: 0.15 }],
    ['FRENCH GROWL', 'd', { cutoff: 0.38, res: 0.45, drive: 0.6, decay: 0.45, env: 0.6, wave: 0.15, sub: 0.45, glide: 0.2 }],
    ['SQUARE FUNK', 'p', { cutoff: 0.3, res: 0.25, drive: 0.3, decay: 0.3, env: 0.5, wave: 1, sub: 0.55, glide: 0.25 }],
    ['TAURUS SUB', 'pa', { cutoff: 0.18, res: 0.15, drive: 0.2, decay: 0.6, env: 0.25, wave: 0.5, sub: 1, glide: 0.35 }],
    ['SQUELCH', 'a', { cutoff: 0.2, res: 0.75, drive: 0.4, decay: 0.3, env: 0.85, wave: 0, sub: 0.35, glide: 0.5 }],
    ['RESO SWEEP', 'da', { cutoff: 0.28, res: 0.62, drive: 0.35, decay: 0.55, env: 0.7, wave: 0.1, sub: 0.45, glide: 0.3 }],
    ['DIRTY LADDER', 'in', { cutoff: 0.4, res: 0.5, drive: 0.85, decay: 0.3, env: 0.55, wave: 0.6, sub: 0.4, glide: 0.1 }],
    ['DISCO OCTAVE', 'p', { cutoff: 0.36, res: 0.3, drive: 0.25, decay: 0.28, env: 0.45, wave: 0.3, sub: 0.4, glide: 0.15 }],
    ['LEAD BRASS', 'dp', { cutoff: 0.45, res: 0.25, drive: 0.45, decay: 0.5, env: 0.5, wave: 0.4, sub: 0.2, glide: 0.4 }],
    ['ACID MOOG', 'a', { cutoff: 0.16, res: 0.85, drive: 0.5, decay: 0.25, env: 0.95, wave: 0, sub: 0.3, glide: 0.55 }],
    ['HOUSE SLAP', 'dp', { cutoff: 0.34, res: 0.3, drive: 0.4, decay: 0.2, env: 0.78, wave: 0.6, sub: 0.5, glide: 0.1, model: 0 }],
    ['RUBBER FUNK', 'pd', { cutoff: 0.3, res: 0.38, drive: 0.3, decay: 0.24, env: 0.7, wave: 0.85, sub: 0.55, glide: 0.12, model: 0 }],
    ['REVERSE SUB', 'da', { cutoff: 0.3, res: 0.4, drive: 0.35, decay: 0.6, env: 0.5, wave: 0.2, sub: 0.8, glide: 0.1, model: 0 }],
  ],
  acid: [
    ['CLASSIC 303', 'a', { cutoff: 0.4, res: 0.75, drive: 0.5, env: 0.6, wave: 0 }],
    ['SQUARE SQUELCH', 'a', { cutoff: 0.35, res: 0.8, drive: 0.55, env: 0.7, wave: 1 }],
    ['SCREAMER', 'an', { cutoff: 0.5, res: 0.92, drive: 0.85, env: 0.8, wave: 0 }],
    ['RUBBER ACID', 'ad', { cutoff: 0.3, res: 0.6, drive: 0.35, env: 0.45, wave: 0.3 }],
    ['DARK BUBBLE', 'ai', { cutoff: 0.22, res: 0.85, drive: 0.4, env: 0.55, wave: 0.6 }],
    ['FIZZ', 'n', { cutoff: 0.6, res: 0.7, drive: 1, env: 0.9, wave: 0.2 }],
    ['SOFT ACID', 'pa', { cutoff: 0.45, res: 0.55, drive: 0.25, env: 0.35, wave: 0.1 }],
  ],
  riff: [
    ['CHROME BUZZ', 'd', { cutoff: 0.58, res: 0.3, drive: 0.45, detune: 0.45, wave: 0.1, oct: 0.5, attack: 0, release: 0.2, ftype: 0 }],
    ['FILTER DISCO', 'dp', { cutoff: 0.45, res: 0.55, drive: 0.3, detune: 0.3, wave: 0, oct: 0.3, attack: 0, release: 0.3, ftype: 0 }],
    ['SQUARE TOY', 'p', { cutoff: 0.6, res: 0.2, drive: 0.25, detune: 0.15, wave: 0.9, oct: 0.2, attack: 0, release: 0.15, ftype: 0 }],
    ['BRASS STAB', 'dp', { cutoff: 0.5, res: 0.25, drive: 0.5, detune: 0.6, wave: 0.2, oct: 0.6, attack: 0.05, release: 0.25, ftype: 0 }],
    ['VOCAL BAND', 'p', { cutoff: 0.55, res: 0.6, drive: 0.3, detune: 0.35, wave: 0.4, oct: 0.3, attack: 0.02, release: 0.3, ftype: 1 }],
    ['SUPERSAW', 'dp', { cutoff: 0.7, res: 0.15, drive: 0.3, detune: 0.9, wave: 0, oct: 0.7, attack: 0.02, release: 0.35, ftype: 0 }],
    ['GRINDER', 'in', { cutoff: 0.5, res: 0.5, drive: 0.85, detune: 0.2, wave: 0.6, oct: 0.4, attack: 0, release: 0.1, ftype: 0 }],
    ['TELEPHONE', 'pn', { cutoff: 0.6, res: 0.7, drive: 0.6, detune: 0.25, wave: 0.5, oct: 0.1, attack: 0, release: 0.15, ftype: 1 }],
    ['DARK PULSE', 'ia', { cutoff: 0.35, res: 0.4, drive: 0.4, detune: 0.3, wave: 0.7, oct: 0.2, attack: 0, release: 0.25, ftype: 0 }],
    ['SOFT PAD-RIFF', 'pa', { cutoff: 0.4, res: 0.2, drive: 0.15, detune: 0.5, wave: 0.2, oct: 0.3, attack: 0.25, release: 0.6, ftype: 0 }],
    ['ANGRY MOSQUITO', 'n', { cutoff: 0.75, res: 0.65, drive: 1, detune: 0.7, wave: 0.8, oct: 0.6, attack: 0, release: 0.1, ftype: 1 }],
    ['ORGAN HIT', 'dp', { cutoff: 0.55, res: 0.15, drive: 0.35, detune: 0.1, wave: 0.6, oct: 0.9, attack: 0, release: 0.2, ftype: 0 }],
    ['LASER SAW', 'd', { cutoff: 0.65, res: 0.75, drive: 0.55, detune: 0.4, wave: 0, oct: 0.4, attack: 0, release: 0.15, ftype: 0 }],
    ['FUZZ GUITAR', 'dn', { cutoff: 0.5, res: 0.3, drive: 0.95, detune: 0.35, wave: 0.45, oct: 0.5, attack: 0.01, release: 0.3, ftype: 0 }],
  ],
  stab: [
    ['DISCO CHORD', 'dp', { cutoff: 0.55, res: 0.3, drive: 0.28, decay: 0.35, wave: 0, attack: 0, ftype: 0 }],
    ['HOUSE ORGAN', 'p', { cutoff: 0.5, res: 0.2, drive: 0.2, decay: 0.3, wave: 0.7, attack: 0, ftype: 0 }],
    ['RAVE HOOVER', 'dn', { cutoff: 0.65, res: 0.5, drive: 0.6, decay: 0.5, wave: 0.3, attack: 0.05, ftype: 0 }],
    ['GLASS PLUCK', 'pa', { cutoff: 0.7, res: 0.55, drive: 0.1, decay: 0.2, wave: 0.2, attack: 0, ftype: 1 }],
    ['DUB CHORD', 'a', { cutoff: 0.35, res: 0.6, drive: 0.25, decay: 0.6, wave: 0.1, attack: 0, ftype: 0 }],
    ['STRING SWELL', 'p', { cutoff: 0.45, res: 0.15, drive: 0.1, decay: 0.9, wave: 0, attack: 0.6, ftype: 0 }],
    ['METAL STAB', 'in', { cutoff: 0.6, res: 0.7, drive: 0.7, decay: 0.25, wave: 0.8, attack: 0, ftype: 1 }],
    ['BRASS SECTION', 'dp', { cutoff: 0.5, res: 0.25, drive: 0.4, decay: 0.45, wave: 0.15, attack: 0.08, ftype: 0 }],
  ],
  noise: [
    ['SPRAY', 'dp', { cutoff: 0.5, res: 0.4, drive: 0.3, crush: 0.25 }],
    ['STATIC', 'in', { cutoff: 0.6, res: 0.5, drive: 0.6, crush: 0.6 }],
    ['DUST', 'a', { cutoff: 0.4, res: 0.2, drive: 0.15, crush: 0.1 }],
    ['SHRAPNEL', 'n', { cutoff: 0.7, res: 0.7, drive: 0.9, crush: 0.85 }],
  ],
  atmos: [
    ['WARM PAD', 'dp', { cutoff: 0.4, res: 0.2, drive: 0.15, motion: 0.5, wave: 0, attack: 0.4, release: 0.6 }],
    ['DARK DRONE', 'ia', { cutoff: 0.25, res: 0.35, drive: 0.25, motion: 0.3, wave: 0.4, attack: 0.7, release: 0.8 }],
    ['GLASS CHOIR', 'pa', { cutoff: 0.55, res: 0.4, drive: 0.05, motion: 0.7, wave: 0.6, attack: 0.5, release: 0.7 }],
    ['TAPE STRINGS', 'dp', { cutoff: 0.45, res: 0.15, drive: 0.2, motion: 0.4, wave: 0.1, attack: 0.3, release: 0.5 }],
    ['NOISE CLOUD', 'n', { cutoff: 0.6, res: 0.6, drive: 0.5, motion: 0.9, wave: 0.8, attack: 0.6, release: 0.9 }],
    ['DEEP SPACE', 'a', { cutoff: 0.3, res: 0.5, drive: 0.1, motion: 0.8, wave: 0.2, attack: 0.9, release: 1 }],
    ['WARM CARPET', 'dpa', { cutoff: 0.35, res: 0.15, drive: 0.1, motion: 0.35, wave: 0.05, attack: 0.65, release: 0.85 }],
    ['HOUSE STRINGS', 'dp', { cutoff: 0.5, res: 0.2, drive: 0.15, motion: 0.45, wave: 0.15, attack: 0.45, release: 0.7 }],
    ['VELVET CHOIR', 'pa', { cutoff: 0.42, res: 0.3, drive: 0.05, motion: 0.6, wave: 0.5, attack: 0.7, release: 0.9 }],
    ['LONG HORIZON', 'da', { cutoff: 0.3, res: 0.25, drive: 0.12, motion: 0.25, wave: 0.3, attack: 0.95, release: 1 }],
  ],
  fx: [
    ['CLEAN SWEEP', 'dp', { cutoff: 0.7, res: 0.4, drive: 0.3, size: 0.6 }],
    ['BIG ROOM', 'dpa', { cutoff: 0.6, res: 0.3, drive: 0.2, size: 0.9 }],
    ['TIGHT', 'ip', { cutoff: 0.8, res: 0.5, drive: 0.4, size: 0.3 }],
    ['DESTROYED', 'n', { cutoff: 0.7, res: 0.7, drive: 0.9, size: 0.7 }],
  ],
  lead: [
    ['FM BELL', 'p', { cutoff: 0.55, res: 0.25, drive: 0.3, fm: 0.4, wave: 0.2, attack: 0 }],
    ['SOFT SAW LEAD', 'dp', { cutoff: 0.5, res: 0.2, drive: 0.25, fm: 0.1, wave: 0.8, attack: 0.05 }],
    ['ACID WHISTLE', 'a', { cutoff: 0.65, res: 0.5, drive: 0.3, fm: 0.2, wave: 0.3, attack: 0.02 }],
    ['METAL FM', 'in', { cutoff: 0.6, res: 0.4, drive: 0.6, fm: 0.9, wave: 0.3, attack: 0 }],
    ['VOCODER-ISH', 'p', { cutoff: 0.45, res: 0.6, drive: 0.2, fm: 0.55, wave: 0.5, attack: 0.08 }],
    ['SCREAM LEAD', 'dn', { cutoff: 0.75, res: 0.55, drive: 0.85, fm: 0.7, wave: 0.7, attack: 0 }],
    ['FLUTE GHOST', 'pa', { cutoff: 0.4, res: 0.15, drive: 0.05, fm: 0.05, wave: 0.1, attack: 0.25 }],
    ['CHIPTUNE', 'p', { cutoff: 0.8, res: 0.1, drive: 0.2, fm: 0.66, wave: 0.6, attack: 0 }],
  ],
};

// deterministic variants: each archetype spawns II/III/IV with small, musical offsets
const ROMAN = ['', ' II', ' III', ' IV'];
const MODEL_DEFAULTS = { kick: { model: 0.5 }, bass: { model: 0 }, snare: { layer: 0 } };
function variants(agent, [name, tags, params0]) {
  const params = { ...(MODEL_DEFAULTS[agent] || {}), ...params0 };
  const keys = Object.keys(params);
  const out = [];
  for (let v = 0; v < 4; v++) {
    const p = {};
    keys.forEach((k, i) => {
      const off = v === 0 ? 0 : (Math.sin((v * 7 + i * 13 + name.length) * 1.7) * 0.18);
      p[k] = +Math.min(1, Math.max(0, params[k] + (k === 'ftype' || k === 'model' ? 0 : off))).toFixed(3);
    });
    out.push({ id: `${agent}:${name}${ROMAN[v]}`, agent, name: name + ROMAN[v], pers: tags, params: p });
  }
  return out;
}

export const SOUNDS = Object.fromEntries(Object.entries(A).map(([agent, list]) => [agent, list.flatMap((x) => variants(agent, x))]));
export const SOUND_COUNT = Object.values(SOUNDS).reduce((s, a) => s + a.length, 0);
const LETTER = { destroyer: 'd', industrial: 'i', acid: 'a', pop: 'p', noise: 'n' };

// clean = no noisy drum kits: crushed / metal / concrete drum sounds (tag n or i without a clean tag) are left out unless DRUM NOISE is on
const DRUMS_ = ['kick', 'snare', 'hat'];
export function pickSound(agent, rng, mix = {}, avoid = null, clean = false) {
  const pool = SOUNDS[agent] || []; if (!pool.length) return null;
  const w = pool.map((s, i) => { let a = 0.1; if (agent === 'snare' && !s.pers.includes('dry')) return [i, 0.0001]; for (const [id, x] of Object.entries(mix)) if (x > 0 && s.pers.includes(LETTER[id])) a += x; if (s.id === avoid) a *= 0.05; if (!s.name.match(/ I[IV]+$/)) a *= 1.6; if (clean && DRUMS_.includes(agent) && /[ni]/.test(s.pers.replace('dry', '')) && !/[dpa]/.test(s.pers.replace('dry', ''))) a *= 0.01; if (clean && DRUMS_.includes(agent) && ((s.params.drive ?? 0) > 0.8 || (s.params.crush ?? 0) > 0.3)) a *= 0.05; return [i, a]; });
  return pool[rng.weighted(w)];
}
export function stepSound(agent, currentId, dir) {
  const pool = SOUNDS[agent] || []; const i = pool.findIndex((s) => s.id === currentId);
  return pool[((i < 0 ? 0 : i + dir) + pool.length) % pool.length];
}
