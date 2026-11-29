// Library index: parses every hand-written part once and offers context-aware picks to the agents.
import { drumPattern, melPattern } from './notation.js';
import { KICKS, SNARES, HATS, BASSES, HOOKS, STABS, LEADS, ACIDS, PROGRESSIONS } from './parts.js';

const LETTER = { destroyer: 'd', industrial: 'i', acid: 'a', pop: 'p', noise: 'n' };
const parseTags = (t) => ({ pers: t.split(' ')[0], energy: (t.split(' ')[1] || '').trim() });

function build() {
  const lib = { kick: [], snare: [], hat: [], bass: [], riff: [], stab: [], lead: [], acid: [], prog: [] };
  const add = (kind, name, tags, pattern) => lib[kind].push({ id: `${kind}:${name}`, name, ...parseTags(tags), pattern });
  for (const [n, t, s] of KICKS) add('kick', n, t, drumPattern({ kick: s }));
  for (const [n, t, l] of SNARES) add('snare', n, t, drumPattern({ snare: l.snare || '', clap: l.clap || '', perc: l.perc || '' }));
  for (const [n, t, l] of HATS) add('hat', n, t, drumPattern({ closed: l.closed || '', open: l.open || '', metal: l.metal || '' }));
  for (const [n, t, s] of BASSES) add('bass', n, t, melPattern(s));
  for (const [n, t, s] of HOOKS) add('riff', n, t, melPattern(s));
  for (const [n, t, s] of STABS) add('stab', n, t, melPattern(s));
  for (const [n, t, s] of LEADS) add('lead', n, t, melPattern(s));
  for (const [n, t, s] of ACIDS) add('acid', n, t, melPattern(s));
  for (const [n, t, degs, barsPer] of PROGRESSIONS) lib.prog.push({ id: `prog:${n}`, name: n, ...parseTags(t), degs, barsPer });
  for (const k of Object.keys(lib)) for (const e of lib[k]) if (e.pattern) e.pattern.lib = e.name;
  return lib;
}
export const LIBRARY = build();
export const LIBRARY_COUNT = Object.values(LIBRARY).reduce((s, a) => s + a.length, 0);

const STYLE_FILTER = {
  kick: { four: /^four|disco/, gallop: /gallop|stomp/, broken: /electro|broken/, half: /half|sparse/ },
  snare: { back: /backbeat|clap-only|ghost|late|flam|double|disco|metal|clank|perc|skip|sparse|snap/, half: /half/, broken: /broken|pop-skip/ },
  hat: { offbeat: /offbeat|eighths-open|house|disco|sparse-open/, sixteen: /sixteenth|industrial|machine|ride|acid-tick|gallop/, swing: /swing|shuffle|eighths/, broken: /broken|noise|ratchet/ },
};

// weight = personality affinity × energy fit × novelty
export function pickPart(kind, rng, { mix = {}, energy = 0.6, style = null, recent = [], filter = null } = {}) {
  let pool = LIBRARY[kind] || [];
  const sf = style && STYLE_FILTER[kind] && STYLE_FILTER[kind][style];
  if (sf) { const f = pool.filter((e) => sf.test(e.name)); if (f.length) pool = f; }
  if (filter) { const f = pool.filter(filter); if (f.length) pool = f; }
  if (!pool.length) return null;
  const band = energy < 0.42 ? 'lo' : energy > 0.78 ? 'hi' : 'mid';
  const w = pool.map((e) => {
    let a = 0.12; for (const [id, x] of Object.entries(mix)) if (x > 0 && e.pers.includes(LETTER[id])) a += x;
    const ef = !e.energy ? 1 : e.energy === band ? 1.6 : 0.45;
    const rec = recent.indexOf(e.id); const nov = rec < 0 ? 1 : 0.08 + (rec / Math.max(1, recent.length)) * 0.3;
    return [e, a * ef * nov];
  });
  const e = rng.weighted(w.map(([x, y], i) => [i, y]));
  return pool[e];
}
