// COMPOSE — one rack. The instruments stand one on top of the other, all on the same time line:
// a closed one shows its music in a strip, the one you touch opens where it is, with its own face and its own way of being played.
import { BODIES, BODY_NAMES } from '../library/bodies.js';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { means, Btn, Knob, AGENT_COLORS } from '../ui/controls.jsx';
import { SoundLab, Mixer, MaskBar } from '../ui/panels.jsx';
import { NOTE_NAMES, MODES, MODE_LABEL, midiToName } from '../brain/theory.js';
import { TRACKS, TRACK_LABEL, SCENES, STYLES, DRUMS, VIEW, KINDS, addNote, sortNotes, setLen, setKey, setChord, chordLabel, chordNotes, inKey, humanise, propose, proposeChords, harmonise, fillRest, isEmpty, emptyScene, varyTrack, chorusFrom, voiceOf, LANES, REST, STEP, laneId, laneOf, setLane, blankLane, CUTS, setCut, proposeCuts, setPad, HANDS, handOf, ACCENT, slides, toggleSlide, toggleAccent, SHAPES, chordShape } from './score.js';

const COL = { ...AGENT_COLORS, drums: AGENT_COLORS.kick, cutter: '#e0b53c', master: '#a4a79f' }; const KIND_IDS = ['tri', '7', '9', 'sus2', 'sus4']; const clamp = (x, a, b) => Math.max(a, Math.min(b, x)); const LANE_C = { filter: '#8cc4dd', dirt: '#e2935a', echo: '#c3a9dc' }, CUT_C = { slice: '#b9cf62', roll: '#f2b457', stick: '#7fc3c9', stop: '#ee7358' }; means(...Object.values(CUT_C));
const LENS = [[1, '1/16'], [2, '1/8'], [4, '1/4'], [8, '1/2'], [16, '1 BAR']]; const VELS = [[0.45, 'SOFT'], [0.75, 'MID'], [1, 'HARD']];
const STYLE_LABEL = { electro: 'FRENCH ELECTRO', house: 'HOUSE', disco: 'DISCO', techno: 'TECHNO', garage: 'GARAGE', breaks: 'BREAKS', acid: 'ACID', downtempo: 'DOWNTEMPO', dark: 'DARK' };
const UNITS = [...TRACKS, 'cutter', 'master']; const NAME = { drums: 'DRUM MACHINE', bass: 'BASS', riff: 'RIFF SYNTH', stab: 'CHORD SYNTH', lead: 'LEAD SYNTH', acid: 'ACID BOX', atmos: 'PAD MACHINE', cutter: 'CUTTER', master: 'MASTER' };
const PAD_AGENT = Object.fromEntries(DRUMS.map(([n, , id]) => [n, id])); const PAD_NAME = Object.fromEntries(DRUMS.map(([n, l]) => [n, l])); const KNOB_NAME = { cutoff: 'CUT', res: 'BITE', drive: 'DIRT', decay: 'LENGTH', detune: 'DETUNE', oct: 'OCTAVE', ftype: 'TYPE', release: 'TAIL', motion: 'MOTION', fm: 'METAL', env: 'ENV' };
const STRINGS = [[43, 'G'], [38, 'D'], [33, 'A'], [-1, 'E']]; const stringOf = (n) => STRINGS.find(([lo]) => n >= lo)[1]; // the four strings of a bass

const spanOf = (track, all, small) => (small ? Math.min(VIEW[track][1] - VIEW[track][0], all ? 14 : 22) : VIEW[track][1] - VIEW[track][0]);
// where the window of notes stands when an instrument opens: where it always was, or around the notes if they are somewhere else
function homeOf(score, sid, track, all, small) {
  if (!track || track === 'drums') return 0; const lo = VIEW[track][0], span = spanOf(track, all, small); const l = score.scenes[sid].tracks[track].map((n) => n.n).sort((a, b) => a - b); if (!l.length || (l[0] >= lo && l[l.length - 1] <= lo + span)) return lo;
  return l[l.length - 1] - l[0] <= span ? Math.round((l[0] + l[l.length - 1] - span) / 2) : Math.round(l[l.length >> 1] - span / 2);
}
function rowsOf(score, sid, track, all, oct, small, home) {
  if (track === 'drums') return DRUMS.map(([n, l]) => ({ n, l, k: true }));
  const span = spanOf(track, all, small); const lo = clamp(home + oct * 12, 12, 108 - span), hi = lo + span; const used = new Set(score.scenes[sid].tracks[track].map((n) => n.n)); const out = [];
  for (let n = hi; n >= lo; n--) { const k = inKey(score.key, n); if (all || k || used.has(n)) out.push({ n, l: midiToName(n), k, root: (n - score.key.root) % 12 === 0, str: track === 'bass' ? stringOf(n) : null }); } return out;
}

// a line drawn with the finger
function Lane({ m, sc, sid, id, from, count, c }) {
  const ref = useRef(null); const drag = useRef(null); const [draft, setDraft] = useState(null); const kind = id.split('.')[0]; const P = 16 / STEP, N = count * P, S0 = from * P; const list = draft || laneOf(sc, id) || blankLane(id, sc.len); const mid = REST[kind] > 0;
  useEffect(() => { setDraft(null); drag.current = null; }, [sc, id, from]);
  const set = (e) => { const g = drag.current; if (!g) return; const r = ref.current.getBoundingClientRect(); const i = S0 + Math.floor(clamp((e.clientX - r.left) / r.width, 0, 0.9999) * N); let v = clamp(1 - (e.clientY - r.top) / r.height, 0, 1); if (mid && Math.abs(v - 0.5) < 0.07) v = 0.5; const a = g.i ?? i, va = g.v ?? v; const next = g.next.slice(); for (let k = Math.min(a, i); k <= Math.max(a, i); k++) next[k] = +(a === i ? v : va + (v - va) * (k - a) / (i - a)).toFixed(2); g.i = i; g.v = v; g.next = next; setDraft(next); };
  const up = () => { const g = drag.current; drag.current = null; if (!g) return; m.scoreEdit((x) => ({ ...x, scenes: { ...x.scenes, [sid]: setLane(x.scenes[sid], id, g.next) } })); };
  return <div className={`cp-vel cp-lane ${mid ? 'mid' : ''}`} style={{ '--c': c }} ref={ref} aria-label={`${LANES[kind][0]}: draw with the finger`} onPointerDown={(e) => { if (e.button) return; e.preventDefault(); ref.current.setPointerCapture(e.pointerId); drag.current = { next: list.slice() }; set(e); }} onPointerMove={set} onPointerUp={up} onPointerCancel={() => { drag.current = null; setDraft(null); }}>{list.slice(S0, S0 + N).map((v, i) => <s key={i} style={{ left: `${i / N * 100}%`, width: `${100 / N}%`, ...(mid ? { bottom: `${Math.min(v, 0.5) * 100}%`, height: `max(2px, ${Math.abs(v - 0.5) * 100}%)` } : { height: `max(2px, ${v * 100}%)` }) }} />)}</div>;
}

