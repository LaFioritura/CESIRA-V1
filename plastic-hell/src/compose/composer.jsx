// COMPOSE — the page where YOU write. The roll never scrolls: a computer shows the whole scene, a phone one bar at a time.
import { BODIES, BODY_NAMES } from '../library/bodies.js';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { means, Btn, Zone, AGENT_COLORS } from '../ui/controls.jsx';
import { SoundLab, Mixer, MaskBar } from '../ui/panels.jsx';
import { NOTE_NAMES, MODES, MODE_LABEL, midiToName } from '../brain/theory.js';
import { TRACKS, TRACK_LABEL, SCENES, STYLES, DRUMS, VIEW, KINDS, addNote, sortNotes, setLen, setKey, setChord, chordLabel, chordNotes, inKey, humanise, propose, proposeChords, harmonise, fillRest, isEmpty, emptyScene, varyTrack, chorusFrom, voiceOf, LANES, REST, STEP, laneId, laneOf, setLane, blankLane, CUTS, setCut, proposeCuts } from './score.js';

const COL = { ...AGENT_COLORS, drums: AGENT_COLORS.kick }; const KIND_IDS = ['tri', '7', '9', 'sus2', 'sus4']; const clamp = (x, a, b) => Math.max(a, Math.min(b, x)); const LANE_C = { filter: '#8cc4dd', dirt: '#e2935a', echo: '#c3a9dc' }, CUT_C = { slice: '#b9cf62', roll: '#f2b457', stick: '#7fc3c9', stop: '#ee7358' }; means(...Object.values(CUT_C));
const LENS = [[1, '1/16'], [2, '1/8'], [4, '1/4'], [8, '1/2'], [16, '1 BAR']]; const VELS = [[0.45, 'SOFT'], [0.75, 'MID'], [1, 'HARD']];
const STYLE_LABEL = { electro: 'FRENCH ELECTRO', house: 'HOUSE', disco: 'DISCO', techno: 'TECHNO', garage: 'GARAGE', breaks: 'BREAKS', acid: 'ACID', downtempo: 'DOWNTEMPO', dark: 'DARK' };

function rowsOf(score, sid, track, all, oct, small) {
  if (track === 'drums') return DRUMS.map(([n, l]) => ({ n, l, k: true }));
  const [lo0, hi0] = VIEW[track]; const span = small ? Math.min(hi0 - lo0, 22) : hi0 - lo0; const lo = clamp(lo0 + oct * 12, 12, 108 - span), hi = lo + span; const used = new Set(score.scenes[sid].tracks[track].map((n) => n.n)); const out = [];
  for (let n = hi; n >= lo; n--) { const k = inKey(score.key, n); if (all || k || used.has(n)) out.push({ n, l: midiToName(n), k, root: (n - score.key.root) % 12 === 0 }); } return out;
}

// what is under the notes: velocity, a movement drawn with the finger, or the cuts
function Lane({ m, sc, sid, id, from, count, c }) {
  const ref = useRef(null); const drag = useRef(null); const [draft, setDraft] = useState(null); const kind = id.split('.')[0]; const P = 16 / STEP, N = count * P, S0 = from * P; const list = draft || laneOf(sc, id) || blankLane(id, sc.len); const mid = REST[kind] > 0;
  useEffect(() => { setDraft(null); drag.current = null; }, [sc, id, from]);
  const set = (e) => { const g = drag.current; if (!g) return; const r = ref.current.getBoundingClientRect(); const i = S0 + Math.floor(clamp((e.clientX - r.left) / r.width, 0, 0.9999) * N); let v = clamp(1 - (e.clientY - r.top) / r.height, 0, 1); if (mid && Math.abs(v - 0.5) < 0.07) v = 0.5; const a = g.i ?? i, va = g.v ?? v; const next = g.next.slice(); for (let k = Math.min(a, i); k <= Math.max(a, i); k++) next[k] = +(a === i ? v : va + (v - va) * (k - a) / (i - a)).toFixed(2); g.i = i; g.v = v; g.next = next; setDraft(next); };
  const up = () => { const g = drag.current; drag.current = null; if (!g) return; m.scoreEdit((x) => ({ ...x, scenes: { ...x.scenes, [sid]: setLane(x.scenes[sid], id, g.next) } })); };
  return <div className={`cp-vel cp-lane ${mid ? 'mid' : ''}`} style={{ '--c': c }} ref={ref} aria-label={`${LANES[kind][0]}: draw with the finger`} onPointerDown={(e) => { if (e.button) return; e.preventDefault(); ref.current.setPointerCapture(e.pointerId); drag.current = { next: list.slice() }; set(e); }} onPointerMove={set} onPointerUp={up} onPointerCancel={() => { drag.current = null; setDraft(null); }}>{list.slice(S0, S0 + N).map((v, i) => <s key={i} style={{ left: `${i / N * 100}%`, width: `${100 / N}%`, ...(mid ? { bottom: `${Math.min(v, 0.5) * 100}%`, height: `max(2px, ${Math.abs(v - 0.5) * 100}%)` } : { height: `max(2px, ${v * 100}%)` }) }} />)}</div>;
}
function Cuts({ m, sc, sid, from, count, kind }) {
  return <div className="cp-cuts">{Array.from({ length: count * 4 }, (_, i) => { const b = from * 4 + i; const on = sc.cuts && sc.cuts[b]; return <button key={b} type="button" style={on ? { '--c': CUT_C[on] } : undefined} className={`${on ? `on ${on}` : ''} ${i % 4 === 0 ? 'bar' : ''}`} aria-label={`bar ${Math.floor(b / 4) + 1} beat ${b % 4 + 1}: ${on ? CUTS[on][0] : 'no cut'}`} onClick={() => m.scoreEdit((x) => ({ ...x, scenes: { ...x.scenes, [sid]: setCut(x.scenes[sid], b, kind) } }))}>{on ? CUTS[on][0] : ''}</button>; })}</div>;
}