// the filter as a picture: left and right is where it closes, up is how much it bites
function Filter({ m, a, c }) {
  const ref = useRef(null); const on = useRef(false); const x = a.timbre.cutoff ?? 0.5, y = a.timbre.res ?? 0.2; const X = 8 + x * 84, P = 26 - y * 20;
  const set = (e) => { if (!on.current) return; const r = ref.current.getBoundingClientRect(); m.timbre(a.id, 'cutoff', +clamp(((e.clientX - r.left) / r.width * 100 - 8) / 84, 0, 1).toFixed(3)); m.timbre(a.id, 'res', +clamp((26 - (e.clientY - r.top) / r.height * 40) / 20, 0, 1).toFixed(3)); };
  return <div className="rk-filter" ref={ref} role="application" aria-label={`filter of ${NAME[a.id]}: drag the peak`} title="drag the peak: left dark, right bright, up it bites" onPointerDown={(e) => { if (e.button) return; e.preventDefault(); ref.current.setPointerCapture(e.pointerId); on.current = true; set(e); }} onPointerMove={set} onPointerUp={() => { on.current = false; }} onPointerCancel={() => { on.current = false; }}>
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d={`M0 26 L${X - 8} 26 Q${X - 3} 26 ${X} ${P} Q${X + 3} ${P + 6} ${X + 9} 40 L0 40Z`} fill={c} opacity="0.35" /><path d={`M0 26 L${X - 8} 26 Q${X - 3} 26 ${X} ${P} Q${X + 3} ${P + 6} ${X + 9} 40`} fill="none" stroke={c} strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg><span>FILTER</span></div>;
}

// a closed instrument: its music, small
const Strip = memo(function Strip({ list, track, len }) {
  const N = len * 16; let lo = Infinity, hi = -Infinity; for (const n of list) { lo = Math.min(lo, n.n); hi = Math.max(hi, n.n); } const idx = track === 'drums' ? new Map(DRUMS.map(([n], i) => [n, i])) : null;
  const d = list.map((n) => { const y = idx ? idx.get(n.n) * 10 + 1 : hi === lo ? 44 : 84 - (n.n - lo) / (hi - lo) * 78; const h = idx ? 8 : 12; return `M${n.t + 0.06} ${y}h${Math.max(0.5, Math.min(n.l, N - n.t) - 0.12)}v${h}h${-Math.max(0.5, Math.min(n.l, N - n.t) - 0.12)}z`; }).join('');
  return <svg viewBox={`0 0 ${N} 100`} preserveAspectRatio="none" aria-hidden="true">{Array.from({ length: len }, (_, i) => <path key={i} d={`M${i * 16} 0V100`} className="bar" />)}<path d={d} className="n" /></svg>;
});

function CutRows({ m, sc, sid, from, count, head }) {
  return <div className="rk-cuts">{Object.entries(CUTS).map(([k, [l, t]]) => <div key={k} className="rk-row"><span title={t}>{l}</span><div className="cp-cuts">{Array.from({ length: count * 4 }, (_, i) => { const b = from * 4 + i; const on = sc.cuts && sc.cuts[b] === k; return <button key={b} type="button" style={on ? { '--c': CUT_C[k] } : undefined} className={`${on ? `on ${k}` : ''} ${i % 4 === 0 ? 'bar' : ''} ${head === b ? 'now' : ''}`} aria-label={`${l} bar ${Math.floor(b / 4) + 1} beat ${b % 4 + 1}${on ? ' on' : ''}`} onClick={() => m.scoreEdit((x) => ({ ...x, scenes: { ...x.scenes, [sid]: setCut(x.scenes[sid], b, k) } }))} />; })}</div></div>)}</div>;
}

function AcidRows({ m, sid, list, from, count }) { // under the notes of the ACID BOX: two rows of keys
  const at = new Map(list.map((n, i) => [n.t, i])); const row = (l, test, fn, t) => <div className="rk-keys" title={t}>{Array.from({ length: count * 16 }, (_, k) => { const s = from * 16 + k, i = at.get(s); const on = i !== undefined && test(i); return <button key={s} type="button" disabled={i === undefined} className={`${on ? 'on' : ''} ${k % 4 === 0 ? 'beat' : ''}`} aria-label={`${l} step ${s + 1}`} onClick={() => m.editTrack(sid, 'acid', (x) => fn(x, s))} />; })}</div>;
  return <div className="rk-acid">{row('accent', (i) => list[i].v > ACCENT, toggleAccent, 'ACCENT: this note shouts')}{row('slide', (i) => slides(list, i), toggleSlide, 'SLIDE: this note runs into the next one')}</div>;
}

function Roll({ m, score, sid, track, rows, from, count, pen, pos, low, pad, setPadSel }) {
  const ref = useRef(null); const drag = useRef(null); const [draft, setDraft] = useState(null); const list = draft || score.scenes[sid].tracks[track]; const S0 = from * 16, N = count * 16, end = score.scenes[sid].len * 16; const c = COL[track]; const drums = track === 'drums', mono = track === 'acid', hand = track === 'bass' ? pen.hand : 0;
  useEffect(() => { const el = ref.current; const f = () => {}; el.addEventListener('click', f); return () => el.removeEventListener('click', f); }, []); // phones move a finger to the nearest clickable thing: without this, step 1 went to the key beside it
  useEffect(() => { setDraft(null); drag.current = null; }, [score, sid, track, from]);
  const at = (e) => { const r = ref.current.getBoundingClientRect(); const x = clamp((e.clientX - r.left) / r.width, 0, 0.9999) * N; return { x: S0 + x, t: S0 + Math.floor(x), row: rows[clamp(Math.floor((e.clientY - r.top) / r.height * rows.length), 0, rows.length - 1)], cx: e.clientX, cy: e.clientY }; };
  const put = (base, n) => addNote(mono ? base.filter((x) => x.t !== n.t) : base, n); const own = (n) => (hand ? { ...n, h: hand } : n);
  const write = (p, l) => { // what one tap writes: a hit, a note, or a chord in the chosen shape
    if (drums) return [{ t: p.t, n: p.row.n, l: 1, v: pen.vel }]; if (!pen.chord || mono) return [own({ t: p.t, n: p.row.n, l: Math.min(l, end - p.t), v: pen.vel })];
    return chordShape(chordNotes(score.key, pen.deg === null ? score.scenes[sid].chords[Math.floor(p.t / 16)] : { deg: pen.deg, kind: pen.kind }, null, track === 'atmos' ? 'atmos' : 'stab'), pen.shape, p.t, l, pen.vel, end);
  };
  const down = (e) => {
    if (e.button) return; e.preventDefault(); ref.current.setPointerCapture(e.pointerId); const p = at(e); const base = score.scenes[sid].tracks[track]; if (drums) setPadSel(p.row.n); const hit = [...base].reverse().find((n) => n.n === p.row.n && p.x >= n.t && p.x < n.t + n.l);
    if (hit) { drag.current = { kind: p.x > hit.t + hit.l - Math.min(0.35, hit.l / 3) && !drums ? 'len' : 'move', hit, base, p, moved: false }; m.preview(track, hit.n, hit.v, hit.h); return; }
    const fresh = write(p, pen.len); const next = fresh.reduce(put, base); drag.current = { kind: 'new', fresh, base, p, moved: true, next }; setDraft(next); fresh.forEach((n) => m.preview(track, n.n, n.v, n.h));
  };
  const drum = (g, p) => { // DRUM MACHINE: up and down is how hard, sideways paints more hits (or moves the one you hold)
    const dx = p.cx - g.p.cx, dy = g.p.cy - p.cy; if (!g.dir) { if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return; g.dir = Math.abs(dy) > Math.abs(dx) ? 'v' : 'h'; } g.moved = true;
    const first = g.kind === 'new' ? g.fresh[0] : g.hit; const rest = g.kind === 'new' ? g.base : g.base.filter((n) => n !== g.hit);
    if (g.dir === 'v') g.next = addNote(rest, { ...first, v: clamp(first.v + dy / 90, 0.05, 1) }); else if (g.kind === 'new') { const a = Math.min(p.t, first.t), z = Math.max(p.t, first.t); g.next = g.base; for (let t = first.t; t >= a; t -= pen.every) g.next = addNote(g.next, { ...first, t }); for (let t = first.t; t <= z; t += pen.every) g.next = addNote(g.next, { ...first, t }); } else g.next = addNote(rest, { ...first, t: clamp(first.t + p.t - g.p.t, 0, end - 1) });
    setDraft(g.next);
  };
  const move = (e) => {
    const g = drag.current; if (!g) return; const p = at(e); if (drums) return drum(g, p); const dt = p.t - g.p.t;
    if (g.kind === 'new') { if (!dt && !g.long) return; g.long = true; g.next = write(g.p, clamp(p.t - g.p.t + 1, 1, end - g.p.t)).reduce(put, g.base); setDraft(g.next); return; }
    if (!dt && p.row.n === g.p.row.n && !g.moved) return; g.moved = true; const rest = g.base.filter((n) => n !== g.hit);
    if (g.kind === 'len') g.next = addNote(rest, { ...g.hit, l: clamp(p.t - g.hit.t + 1, 1, end - g.hit.t) }); else { const n = p.row.n; if (n !== g.last) { g.last = n; if (n !== g.hit.n) m.preview(track, n, g.hit.v, g.hit.h); } const t = clamp(g.hit.t + dt, 0, end - 1); g.next = put(rest, { ...g.hit, t, n, l: Math.min(g.hit.l, end - t) }); }
    setDraft(g.next);
  };
  const up = () => { const g = drag.current; drag.current = null; if (!g) return; const next = g.moved ? g.next : g.base.filter((n) => (pen.chord && !drums ? n.t !== g.hit.t : n !== g.hit)); if (!next) return; setDraft(next); m.editTrack(sid, track, () => next); };
  const vel = useRef(null); const [vd, setVd] = useState(null); const vlist = vd || list; const steps = [...new Map(vlist.filter((n) => n.t >= S0 && n.t < S0 + N).map((n) => [n.t, Math.max(...vlist.filter((x) => x.t === n.t).map((x) => x.v))])).entries()];
  const setV = (e) => { const r = vel.current.getBoundingClientRect(); const t = S0 + Math.floor(clamp((e.clientX - r.left) / r.width, 0, 0.9999) * N), v = +clamp(1 - (e.clientY - r.top) / r.height, 0.05, 1).toFixed(2); const cur = velDrag.current; if (!cur) return; cur.next = cur.next.map((n) => (n.t === t ? { ...n, v } : n)); setVd(cur.next); }; const velDrag = useRef(null);
  const velUp = () => { const g = velDrag.current; velDrag.current = null; if (g && g.next !== g.base) m.editTrack(sid, track, () => g.next); setVd(null); };
  const head = pos && pos.section && pos.section.scene === sid && m.s.composing ? pos.section.barInSection * 16 + pos.step - S0 : -1; const idx = new Map(rows.map((r, i) => [r.n, i]));
  return (
    <div className={`cp-roll ${drums ? 'drums' : ''}`} style={{ '--c': c, '--n': N, '--r': rows.length }}>
      <div className="cp-keys">{rows.map((r, i) => <button key={r.n} type="button" className={`${r.root ? 'root' : ''} ${r.k ? '' : 'out'} ${drums && pad === r.n ? 'pad' : ''} ${r.str && i && rows[i - 1].str !== r.str ? 'string' : ''}`} aria-label={`play ${r.l}`} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); if (drums) setPadSel(r.n); m.liveOn(track, r.n, pen.vel); }} onPointerUp={() => m.liveOff(track, r.n)} onPointerCancel={() => m.liveOff(track, r.n)}>{r.str && (!i || rows[i - 1].str !== r.str) ? <i>{r.str} STRING</i> : null}<b>{r.l}</b></button>)}</div>
      <div className="cp-grid" ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setDraft(null); }} role="application" aria-label={`notes of ${TRACK_LABEL[track]}`}>
        {rows.map((r, i) => <React.Fragment key={r.n}>{(r.root || !r.k) && !drums ? <u className={r.root ? 'root' : 'out'} style={{ top: `${i / rows.length * 100}%`, height: `${100 / rows.length}%` }} /> : null}{r.str && i && rows[i - 1].str !== r.str ? <u className="string" style={{ top: `${i / rows.length * 100}%` }} /> : null}</React.Fragment>)}
        {!drums && score.scenes[sid].tracks.drums.filter((n) => n.n === 36 && n.t >= S0 && n.t < S0 + N).map((n) => <q key={`k${n.t}`} style={{ left: `${(n.t - S0) / N * 100}%`, width: `${100 / N}%` }} />)}
        {list.map((n) => { const i = idx.get(n.n); const a = Math.max(n.t, S0), z = Math.min(n.t + n.l, S0 + N); if (i === undefined || z <= a) return null; const H = 100 / rows.length; return <s key={`${n.t}:${n.n}`} className={n.h === 3 ? 'mute' : n.h === 2 ? 'slap' : ''} style={{ left: `${(a - S0) / N * 100}%`, width: `${(z - a) / N * 100}%`, ...(drums ? { top: `${i * H + H * 0.92 * (1 - Math.max(0.16, n.v)) + H * 0.04}%`, height: `${H * 0.92 * Math.max(0.16, n.v)}%` } : { top: `${i * H}%`, height: `${H}%`, opacity: 0.35 + n.v * 0.65 }) }} />; })}
        {head >= 0 && head < N && <em style={{ left: `${head / N * 100}%`, width: `${100 / N}%` }} />}
      </div>
      {!drums && <><span className="cp-vl">{low === 'acid' ? <><b>ACCENT</b><b>SLIDE</b></> : low === 'vel' ? 'VELOCITY' : 'FILTER'}</span>
      {low === 'acid' ? <AcidRows m={m} sid={sid} list={list} from={from} count={count} /> : low === 'cut' ? <Lane m={m} sc={score.scenes[sid]} sid={sid} id={laneId('cut', track)} from={from} count={count} c={c} /> :
      <div className="cp-vel" ref={vel} onPointerDown={(e) => { vel.current.setPointerCapture(e.pointerId); const base = score.scenes[sid].tracks[track]; velDrag.current = { base, next: base }; setV(e); }} onPointerMove={(e) => velDrag.current && setV(e)} onPointerUp={velUp} onPointerCancel={velUp} aria-label="velocity: drag the bars">{steps.map(([t, v]) => <s key={t} style={{ left: `${(t - S0) / N * 100}%`, width: `${100 / N}%`, height: `${v * 100}%` }} />)}</div>}</>}
    </div>
  );
}