function Roll({ m, score, sid, track, rows, from, count, pen, pos, low, cutKind }) {
  const ref = useRef(null); const drag = useRef(null); const [draft, setDraft] = useState(null); const list = draft || score.scenes[sid].tracks[track]; const S0 = from * 16, N = count * 16, end = score.scenes[sid].len * 16; const c = COL[track];
  useEffect(() => { const el = ref.current; const f = () => {}; el.addEventListener('click', f); return () => el.removeEventListener('click', f); }, []); // phones move a finger to the nearest clickable thing: without this, step 1 went to the key beside it
  useEffect(() => { setDraft(null); drag.current = null; }, [score, sid, track, from]);
  const at = (e) => { const r = ref.current.getBoundingClientRect(); const x = clamp((e.clientX - r.left) / r.width, 0, 0.9999) * N; return { x: S0 + x, t: S0 + Math.floor(x), row: rows[clamp(Math.floor((e.clientY - r.top) / r.height * rows.length), 0, rows.length - 1)], px: r.width / N }; };
  const down = (e) => {
    if (e.button) return; e.preventDefault(); ref.current.setPointerCapture(e.pointerId); const p = at(e); const base = score.scenes[sid].tracks[track]; const hit = [...base].reverse().find((n) => n.n === p.row.n && p.x >= n.t && p.x < n.t + n.l);
    if (hit) { drag.current = { kind: p.x > hit.t + hit.l - Math.min(0.35, hit.l / 3) && track !== 'drums' ? 'len' : 'move', hit, base, p, moved: false }; m.preview(track, hit.n, hit.v); return; }
    const chord = pen.chord && track !== 'drums' ? chordNotes(score.key, score.scenes[sid].chords[Math.floor(p.t / 16)], null, track === 'atmos' ? 'atmos' : 'stab') : [p.row.n]; const fresh = chord.map((n) => ({ t: p.t, n, l: Math.min(track === 'drums' ? 1 : pen.len, end - p.t), v: pen.vel })); const next = fresh.reduce(addNote, base);
    drag.current = { kind: 'new', fresh, base, p, moved: true, next }; setDraft(next); chord.forEach((n) => m.preview(track, n, pen.vel));
  };
  const move = (e) => {
    const g = drag.current; if (!g) return; const p = at(e); const dt = p.t - g.p.t;
    if (g.kind === 'new') { if (track === 'drums' || !dt) return; const l = clamp(p.t - g.p.t + 1, 1, end - g.p.t); g.next = g.fresh.reduce((x, n) => addNote(x, { ...n, l }), g.base); setDraft(g.next); return; }
    if (!dt && p.row.n === g.p.row.n && !g.moved) return; g.moved = true; const rest = g.base.filter((n) => n !== g.hit);
    if (g.kind === 'len') g.next = addNote(rest, { ...g.hit, l: clamp(p.t - g.hit.t + 1, 1, end - g.hit.t) }); else { const n = p.row.n; if (n !== g.last) { g.last = n; if (n !== g.hit.n) m.preview(track, n, g.hit.v); } const t = clamp(g.hit.t + dt, 0, end - 1); g.next = addNote(rest, { ...g.hit, t, n, l: Math.min(g.hit.l, end - t) }); }
    setDraft(g.next);
  };
  const up = () => { const g = drag.current; drag.current = null; if (!g) return; const next = g.moved ? g.next : g.base.filter((n) => (pen.chord ? n.t !== g.hit.t : n !== g.hit)); if (!next) return; setDraft(next); m.editTrack(sid, track, () => next); };
  const vel = useRef(null); const [vd, setVd] = useState(null); const vlist = vd || list; const steps = [...new Map(vlist.filter((n) => n.t >= S0 && n.t < S0 + N).map((n) => [n.t, Math.max(...vlist.filter((x) => x.t === n.t).map((x) => x.v))])).entries()];
  const setV = (e) => { const r = vel.current.getBoundingClientRect(); const t = S0 + Math.floor(clamp((e.clientX - r.left) / r.width, 0, 0.9999) * N), v = +clamp(1 - (e.clientY - r.top) / r.height, 0.05, 1).toFixed(2); const cur = velDrag.current; if (!cur) return; cur.next = cur.next.map((n) => (n.t === t ? { ...n, v } : n)); setVd(cur.next); }; const velDrag = useRef(null);
  const velUp = () => { const g = velDrag.current; velDrag.current = null; if (g && g.next !== g.base) m.editTrack(sid, track, () => g.next); setVd(null); };
  const head = pos && pos.section && pos.section.scene === sid && m.s.composing ? pos.section.barInSection * 16 + pos.step - S0 : -1; const idx = new Map(rows.map((r, i) => [r.n, i]));
  return (
    <div className="cp-roll" style={{ '--c': c, '--n': N, '--r': rows.length }}>
      <div className="cp-keys">{rows.map((r) => <button key={r.n} type="button" className={`${r.root ? 'root' : ''} ${r.k ? '' : 'out'}`} aria-label={`play ${r.l}`} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); m.liveOn(track, r.n, pen.vel); }} onPointerUp={() => m.liveOff(track, r.n)} onPointerCancel={() => m.liveOff(track, r.n)}>{r.l}</button>)}</div>
      <div className="cp-grid" ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setDraft(null); }} role="application" aria-label={`notes of ${TRACK_LABEL[track]}`}>
        {rows.map((r, i) => (r.root || !r.k) && track !== 'drums' ? <u key={r.n} className={r.root ? 'root' : 'out'} style={{ top: `${i / rows.length * 100}%`, height: `${100 / rows.length}%` }} /> : null)}
        {list.map((n) => { const i = idx.get(n.n); const a = Math.max(n.t, S0), z = Math.min(n.t + n.l, S0 + N); if (i === undefined || z <= a) return null; return <s key={`${n.t}:${n.n}`} style={{ left: `${(a - S0) / N * 100}%`, width: `${(z - a) / N * 100}%`, top: `${i / rows.length * 100}%`, height: `${100 / rows.length}%`, opacity: 0.35 + n.v * 0.65 }} />; })}
        {head >= 0 && head < N && <em style={{ left: `${head / N * 100}%`, width: `${100 / N}%` }} />}
      </div>
      <span className="cp-vl">{low === 'vel' ? 'VELOCITY' : low === 'cuts' ? 'CUTS' : LANES[low][0].replace(' · ALL', '')}</span>
      {low === 'cuts' ? <Cuts m={m} sc={score.scenes[sid]} sid={sid} from={from} count={count} kind={cutKind} /> : low !== 'vel' ? <Lane m={m} sc={score.scenes[sid]} sid={sid} id={laneId(low, track)} from={from} count={count} c={low === 'cut' ? c : LANE_C[low]} /> :
      <div className="cp-vel" ref={vel} onPointerDown={(e) => { vel.current.setPointerCapture(e.pointerId); const base = score.scenes[sid].tracks[track]; velDrag.current = { base, next: base }; setV(e); }} onPointerMove={(e) => velDrag.current && setV(e)} onPointerUp={velUp} onPointerCancel={velUp} aria-label="velocity: drag the bars">{steps.map(([t, v]) => <s key={t} style={{ left: `${(t - S0) / N * 100}%`, width: `${100 / N}%`, height: `${v * 100}%` }} />)}</div>}
    </div>
  );
}