export function Composer({ m, s, st, pos, mobile }) {
  const score = s.score; const [sid, setSid] = useState('A'); const [open, setOpen] = useState('bass'); const [pen, setPen] = useState({ len: 2, vel: 0.75, chord: false, deg: null, kind: 'tri', shape: 'whole', every: 2, hand: 0 }); const [all, setAll] = useState(false); const [oct, setOct] = useState(0); const [bar, setBar] = useState(0); const [view, setView] = useState('sound'); const [sel, setSel] = useState('kick'); const [low0, setLow] = useState('vel'); const [pad, setPadSel] = useState(36); const [more, setMore] = useState(false); const [tools, setTools] = useState(false); const [step, setStep] = useState(0);
  const [short, setShort] = useState(() => window.innerHeight <= 1000); useEffect(() => { const f = () => setShort(window.innerHeight <= 1000); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []); // a low screen shows fewer notes at a time: ▼ ▲ move them
  const track = TRACKS.includes(open) ? open : null; const low = low0 === 'acid' && open !== 'acid' ? 'vel' : low0;
  const sc = score.scenes[sid]; const list = track ? sc.tracks[track] : []; const c = COL[open]; const from = mobile ? Math.min(bar, sc.len - 1) : 0, count = mobile ? 1 : sc.len; const small = mobile || short; const home = useMemo(() => homeOf(score, sid, track, all, small), [sid, track, all, small, score.tries, s.taking]); const rows = useMemo(() => (track ? rowsOf(score, sid, track, all, oct, small, home) : []), [score, sid, track, all, oct, small, home]); // writing never moves the window under the finger
  const seen = list.filter((n) => n.t < (from + count) * 16 && n.t + n.l > from * 16); const above = track && track !== 'drums' ? seen.filter((n) => n.n > rows[0].n).length : 0, below = track && track !== 'drums' ? seen.filter((n) => n.n < rows[rows.length - 1].n).length : 0;
  const playing = s.playing && s.composing; const agent = track && track !== 'drums' ? st.agents.find((a) => a.id === track) : null; const hand = pen.hand || (score.slap ? 2 : 1); const thePen = { ...pen, hand };
  const keep = useRef('bass'); if (track) keep.current = track; useEffect(() => { m.composeFocus(sid, keep.current, pen.vel, oct); }, [m, sid, track, pen.vel, oct]); const unit = useRef(null); const moved = useRef(false); useEffect(() => { if (mobile && moved.current && unit.current) unit.current.scrollIntoView({ block: 'start' }); }, [open, mobile]);
  const pick = (t) => { if (t === open) return; moved.current = true; setOpen(t); setOct(0); setLow(t === 'acid' ? 'acid' : 'vel'); if (TRACKS.includes(t)) setPen((p) => ({ ...p, chord: t === 'stab' || t === 'atmos', deg: null, shape: 'whole', len: t === 'atmos' ? 16 : 2 })); };
  const bump = (sx, key) => ({ ...sx, tries: { ...sx.tries, [key]: (sx.tries[key] || 0) + 1 } }); const setScene = (fn) => m.scoreEdit((x) => ({ ...x, scenes: { ...x.scenes, [sid]: fn(x.scenes[sid], x) } }));
  const doPropose = () => m.scoreEdit((x) => { const k = x.tries[`${sid}.${track}`] || 0; return bump({ ...x, scenes: { ...x.scenes, [sid]: { ...sc, tracks: { ...sc.tracks, [track]: propose(x, sid, track, k) } } } }, `${sid}.${track}`); });
  const chordsFrom = () => { const h = harmonise(score, sid); if (!h) return m.toast('Write a melody first (LEAD, RIFF or ACID): the chords are found under it'); setScene((x) => ({ ...x, chords: h })); };
  const voice = voiceOf(sc); const redo = (key, fn) => m.scoreEdit((x) => { const s2 = fn(x, x.tries[key] || 0); return s2 ? bump(s2, key) : x; }); const orig = useRef({});
  const doVary = () => { const key = `${sid}.${track}.vary`; const o = orig.current[key]; const base = o && o.made === list ? o.base : list; let made = null; redo(key, (x, k) => { made = varyTrack({ ...x, scenes: { ...x.scenes, [sid]: { ...sc, tracks: { ...sc.tracks, [track]: base } } } }, sid, track, k); return { ...x, scenes: { ...x.scenes, [sid]: { ...x.scenes[sid], tracks: { ...x.scenes[sid].tracks, [track]: made } } } }; }); orig.current[key] = { base, made }; }; // every press is another variation of what YOU wrote, not a variation of a variation
  const full = (x) => TRACKS.some((t) => score.scenes[x].tracks[t].length); const mass = (x) => TRACKS.reduce((n, t) => n + score.scenes[x].tracks[t].reduce((q, v) => q + v.v, 0), 0) / score.scenes[x].len; const top = Math.max(1, ...SCENES.map(mass));
  const free = SCENES.find((x) => x !== sid && !full(x)); const chorusTo = sid !== 'B' && !full('B') ? 'B' : free; const at = Math.min(step, score.order.length - 1);
  const sel2 = (label, value, on, opts, w) => <label className="cp-sel"><i>{label}</i><select className="plastic" aria-label={label} value={value} style={{ width: w }} onChange={(e) => on(e.target.value)}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  const octave = (d) => m.editTrack(sid, track, (l) => sortNotes(l.map((n) => ({ ...n, n: clamp(n.n + d, 12, 108) })))); const swap = (id, l) => <span key={id} className="cp-step"><Btn size="xs" c="#fff" aria-label={`previous ${id} sound`} onClick={() => m.nextSound(id, -1)}>◀</Btn><b className="cp-snd">{l}</b><Btn size="xs" c="#fff" aria-label={`next ${id} sound`} onClick={() => m.nextSound(id, 1)}>▶</Btn></span>;
  const mix = (id, name) => ['vol', 'pan', 'dly', 'rev'].map((p) => <Knob key={p} small size={32} label={{ vol: 'VOLUME', pan: 'LEFT·RIGHT', dly: 'ECHO', rev: 'ROOM' }[p]} title={`${name}: ${{ vol: 'volume', pan: 'left or right', dly: 'echo', rev: 'room' }[p]}`} value={p === 'pan' ? (st.mixer[id].pan + 1) / 2 : st.mixer[id][p] ?? 0.5} c={COL[id]} onChange={(v) => m.act({ type: 'mix', agent: id, prop: p, value: p === 'pan' ? +(v * 2 - 1).toFixed(2) : v })} />);
  const headBeat = pos && playing && pos.section && pos.section.scene === sid ? pos.section.barInSection * 4 + Math.floor(pos.step / 4) : -1; const line = pos && playing && pos.section && pos.section.scene === sid ? (pos.section.barInSection * 16 + pos.step) / (sc.len * 16) * 100 : -1;
  const body = (u) => {
    if (u === 'master') return <div className="rk-body rk-master"><div className="cp-bar"><span className="cp-tag">SOUND MASK</span><MaskBar m={m} st={st} /><span className="rk-gap" /><div className="btn-row">{[['sound', 'SOUND LAB'], ['mix', 'MIXER']].map(([id, l]) => <Btn key={id} size="xs" c="#fff04a" on={view === id} onClick={() => setView(id)}>{l}</Btn>)}</div></div>{view === 'sound' ? <SoundLab m={m} st={st} selected={sel} setSelected={setSel} withMixer={false} bare /> : <div className="mixer-scroll"><Mixer m={m} st={st} /></div>}</div>;
    if (u === 'cutter') return <div className="rk-body rk-cutter"><div className="cp-bar"><span className="rk-note">Cuts and movements of the whole mix, on your own music</span><span className="rk-gap" /><Btn size="sm" c="#b86bff" title="the machine places the cuts. Press again for another idea" onClick={() => redo(`${sid}.cuts`, (x, k) => ({ ...x, scenes: { ...x.scenes, [sid]: proposeCuts(x.scenes[sid], k) } }))}>✦ PLACE THE CUTS</Btn><Btn size="xs" c="#ff2a4f" disabled={!sc.cuts} onClick={() => setScene((x) => { const y = { ...x }; delete y.cuts; return y; })}>NO CUTS</Btn></div>
      <CutRows m={m} sc={sc} sid={sid} from={from} count={count} head={headBeat} />
      {['filter', 'dirt', 'echo'].map((k) => <div key={k} className="rk-row rk-lane"><span title={LANES[k][1]}>{k.toUpperCase()}<Btn size="xs" c="#ff2a4f" aria-label={`${k} flat`} disabled={!laneOf(sc, k)} title="back to no movement" onClick={() => setScene((x) => setLane(x, k, null))}>FLAT</Btn></span><Lane m={m} sc={sc} sid={sid} id={k} from={from} count={count} c={LANE_C[k]} /></div>)}</div>;
    const own = PAD_AGENT[pad]; const p = (score.kit && score.kit[pad]) || {};
    return <div className="rk-body">
      <div className="cp-bar rk-sound">
        {u === 'drums' ? <>{[['on', 'on', 'NEW', 'short, dry, heavy'], ['off', 'on', 'BEFORE', 'the drums of the previous version'], ['off', 'off', 'CLASSIC', 'the first drums']].map(([k, r, l, t]) => <Btn key={l} size="xs" c="#fff" title={t} on={!!st.kit === (k === 'on') && (k === 'on' || !!st.snr === (r === 'on'))} onClick={() => { if (!!st.kit !== (k === 'on')) m.act({ type: 'kit', value: k }); if (!!st.snr !== (r === 'on')) m.act({ type: 'snr', value: r }); }}>{l}</Btn>)}<span className="rk-gap" />{['kick', 'snare', 'hat'].map((id) => swap(id, id === 'hat' ? 'METAL' : id.toUpperCase()))}</>
          : <>{BODIES[u] && [0, ...BODIES[u]].map((b) => <Btn key={b} size="xs" c={c} title="another instrument plays these notes" on={agent.body === b} onClick={() => m.setBody(agent, b)}>{BODY_NAMES[b]}</Btn>)}<span className="rk-gap" />{swap(u, agent.preset || '—')}</>}
      </div>
      <div className="rk-knobs">
        {u === 'drums' ? <><b className="rk-pad">{PAD_NAME[pad]}</b>{st.kit && pad !== 39 ? [['tune', 'TUNE'], ['decay', 'LENGTH'], ['drive', 'DIRT']].map(([k, l]) => <Knob key={k} small size={32} label={l} title={`${PAD_NAME[pad]} only: in the middle it is as designed`} value={p[k] ?? 0.5} def={0.5} c={c} onChange={(v) => m.scoreEdit((x) => setPad(x, pad, k, v), false)} />) : <span className="rk-note">{pad === 39 ? 'the clap is as it was' : 'TUNE, LENGTH and DIRT of each drum: with NEW'}</span>}<i className="rk-bar" />{mix(own, own)}</>
          : <><Filter m={m} a={agent} c={c} />{Object.entries(agent.timbre).filter(([k]) => k !== 'cutoff' && k !== 'res').map(([k, v]) => <Knob key={k} small size={32} label={KNOB_NAME[k] || k.toUpperCase()} value={v} c={c} onChange={(nv) => m.timbre(u, k, nv)} />)}<i className="rk-bar" />{mix(u, NAME[u])}</>}
      </div>
      {(u === 'stab' || u === 'atmos') && <div className="cp-bar rk-chords"><Btn size="xs" c={c} on={pen.chord && pen.deg === null} title="a tap writes the chord of that bar" onClick={() => setPen({ ...pen, chord: true, deg: null })}>THE BAR’S</Btn>{[0, 1, 2, 3, 4, 5, 6].map((d) => <Btn key={d} size="sm" c={c} className="rk-ch" on={pen.chord && pen.deg === d} title="hear it; then tap the grid to write it" onClick={() => { setPen({ ...pen, chord: true, deg: d }); m.previewChord({ deg: d, kind: pen.kind }, u); }}>{chordLabel(score.key, { deg: d, kind: pen.kind })}</Btn>)}
        {sel2('COLOUR', pen.kind, (k) => { setPen({ ...pen, kind: k }); if (pen.deg !== null) m.previewChord({ deg: pen.deg, kind: k }, u); }, KIND_IDS.map((k) => [k, KINDS[k][0] || 'PLAIN']), 72)}<span className="cp-tag">AS</span>{SHAPES.map(([k, l, t]) => <Btn key={k} size="xs" c={c} title={t} on={pen.chord && pen.shape === k} onClick={() => setPen({ ...pen, chord: true, shape: k })}>{l}</Btn>)}<Btn size="xs" c={c} on={!pen.chord} title="one note at a time" onClick={() => setPen({ ...pen, chord: false })}>ONE NOTE</Btn></div>}
      <div className="cp-bar cp-pen">
        {u === 'drums' ? <><span className="cp-tag" title="drag sideways to write many hits">PAINT EVERY</span>{LENS.slice(0, 3).map(([v, l]) => <Btn key={v} size="xs" c="#fff" on={pen.every === v} onClick={() => setPen({ ...pen, every: v })}>{l}</Btn>)}</> : <>{LENS.map(([v, l]) => <Btn key={v} size="xs" c="#fff" on={pen.len === v} onClick={() => setPen({ ...pen, len: v })}>{l}</Btn>)}</>}
        {VELS.map(([v, l]) => <Btn key={l} size="xs" c="#ff7a1a" on={pen.vel === v} onClick={() => setPen({ ...pen, vel: v })}>{l}</Btn>)}
        {u === 'bass' && <><span className="cp-tag">HAND</span>{HANDS.map(([h, l, t]) => <Btn key={h} size="xs" c={c} title={t} on={hand === h} onClick={() => setPen({ ...pen, hand: h })}>{l}</Btn>)}<Btn size="xs" c="#fff" disabled={!list.length || list.every((n) => handOf(score, n) === hand)} title="this hand plays all the notes of this part" onClick={() => m.editTrack(sid, 'bass', (l) => l.map((n) => ({ ...n, h: hand })))}>ALL NOTES</Btn></>}
        {['riff', 'lead'].includes(u) && <Btn size="xs" c={c} on={pen.chord} title="one tap writes the whole chord of that bar" onClick={() => setPen({ ...pen, chord: !pen.chord, deg: null })}>CHORD</Btn>}
        {u !== 'drums' && <><Btn size="xs" c="#c6ff00" on={!all} title="only the notes of the scale: nothing can sound wrong" onClick={() => setAll(!all)}>{all ? 'ALL KEYS' : 'IN KEY'}</Btn><Btn size="xs" c="#fff" aria-label="show lower notes" className={below ? 'used' : ''} title={below ? `${below} notes are lower than what you see` : 'show lower notes'} onClick={() => setOct(Math.max(-3, oct - 1))}>▼{below ? ` ${below}` : ''}</Btn><Btn size="xs" c="#fff" aria-label="show higher notes" className={above ? 'used' : ''} title={above ? `${above} notes are higher than what you see` : 'show higher notes'} onClick={() => setOct(Math.min(3, oct + 1))}>▲{above ? ` ${above}` : ''}</Btn>
          <span className="cp-tag">DRAW</span>{[...(u === 'acid' ? [['acid', 'STEPS', 'accent and slide of every step']] : []), ['vel', 'VELOCITY', 'how hard every note is played'], ['cut', 'FILTER', LANES.cut[1]]].map(([k, l, t]) => <Btn key={k} size="xs" c={k === 'cut' ? c : '#fff'} title={t} on={low === k} className={k === 'cut' && laneOf(sc, laneId('cut', u)) ? 'used' : ''} onClick={() => setLow(k)}>{l}</Btn>)}{low === 'cut' && <Btn size="xs" c="#ff2a4f" disabled={!laneOf(sc, laneId('cut', u))} title="back to no movement" onClick={() => setScene((x) => setLane(x, laneId('cut', u), null))}>FLAT</Btn>}</>}
        <span className="rk-gap" />
        <Btn size="sm" c={c} title="the machine writes this instrument around what is already on the page. Press again for another idea" onClick={doPropose}>✦ PROPOSE {TRACK_LABEL[u]}</Btn>
        <Btn size="xs" c="#b86bff" disabled={!list.length} title={u === 'drums' ? 'your beat stays, the last bar becomes a fill. Press again for another one' : 'your idea told again: the first half stays as you wrote it, the second half changes. Press again for another one'} onClick={doVary}>{u === 'drums' ? '✦ FILL' : '✦ VARY'}</Btn>
        <Btn size="xs" c="#fff" aria-expanded={tools} title="human touch, octave, clear" onClick={() => setTools(!tools)}>{tools ? 'EDIT ◂' : 'EDIT ▸'}</Btn>
        {tools && <><Btn size="xs" c="#fff" disabled={!list.length} title="stronger and softer notes, like a hand" onClick={() => m.editTrack(sid, u, (l) => humanise(l, `${Date.now()}`))}>HUMAN</Btn>
        {u !== 'drums' && <><Btn size="xs" c="#fff" disabled={!list.length} title="all the notes one octave down" onClick={() => octave(-12)}>OCT −</Btn><Btn size="xs" c="#fff" disabled={!list.length} title="all the notes one octave up" onClick={() => octave(12)}>OCT +</Btn></>}
        <Btn size="xs" c="#ff2a4f" disabled={!list.length} onClick={() => m.editTrack(sid, u, () => [])}>CLEAR</Btn></>}
      </div>
      <Roll low={low} m={m} score={score} sid={sid} track={u} rows={rows} from={from} count={count} pen={thePen} pos={pos} pad={pad} setPadSel={setPadSel} />
    </div>;
  };
  const pages = mobile && open !== 'master' && <div className="cp-bar cp-pages"><span className="cp-tag">BAR</span>{sc.chords.map((_, i) => <Btn key={i} size="sm" c="#fff" aria-label={`bar ${i + 1}`} on={from === i} onClick={() => setBar(i)}>{i + 1}</Btn>)}</div>;
  return (
    <section className="zone cp-zone" aria-label="COMPOSE">
      <div className="cp">
        <div className="cp-bar cp-go">
          <Btn size="sm" c="#c6ff00" on={playing && s.composing === 'scene'} onClick={() => (playing && s.composing === 'scene' ? m.stop() : m.playScore('scene'))}>{playing && s.composing === 'scene' ? '■' : '▶'} PART {sid}</Btn>
          <Btn size="sm" c="#c6ff00" on={playing && s.composing === 'song'} onClick={() => (playing && s.composing === 'song' ? m.stop() : m.playScore('song'))}>{playing && s.composing === 'song' ? '■' : '▶'} SONG</Btn>
          <Btn size="sm" c="#ff2a4f" on={s.noteRec} className={s.noteRec ? 'pulse' : ''} title="play the keys A–L, the note names or a MIDI keyboard: what you play is written on the page" onClick={() => m.setNoteRec(!s.noteRec)}>● WRITE WHAT I PLAY</Btn>
          <Btn size="xs" c="#fff" disabled={!s.canUndo} onClick={() => m.scoreUndo()}>UNDO</Btn><Btn size="xs" c="#fff" disabled={!s.canRedo} onClick={() => m.scoreRedo()}>REDO</Btn>
          <span className="rk-gap" />
          <Btn size="sm" c="#b86bff" title="your notes stay: the machine writes only the instruments that are still empty in this part" onClick={() => m.scoreEdit((x) => bump(fillRest(x, sid, x.tries[`${sid}.all`] || 0), `${sid}.all`))}>✦ FILL THE REST</Btn>
          <Btn size="sm" c="#ffb300" title="the song the machine is playing becomes a page you can change" disabled={!!s.taking} onClick={async () => { if (await m.takeSong()) { setSid('A'); setBar(0); setStep(Math.max(0, m.s.score.order.indexOf('A'))); } }}>{s.taking ? 'TAKING…' : 'TAKE THE MACHINE’S SONG'}</Btn>
          <Btn size="sm" c="#fff" aria-expanded={more} title="tempo, key, style, files" onClick={() => setMore(!more)}>{more ? 'LESS' : 'MORE'}</Btn>
        </div>
        {(more || !mobile) && <div className={`cp-bar rk-more ${more ? '' : 'calm'}`}>
          <span className="cp-step"><Btn size="xs" c="#fff" aria-label="slower" onClick={() => m.scoreEdit((x) => ({ ...x, bpm: Math.max(60, x.bpm - 1) }))}>−</Btn><b>{score.bpm} BPM</b><Btn size="xs" c="#fff" aria-label="faster" onClick={() => m.scoreEdit((x) => ({ ...x, bpm: Math.min(190, x.bpm + 1) }))}>+</Btn></span>
          {sel2('KEY', score.key.root, (v) => m.scoreEdit((x) => setKey(x, { ...x.key, root: +v })), NOTE_NAMES.map((n, i) => [i, n]), 46)}
          {sel2('SCALE', score.key.mode, (v) => m.scoreEdit((x) => setKey(x, { ...x.key, mode: v })), Object.keys(MODES).map((k) => [k, MODE_LABEL[k]]), 88)}
          {sel2('SWING', Math.round(score.swing * 100), (v) => m.scoreEdit((x) => ({ ...x, swing: +v / 100 })), [...new Set([0, 6, 12, 18, 24, 30, Math.round(score.swing * 100)])].sort((a, b) => a - b).map((v) => [v, v ? `${v}%` : 'NONE']), 62)}
          {sel2('STYLE', score.style, (v) => m.scoreEdit((x) => ({ ...x, style: v })), STYLES.map((k) => [k, STYLE_LABEL[k]]), 118)}
          <Btn size="xs" c="#ff7a1a" on={st.touch === 'live'} title="on: a harder note is also brighter; off: only louder" onClick={() => m.act({ type: 'touch', value: st.touch === 'live' ? 'flat' : 'live' })}>TOUCH {st.touch === 'live' ? 'LIVE' : 'FLAT'}</Btn>
          {more && <><span className="rk-gap" /><Btn size="xs" c="#fff" disabled={isEmpty(score)} title="UNDO brings it back" onClick={() => { m.blankScore(); setSid('A'); setBar(0); setStep(0); }}>BLANK PAGE</Btn>
            <Btn size="xs" c="#fff" on={!!s.midiIn} onClick={() => m.midiOn()}>{s.midiIn ? `MIDI: ${s.midiIn}` : 'MIDI KEYBOARD'}</Btn><Btn size="xs" c="#fff" disabled={isEmpty(score)} onClick={() => m.scoreToDaw()}>→ DAW</Btn><Btn size="xs" c="#fff" disabled={isEmpty(score)} onClick={() => m.scoreMidi()}>MIDI FILE</Btn><Btn size="xs" c="#fff" disabled={isEmpty(score)} onClick={() => m.scoreWav()}>WAV</Btn></>}
        </div>}
        <div className="rk-song">
          <div className="cp-bar rk-parts"><span className="cp-tag">PART</span>{SCENES.map((x) => <Btn key={x} size="sm" c={full(x) ? '#00e5ff' : '#8f7fb0'} on={sid === x} className={full(x) ? 'used' : ''} aria-label={`part ${x}`} onClick={() => { setSid(x); setBar(0); }}>{x}</Btn>)}
            <Btn size="xs" c="#fff" title="4 or 8 bars: doubling repeats what is there" onClick={() => setScene((x) => setLen(x, x.len === 4 ? 8 : 4))}>{sc.len} BARS</Btn>
            <Btn size="xs" c="#fff" disabled={!free || !full(sid)} title="copy this part into the next free one, then change it" onClick={() => { m.scoreEdit((x) => ({ ...x, scenes: { ...x.scenes, [free]: structuredClone(x.scenes[sid]) } })); setSid(free); }}>COPY{free ? ` → ${free}` : ''}</Btn>
            <Btn size="xs" c="#b86bff" disabled={!voice || !chorusTo} title="your melody becomes a chorus in a free part: higher, easier to remember, with its own chords, drums, bass and stabs. This part is not touched" onClick={() => { redo(`${chorusTo}.chorus`, (x, k) => chorusFrom(x, sid, chorusTo, k)); setSid(chorusTo); setBar(0); pick(voice); }}>✦ CHORUS FROM THIS{chorusTo ? ` → ${chorusTo}` : ''}</Btn>
            <Btn size="xs" c="#fff" disabled={!full(sid)} onClick={() => setScene((x) => emptyScene(x.len))}>EMPTY</Btn></div>
          <div className="rk-order" aria-label="the whole song: wide = long, tall = full">{score.order.map((x, i) => <button key={i} type="button" className={`${at === i ? 'sel' : ''} ${playing && s.composing === 'song' && pos && pos.section && pos.section.at === i ? 'now' : ''}`} style={{ flexGrow: score.scenes[x].len }} aria-pressed={at === i} title={`part ${x}: ${score.scenes[x].len} bars`} aria-label={`song step ${i + 1}, part ${x}`} onClick={() => { setStep(i); setSid(x); setBar(0); }}><s style={{ height: `${Math.round(18 + 82 * mass(x) / top)}%` }} /><b>{x}</b></button>)}</div>
          <div className="cp-bar rk-edit"><Btn size="xs" c="#fff" title="add the part you are looking at after the chosen step of the song" onClick={() => { m.scoreEdit((x) => ({ ...x, order: [...x.order.slice(0, at + 1), sid, ...x.order.slice(at + 1)].slice(0, 64) })); setStep(Math.min(63, at + 1)); }}>+ {sid}</Btn><Btn size="xs" c="#ff2a4f" disabled={score.order.length < 2} title="take the chosen step out of the song; the part stays" onClick={() => { m.scoreEdit((x) => ({ ...x, order: x.order.filter((_, k) => k !== at) })); setStep(Math.max(0, at - 1)); }}>REMOVE</Btn></div>
        </div>
        {pages}
        <div className="cp-chords"><span>CHORDS<Btn size="xs" c="#b86bff" aria-label="propose chords" title="a progression in this key, in the chosen style. Press again for another one" onClick={() => m.scoreEdit((x) => bump({ ...x, scenes: { ...x.scenes, [sid]: { ...x.scenes[sid], chords: proposeChords(x, sid, x.tries[`${sid}.chords`] || 0) } } }, `${sid}.chords`))}>✦</Btn><Btn size="xs" c="#b86bff" aria-label="chords from my melody" title="the chords that fit the melody you wrote" onClick={chordsFrom}>♪</Btn></span>{sc.chords.slice(from, from + count).map((ch, i) => { const b = from + i; return <div key={b} className={pos && m.s.composing && pos.section && pos.section.scene === sid && pos.section.barInSection === b ? 'now' : ''}>
          <select className="plastic" aria-label={`chord of bar ${b + 1}`} value={ch.deg} onChange={(e) => { const nc = { ...ch, deg: +e.target.value }; m.scoreEdit((x) => setChord(x, sid, b, nc)); m.previewChord(nc); }}>{[0, 1, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{chordLabel(score.key, { deg: d, kind: 'tri' })}</option>)}</select>
          <select className="plastic" aria-label={`colour of the chord of bar ${b + 1}`} value={ch.kind} onChange={(e) => { const nc = { ...ch, kind: e.target.value }; m.scoreEdit((x) => setChord(x, sid, b, nc)); m.previewChord(nc); }}>{KIND_IDS.map((k) => <option key={k} value={k}>{KINDS[k][0] || '·'}</option>)}</select></div>; })}</div>
        <div className="rack">{UNITS.map((u) => { const mine = TRACKS.includes(u); const is = open === u; const lit = mine ? sc.tracks[u].length : u === 'cutter' && (sc.cuts || Object.keys(sc.moves || {}).some((k) => LANES[k])); return <div key={u} ref={is ? unit : null} className={`cp-unit ${is ? 'open' : ''}`} style={{ '--c': COL[u] }}>
          <div className="rk-front"><span className="rk-id"><button type="button" className="cp-name" aria-expanded={is} onClick={() => pick(u)}><i className={lit ? 'lit' : ''} />{NAME[u]}</button>{mine && <button type="button" className={`rk-m ${score.mute[u] ? 'on' : ''}`} aria-label={`mute ${TRACK_LABEL[u]}`} onClick={() => m.scoreEdit((x) => ({ ...x, mute: { ...x.mute, [u]: !x.mute[u] } }), false)}>M</button>}</span>
            {!is && <div className={`rk-strip ${mine && score.mute[u] ? 'muted' : ''}`} aria-hidden="true" onClick={() => pick(u)}>{mine ? <Strip list={sc.tracks[u]} track={u} len={sc.len} /> : u === 'cutter' ? <svg viewBox={`0 0 ${sc.len * 4} 100`} preserveAspectRatio="none">{Object.entries(sc.cuts || {}).map(([b, k]) => <rect key={b} x={+b + 0.05} y="15" width="0.9" height="70" fill={CUT_C[k]} />)}</svg> : <span>mask, sound lab, mixer</span>}{line >= 0 && u !== 'master' && <em style={{ left: `${line}%` }} />}</div>}</div>
          {is && body(u)}</div>; })}</div>
      </div>
    </section>
  );
}