export function Composer({ m, s, st, pos, mobile }) {
  const score = s.score; const [sid, setSid] = useState('A'); const [track, setTrack] = useState('bass'); const [pen, setPen] = useState({ len: 2, vel: 0.75, chord: false }); const [all, setAll] = useState(false); const [oct, setOct] = useState(0); const [bar, setBar] = useState(0); const [view, setView] = useState('notes'); const [sel, setSel] = useState('bass'); const [low0, setLow] = useState('vel'); const [cutKind, setCutKind] = useState('slice'); const low = low0 === 'cut' && track === 'drums' ? 'vel' : low0;
  const sc = score.scenes[sid]; const list = sc.tracks[track]; const c = COL[track]; const from = mobile ? Math.min(bar, sc.len - 1) : 0, count = mobile ? 1 : sc.len; const rows = useMemo(() => rowsOf(score, sid, track, all, oct, mobile), [score, sid, track, all, oct, mobile]);
  const playing = s.playing && s.composing; const agent = track === 'drums' ? null : st.agents.find((a) => a.id === track);
  useEffect(() => { m.composeFocus(sid, track, pen.vel, oct); }, [m, sid, track, pen.vel, oct]);
  const pickTrack = (t) => { setTrack(t); setOct(0); setSel(t === 'drums' ? 'kick' : t); setPen((p) => ({ ...p, chord: t === 'stab' || t === 'atmos', len: t === 'atmos' ? 16 : 2 })); };
  const next = (key) => { const k = (score.tries[key] || 0); return k; }; const bump = (sx, key) => ({ ...sx, tries: { ...sx.tries, [key]: (sx.tries[key] || 0) + 1 } });
  const doPropose = () => m.scoreEdit((x) => { const k = next(`${sid}.${track}`); return bump({ ...x, scenes: { ...x.scenes, [sid]: { ...sc, tracks: { ...sc.tracks, [track]: propose(x, sid, track, k) } } } }, `${sid}.${track}`); });
  const setScene = (fn) => m.scoreEdit((x) => ({ ...x, scenes: { ...x.scenes, [sid]: fn(x.scenes[sid], x) } }));
  const chordsFrom = () => { const h = harmonise(score, sid); if (!h) return m.toast('Write a melody first (LEAD, RIFF or ACID): the chords are found under it'); setScene((x) => ({ ...x, chords: h })); };
  const voice = voiceOf(sc); const redo = (key, fn) => m.scoreEdit((x) => { const s2 = fn(x, x.tries[key] || 0); return s2 ? bump(s2, key) : x; }); const orig = useRef({});
  const doVary = () => { const key = `${sid}.${track}.vary`; const o = orig.current[key]; const base = o && o.made === list ? o.base : list; let made = null; redo(key, (x, k) => { made = varyTrack({ ...x, scenes: { ...x.scenes, [sid]: { ...sc, tracks: { ...sc.tracks, [track]: base } } } }, sid, track, k); return { ...x, scenes: { ...x.scenes, [sid]: { ...x.scenes[sid], tracks: { ...x.scenes[sid].tracks, [track]: made } } } }; }); orig.current[key] = { base, made }; }; // every press is another variation of what YOU wrote, not a variation of a variation
  const count2 = (sx, t) => score.scenes[sx].tracks[t].length; const sceneFull = (x) => TRACKS.some((t) => count2(x, t));
  const free = SCENES.find((x) => x !== sid && !sceneFull(x)); const chorusTo = sid !== 'B' && !sceneFull('B') ? 'B' : free;
  const sel2 = (label, value, on, opts, w) => <label className="cp-sel"><i>{label}</i><select className="plastic" aria-label={label} value={value} style={{ width: w }} onChange={(e) => on(e.target.value)}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  const settings = <>
          <span className="cp-step"><Btn size="xs" c="#fff" aria-label="slower" onClick={() => m.scoreEdit((x) => ({ ...x, bpm: Math.max(60, x.bpm - 1) }))}>−</Btn><b>{score.bpm} BPM</b><Btn size="xs" c="#fff" aria-label="faster" onClick={() => m.scoreEdit((x) => ({ ...x, bpm: Math.min(190, x.bpm + 1) }))}>+</Btn></span>
          {sel2('KEY', score.key.root, (v) => m.scoreEdit((x) => setKey(x, { ...x.key, root: +v })), NOTE_NAMES.map((n, i) => [i, n]), 46)}
          {sel2('SCALE', score.key.mode, (v) => m.scoreEdit((x) => setKey(x, { ...x.key, mode: v })), Object.keys(MODES).map((k) => [k, MODE_LABEL[k]]), 88)}
          {sel2('SWING', Math.round(score.swing * 100), (v) => m.scoreEdit((x) => ({ ...x, swing: +v / 100 })), [...new Set([0, 6, 12, 18, 24, 30, Math.round(score.swing * 100)])].sort((a, b) => a - b).map((v) => [v, v ? `${v}%` : 'NONE']), 62)}
  </>;
  return (
    <Zone title="COMPOSE" className="cp-zone" right={<div className="btn-row">{[['notes', 'NOTES'], ['sound', 'SOUND'], ['mix', 'MIX']].map(([id, l]) => <Btn key={id} size="xs" c="#fff04a" on={view === id} onClick={() => setView(id)}>{l}</Btn>)}</div>}>
      <div className="cp">
        <div className="cp-bar cp-go">
          <Btn size="sm" c="#c6ff00" on={playing && s.composing === 'scene'} onClick={() => (playing && s.composing === 'scene' ? m.stop() : m.playScore('scene'))}>{playing && s.composing === 'scene' ? '■' : '▶'} SCENE {sid}</Btn>
          <Btn size="sm" c="#c6ff00" on={playing && s.composing === 'song'} onClick={() => (playing && s.composing === 'song' ? m.stop() : m.playScore('song'))}>{playing && s.composing === 'song' ? '■' : '▶'} SONG</Btn>
          <Btn size="sm" c="#ff2a4f" on={s.noteRec} className={s.noteRec ? 'pulse' : ''} title="play the keys A–L, the note names or a MIDI keyboard: what you play is written on the page" onClick={() => m.setNoteRec(!s.noteRec)}>● WRITE WHAT I PLAY</Btn>
          <Btn size="xs" c="#fff" disabled={!s.canUndo} onClick={() => m.scoreUndo()}>UNDO</Btn><Btn size="xs" c="#fff" disabled={!s.canRedo} onClick={() => m.scoreRedo()}>REDO</Btn>
          {!mobile && settings}
        </div>
        <div className="cp-bar cp-scenes">
          <span className="cp-tag">SCENE</span>{SCENES.map((x) => <Btn key={x} size="sm" c={sceneFull(x) ? '#00e5ff' : '#8f7fb0'} on={sid === x} aria-label={`scene ${x}`} onClick={() => { setSid(x); setBar(0); }}>{x}</Btn>)}
          <Btn size="xs" c="#fff" title="4 or 8 bars: doubling repeats what is there" onClick={() => setScene((x) => setLen(x, x.len === 4 ? 8 : 4))}>{sc.len} BARS</Btn>
          <Btn size="xs" c="#fff" disabled={!free || !sceneFull(sid)} title="copy this scene into the next free one, then change it" onClick={() => { m.scoreEdit((x) => ({ ...x, scenes: { ...x.scenes, [free]: structuredClone(x.scenes[sid]) } })); setSid(free); }}>COPY{free ? ` → ${free}` : ''}</Btn>
          <Btn size="xs" c="#fff" disabled={!sceneFull(sid)} onClick={() => setScene((x) => emptyScene(x.len))}>EMPTY</Btn>
          <span className="cp-tag">SONG</span><span className="cp-order">{score.order.map((x, i) => <Btn key={i} size="xs" c="#ffb300" on={playing && s.composing === 'song' && pos && pos.section && pos.section.at === i} title="tap to remove" aria-label={`remove step ${i + 1}, scene ${x}`} onClick={() => score.order.length > 1 && m.scoreEdit((y) => ({ ...y, order: y.order.filter((_, k) => k !== i) }))}>{x}</Btn>)}</span>
          <Btn size="xs" c="#fff" title="add the scene you are looking at to the end of the song" onClick={() => m.scoreEdit((x) => ({ ...x, order: [...x.order, sid].slice(0, 64) }))}>+ {sid}</Btn>
        </div>
        {view !== 'notes' && <div className="cp-bar"><span className="cp-tag">SOUND MASK</span><MaskBar m={m} st={st} /></div>}
        {view === 'sound' && <SoundLab m={m} st={st} selected={sel} setSelected={setSel} withMixer={false} bare />}
        {view === 'mix' && <div className="mixer-scroll"><Mixer m={m} st={st} /></div>}
        {view === 'notes' && <>
          <div className="cp-tracks">{TRACKS.map((t) => <span key={t} className={`cp-track ${track === t ? 'sel' : ''}`} style={{ '--c': COL[t] }}><button type="button" className="cp-name" onClick={() => pickTrack(t)}><i className={list && count2(sid, t) ? 'lit' : ''} />{TRACK_LABEL[t]}</button><button type="button" className={score.mute[t] ? 'on' : ''} aria-label={`mute ${TRACK_LABEL[t]}`} onClick={() => m.scoreEdit((x) => ({ ...x, mute: { ...x.mute, [t]: !x.mute[t] } }), false)}>M</button></span>)}</div>
          <div className="cp-bar cp-help">
            <Btn size="sm" c={c} title="the machine writes this instrument around what is already on the page. Press again for another idea" onClick={doPropose}>✦ PROPOSE {TRACK_LABEL[track]}</Btn>
            <Btn size="sm" c="#b86bff" title="your notes stay: the machine writes only the instruments that are still empty in this scene" onClick={() => m.scoreEdit((x) => bump(fillRest(x, sid, x.tries[`${sid}.all`] || 0), `${sid}.all`))}>✦ FILL THE REST</Btn>
            <Btn size="xs" c="#fff" disabled={!list.length} title="stronger and softer notes, like a hand" onClick={() => m.editTrack(sid, track, (l) => humanise(l, `${Date.now()}`))}>HUMAN TOUCH</Btn>
            <Btn size="xs" c="#b86bff" disabled={!list.length} title={track === 'drums' ? 'your beat stays, the last bar becomes a fill. Press again for another one' : 'your idea told again: the first half stays as you wrote it, the second half changes. Press again for another one'} onClick={doVary}>✦ VARY</Btn>
            <Btn size="xs" c="#b86bff" disabled={!voice || !chorusTo} title="your melody becomes a chorus in a free scene: higher, easier to remember, with its own chords, drums, bass and stabs. This scene is not touched" onClick={() => { redo(`${chorusTo}.chorus`, (x, k) => chorusFrom(x, sid, chorusTo, k)); setSid(chorusTo); setBar(0); pickTrack(voice); }}>✦ CHORUS FROM THIS{chorusTo ? ` → ${chorusTo}` : ''}</Btn>
            {track !== 'drums' && <><Btn size="xs" c="#fff" disabled={!list.length} onClick={() => m.editTrack(sid, track, (l) => sortNotes(l.map((n) => ({ ...n, n: Math.max(12, n.n - 12) }))))}>OCT −</Btn><Btn size="xs" c="#fff" disabled={!list.length} onClick={() => m.editTrack(sid, track, (l) => sortNotes(l.map((n) => ({ ...n, n: Math.min(108, n.n + 12) }))))}>OCT +</Btn></>}
            {track === 'bass' && <Btn size="xs" c="#00e5ff" on={score.slap} title="slap: the string is hit; off: the sound as designed" onClick={() => m.scoreEdit((x) => ({ ...x, slap: !x.slap }))}>SLAP</Btn>}
            <Btn size="xs" c="#ff2a4f" disabled={!list.length} onClick={() => m.editTrack(sid, track, () => [])}>CLEAR</Btn>
            {(agent ? [[agent.id, agent.preset || '—']] : ['kick', 'snare', 'hat'].map((id) => [id, id.toUpperCase()])).map(([id, l]) => <span key={id} className="cp-step"><Btn size="xs" c="#fff" aria-label={`previous ${id} sound`} onClick={() => m.nextSound(id, -1)}>◀</Btn><b className="cp-snd">{l}</b><Btn size="xs" c="#fff" aria-label={`next ${id} sound`} onClick={() => m.nextSound(id, 1)}>▶</Btn></span>)}
            {agent && BODIES[agent.id] && <span className="cp-step"><Btn size="xs" c="#fff" aria-label="previous instrument" title="another instrument plays these notes" onClick={() => m.nextBody(agent, -1)}>◀</Btn><b className="cp-snd">{BODY_NAMES[agent.body]}</b><Btn size="xs" c="#fff" aria-label="next instrument" title="another instrument plays these notes" onClick={() => m.nextBody(agent, 1)}>▶</Btn></span>}
          </div>
          <div className="cp-bar cp-pen">
            <span className="cp-tag">PEN</span>{track !== 'drums' && <><Btn size="xs" c={c} on={!pen.chord} onClick={() => setPen({ ...pen, chord: false })}>NOTE</Btn><Btn size="xs" c={c} on={pen.chord} title="one tap writes the whole chord of that bar" onClick={() => setPen({ ...pen, chord: true })}>CHORD</Btn>{LENS.map(([v, l]) => <Btn key={v} size="xs" c="#fff" on={pen.len === v} onClick={() => setPen({ ...pen, len: v })}>{l}</Btn>)}</>}
            {VELS.map(([v, l]) => <Btn key={l} size="xs" c="#ff7a1a" on={pen.vel === v} onClick={() => setPen({ ...pen, vel: v })}>{l}</Btn>)}
            <Btn size="xs" c="#ff7a1a" on={st.touch === 'live'} title="on: a harder note is also brighter; off: only louder" onClick={() => m.act({ type: 'touch', value: st.touch === 'live' ? 'flat' : 'live' })}>TOUCH {st.touch === 'live' ? 'LIVE' : 'FLAT'}</Btn>
            {track !== 'drums' && <><Btn size="xs" c="#c6ff00" on={!all} title="only the notes of the scale: nothing can sound wrong" onClick={() => setAll(!all)}>{all ? 'ALL NOTES' : 'IN KEY'}</Btn><Btn size="xs" c="#fff" aria-label="show lower notes" onClick={() => setOct(Math.max(-3, oct - 1))}>▼</Btn><Btn size="xs" c="#fff" aria-label="show higher notes" onClick={() => setOct(Math.min(3, oct + 1))}>▲</Btn></>}
          </div>
          {mobile && <div className="cp-bar cp-pages"><span className="cp-tag">BAR</span>{sc.chords.map((_, i) => <Btn key={i} size="sm" c="#fff" aria-label={`bar ${i + 1}`} on={from === i} onClick={() => setBar(i)}>{i + 1}</Btn>)}</div>}
          <div className="cp-chords"><span>CHORDS</span>{sc.chords.slice(from, from + count).map((ch, i) => { const b = from + i; return <div key={b} className={pos && m.s.composing && pos.section && pos.section.scene === sid && pos.section.barInSection === b ? 'now' : ''}>
            <select className="plastic" aria-label={`chord of bar ${b + 1}`} value={ch.deg} onChange={(e) => { const nc = { ...ch, deg: +e.target.value }; m.scoreEdit((x) => setChord(x, sid, b, nc)); m.previewChord(nc); }}>{[0, 1, 2, 3, 4, 5, 6].map((d) => <option key={d} value={d}>{chordLabel(score.key, { deg: d, kind: 'tri' })}</option>)}</select>
            <select className="plastic" aria-label={`colour of the chord of bar ${b + 1}`} value={ch.kind} onChange={(e) => { const nc = { ...ch, kind: e.target.value }; m.scoreEdit((x) => setChord(x, sid, b, nc)); m.previewChord(nc); }}>{KIND_IDS.map((k) => <option key={k} value={k}>{KINDS[k][0] || '·'}</option>)}</select></div>; })}</div>
          <div className="cp-bar cp-low"><span className="cp-tag">DRAW</span>{[['vel', 'VELOCITY', 'how hard every note is played'], ...Object.entries(LANES).map(([k, [l, t]]) => [k, l, t]), ['cuts', '✂ CUTS', 'where the music jumps']].filter(([k]) => k !== 'cut' || track !== 'drums').map(([k, l, t]) => { const used = k === 'cuts' ? !!sc.cuts : k !== 'vel' && !!laneOf(sc, laneId(k, track)); return <Btn key={k} size="xs" c={k === 'vel' ? '#fff' : k === 'cut' ? c : LANE_C[k]} title={t} on={low === k} className={used ? 'used' : ''} onClick={() => setLow(k)}>{l}</Btn>; })}
            {low === 'cuts' ? <><span className="cp-tag">TAP A BEAT WITH</span>{Object.entries(CUTS).map(([k, [l, t]]) => <Btn key={k} size="xs" c={CUT_C[k]} title={t} on={cutKind === k} onClick={() => setCutKind(k)}>{l}</Btn>)}<Btn size="xs" c="#b86bff" title="the machine places the cuts. Press again for another idea" onClick={() => redo(`${sid}.cuts`, (x, k) => ({ ...x, scenes: { ...x.scenes, [sid]: proposeCuts(x.scenes[sid], k) } }))}>✦ PLACE THEM</Btn><Btn size="xs" c="#ff2a4f" disabled={!sc.cuts} onClick={() => setScene((x) => { const y = { ...x }; delete y.cuts; return y; })}>NO CUTS</Btn></> : low !== 'vel' && <Btn size="xs" c="#ff2a4f" disabled={!laneOf(sc, laneId(low, track))} title="back to no movement" onClick={() => setScene((x) => setLane(x, laneId(low, track), null))}>FLAT</Btn>}
          </div>
          <Roll low={low} cutKind={cutKind} m={m} score={score} sid={sid} track={track} rows={rows} from={from} count={count} pen={pen} pos={pos} />
          <div className="cp-bar cp-foot">
            <Btn size="xs" c="#b86bff" title="a progression in this key, in the chosen style" onClick={() => m.scoreEdit((x) => bump({ ...x, scenes: { ...x.scenes, [sid]: { ...x.scenes[sid], chords: proposeChords(x, sid, x.tries[`${sid}.chords`] || 0) } } }, `${sid}.chords`))}>✦ PROPOSE CHORDS</Btn>
            <Btn size="xs" c="#b86bff" title="the chords that fit the melody you wrote" onClick={chordsFrom}>CHORDS FROM MY MELODY</Btn>
            {sel2('STYLE', score.style, (v) => m.scoreEdit((x) => ({ ...x, style: v })), STYLES.map((k) => [k, STYLE_LABEL[k]]), 118)}
            <Btn size="xs" c="#ffb300" title="the song the machine is playing becomes a page you can change" disabled={!!s.taking} onClick={async () => { if (await m.takeSong()) { setSid('A'); setBar(0); pickTrack('bass'); } }}>{s.taking ? 'TAKING…' : 'TAKE THE MACHINE’S SONG'}</Btn>
            <Btn size="xs" c="#fff" disabled={isEmpty(score)} title="UNDO brings it back" onClick={() => { m.blankScore(); setSid('A'); setBar(0); }}>BLANK PAGE</Btn>
            <Btn size="xs" c="#fff" on={!!s.midiIn} onClick={() => m.midiOn()}>{s.midiIn ? `MIDI: ${s.midiIn}` : 'MIDI KEYBOARD'}</Btn>
            <Btn size="xs" c="#fff" disabled={isEmpty(score)} onClick={() => m.scoreToDaw()}>→ DAW</Btn><Btn size="xs" c="#fff" disabled={isEmpty(score)} onClick={() => m.scoreMidi()}>MIDI FILE</Btn><Btn size="xs" c="#fff" disabled={isEmpty(score)} onClick={() => m.scoreWav()}>WAV</Btn>
          </div>
          {mobile && <div className="cp-bar">{settings}</div>}
        </>}
      </div>
    </Zone>
  );
}
