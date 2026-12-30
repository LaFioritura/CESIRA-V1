import React, { useMemo, useState } from 'react';
import { Btn, Led, Slider, AGENT_COLORS, SECTION_COLORS } from './controls.jsx';
import { MODES, NOTE_NAMES, degreeToMidi, midiToName, chordName, mod } from '../brain/theory.js';

const DRUM_LANES = [
  ['kick', 'kick', 'KICK'], ['snare', 'snare', 'SNARE'], ['snare', 'clap', 'CLAP'], ['snare', 'perc', 'METAL PERC'],
  ['hat', 'closed', 'HAT CLOSED'], ['hat', 'open', 'HAT OPEN'], ['hat', 'metal', 'RIDE / TIN'], ['hat', 'crash', 'CRASH'],
  ['noise', 'burst', 'NOISE BURST'], ['noise', 'crackle', 'CRACKLE'], ['noise', 'glitch', 'GLITCH'],
];
const LANE_NOTE = { kick: 36, snare: 38, clap: 39, perc: 37, closed: 42, open: 46, metal: 51, crash: 49, burst: 60, crackle: 61, glitch: 63 };

// ------------------------------------------------------------------ A. DRUM GRID
export function DrumGrid({ m, st, pos }) {
  const agents = Object.fromEntries(st.agents.map((a) => [a.id, a]));
  const [tool, setTool] = useState('toggle');
  const playing = pos ? pos.step : -1;
  const hits = useMemo(() => { const h = new Set(); if (pos && pos.notes) for (const n of pos.notes) if (Math.floor(n.s) === pos.step) h.add(n.n); return h; }, [pos]);
  const edit = (agentId, lane, step, cell, e) => {
    let next;
    const t = e.shiftKey ? 'vel' : e.altKey ? 'prob' : tool;
    if (t === 'toggle') next = cell ? null : { v: 0.9, p: 1, r: 1 };
    else if (!cell) next = { v: 0.9, p: 1, r: 1 };
    else if (t === 'vel') next = { ...cell, v: cell.v > 0.85 ? 0.35 : cell.v > 0.55 ? 1 : 0.65 };
    else if (t === 'prob') next = { ...cell, p: (cell.p ?? 1) > 0.8 ? 0.6 : (cell.p ?? 1) > 0.5 ? 0.3 : 1 };
    else if (t === 'ratchet') next = { ...cell, r: ((cell.r || 1) % 4) + 1 };
    m.act({ type: 'step', agent: agentId, lane, step, cell: next });
  };
  return (
    <div>
      <div className="btn-row" style={{ marginBottom: 10 }}>
        <span className="seg">{['toggle', 'vel', 'prob', 'ratchet'].map((t) => <Btn key={t} size="sm" c="#c6ff00" on={tool === t} onClick={() => setTool(t)}>{t === 'vel' ? 'VELOCITY' : t === 'prob' ? 'PROBABILITY' : t.toUpperCase()}</Btn>)}</span>
        <Btn size="sm" c="#ffb300" onClick={() => m.act({ type: 'fill' })}>FILL NEXT BAR</Btn>
        <Btn size="sm" c="#00e5ff" onClick={() => m.act({ type: 'density', delta: -0.12 })}>DENSITY −</Btn>
        <Btn size="sm" c="#00e5ff" onClick={() => m.act({ type: 'density', delta: 0.12 })}>DENSITY +</Btn>
        <div style={{ width: 220 }}><Slider label="SWING" value={st.swing} max={0.4} c="#ff2bd6" onChange={(v) => m.act({ type: 'swing', value: v })} /></div>
      </div>
      <div className="playrow"><span />{Array.from({ length: 16 }, (_, i) => <i key={i} className={i === playing ? 'now' : ''} />)}</div>
      <div className="steps">
        {DRUM_LANES.map(([agentId, lane, label]) => {
          const a = agents[agentId]; const cells = a.pattern && a.pattern.lanes[lane] ? a.pattern.lanes[lane] : new Array(16).fill(null);
          const c = AGENT_COLORS[agentId]; const live = a.enabled && a.level > 0;
          return (
            <div className="lane" key={agentId + lane}>
              <div className="lane-name"><Led c={c} lit={live && hits.has(LANE_NOTE[lane])} /><span style={{ opacity: live ? 1 : 0.45 }}>{label}</span>
                {lane === DRUM_LANES.find((x) => x[0] === agentId)[1] && <>
                  <Btn size="xs" c={a.enabled ? c : '#555'} title="enable / disable agent" onClick={() => m.act({ type: 'agent', agent: agentId, prop: 'enabled', value: !a.enabled })}>{a.enabled ? 'ON' : 'OFF'}</Btn>
                  <Btn size="xs" c="#fff" on={a.locked} title="lock pattern" onClick={() => m.act({ type: 'agent', agent: agentId, prop: 'locked', value: !a.locked })}>L</Btn>
                  <Btn size="xs" c="#ff2bd6" title="mutate rhythm" onClick={() => m.act({ type: 'mutate', target: agentId, mtype: 'rhythmic', intensity: 0.5 })}>M</Btn>
                </>}
              </div>
              {cells.slice(0, 16).map((cell, i) => (
                <button key={i} type="button" className={`cell ${i % 4 === 0 ? 'beat' : ''} ${cell ? 'on' : ''} ${i === playing ? 'ph' : ''} ${cell && i === playing && live ? 'hit' : ''}`} style={{ '--c': c, opacity: cell && (cell.p ?? 1) < 1 ? 0.45 + (cell.p ?? 1) * 0.55 : 1 }}
                  onClick={(e) => edit(agentId, lane, i, cell, e)} onContextMenu={(e) => { e.preventDefault(); edit(agentId, lane, i, cell, { altKey: true }); }}
                  aria-label={`${label} step ${i + 1}`}>
                  {cell && <span className="vel"><i style={{ width: `${Math.round(cell.v * 100)}%` }} /></span>}
                  {cell && (cell.p ?? 1) < 1 && <span className="prob">{Math.round(cell.p * 100)}</span>}
                  {cell && (cell.r || 1) > 1 && <span className="rat">×{cell.r}</span>}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      <div className="help">Click toggles a step · SHIFT-click cycles velocity · ALT/right-click cycles probability · tool RATCHET adds sub-hits. Every edit is a live contamination: the bass listens to your kick, the brain may adopt or reinterpret what you write (see INTERVENTIONS policy).</div>
    </div>
  );
}

// ------------------------------------------------------------------ B. AGENT GRID
export function AgentGrid({ m, st, pos, selected, setSelected }) {
  const fg = new Set(st.section ? st.section.fg : []);
  const step = pos ? pos.frac : -1;
  const notesBy = useMemo(() => { const o = {}; if (pos && pos.notes) for (const n of pos.notes) (o[n.ag] = o[n.ag] || []).push(n); return o; }, [pos && pos.notes]); // eslint-disable-line
  return (
    <div>
      <div className="agents">
        {st.agents.map((a, idx) => {
          const c = AGENT_COLORS[a.id]; const ns = notesBy[idx] || [];
          const active = ns.some((n) => Math.abs(n.s - step) < 0.6);
          const pitches = ns.map((n) => n.n); const lo = Math.min(...pitches, 200), hi = Math.max(...pitches, 0);
          return (
            <div key={a.id} className={`agent ${a.enabled && a.level ? '' : 'silent'} ${fg.has(a.id) ? 'fg' : ''} ${selected === a.id ? 'sel' : ''}`} style={{ '--c': c }} onClick={() => setSelected(a.id)}>
              {a.touched && <span className="badge">{a.touched.policy.toUpperCase()}</span>}
              <h3><Led c={c} lit={active && a.enabled && a.level > 0} />{a.name}{fg.has(a.id) && <span className="sticker">LEAD</span>}</h3>
              <div className="meta" title={`part: ${a.lib || a.style || '-'} · sound: ${a.preset || '-'}`}>{a.lib ? <b>“{a.lib}”</b> : a.style ? <b>{a.style}</b> : '—'} · <span>{a.preset || ''}</span> · {a.relation.toUpperCase()} · {a.motifId || 'no motif'} {a.repeat > 8 ? `· loop ${a.repeat}` : ''}<br />{a.intention}</div>
              <div className="energy-bar"><i style={{ width: `${Math.round(a.energy * 100)}%` }} /></div>
              <div className="roll">
                {ns.map((n, i) => <i key={i} style={{ left: `${(n.s / 16) * 100}%`, width: `${Math.max(2, ((n.l || 1) / 16) * 100)}%`, top: hi > lo ? `${(1 - (n.n - lo) / (hi - lo)) * 80 + 6}%` : '45%' }} />)}
                {step >= 0 && <span className="ph" style={{ left: `${(step / 16) * 100}%` }} />}
              </div>
              <div className="btn-row" onClick={(e) => e.stopPropagation()}>
                <span className="seg">{['OFF', 'BG', 'FG'].map((l, i) => <Btn key={l} size="xs" c={i ? c : undefined} title={['silent', 'in the background', 'in front'][i]} on={a.level === i} onClick={() => m.act({ type: 'agent', agent: a.id, prop: 'level', value: i })}>{l}</Btn>)}</span>
                <Btn size="xs" c={a.enabled ? '#c6ff00' : '#555'} onClick={() => m.act({ type: 'agent', agent: a.id, prop: 'enabled', value: !a.enabled })}>{a.enabled ? 'ON' : 'OFF'}</Btn>
                <Btn size="xs" title="keep this pattern: the machine may not change it" on={a.locked} onClick={() => m.act({ type: 'agent', agent: a.id, prop: 'locked', value: !a.locked })}>LOCK</Btn>
                <Btn size="xs" title="freeze everything this instrument does" on={a.frozen} onClick={() => m.act({ type: 'agent', agent: a.id, prop: 'frozen', value: !a.frozen })}>FRZ</Btn>
              </div>
              <div className="btn-row" style={{ marginTop: 5 }} onClick={(e) => e.stopPropagation()}>
                <Btn size="xs" c="#ff2bd6" onClick={() => m.act({ type: 'mutate', target: a.id, mtype: 'chaos', intensity: 0.5 })}>MUTATE</Btn>
                <Btn size="xs" c="#ff2a4f" onClick={() => m.act({ type: 'destroy', agent: a.id })}>DESTROY</Btn>
                <Btn size="xs" c="#b86bff" onClick={() => m.act({ type: 'reverse', agent: a.id })}>REV</Btn>
                <Btn size="xs" title="remember this idea and use it again" onClick={() => m.act({ type: 'keep', agent: a.id })}>KEEP</Btn>
                <RelationCycler m={m} a={a} />
                <RelCycler m={m} st={st} a={a} />
                {a.touched && <Btn size="xs" c="#c6ff00" onClick={() => m.act({ type: 'release', agent: a.id })}>RELEASE</Btn>}
              </div>
            </div>
          );
        })}
        <div className="agent" style={{ '--c': '#1b1d1b' }}>
          <h3><Led c="#fff" lit />ARRANGER</h3>
          <div className="meta"><b>{st.strategy}</b><br />{st.section ? `${st.section.type} ${st.bar - st.section.start + 1}/${st.section.len}` : ''} · next {st.queue[0] ? st.queue[0].type : '?'}<br />{st.scheduled.slice(0, 2).map((s) => `bar ${s.bar}: ${s.msg}`).join(' · ')}</div>
          <div className="energy-bar"><i style={{ width: `${Math.round(st.energy * 100)}%` }} /></div>
          <div className="btn-row"><Btn size="xs" c="#fff" onClick={() => m.act({ type: 'mutate', target: 'arrangement', mtype: 'structural', intensity: 0.3 })}>REPLAN</Btn><Btn size="xs" c="#ff2bd6" onClick={() => m.act({ type: 'extend', bars: 8 })}>HOLD +8</Btn></div>
        </div>
      </div>
      <div className="help">Click a card to choose the instrument: its other keys appear, and SOUND LAB, HARMONY, TAP and PADS work on it. OFF/BG/FG sets presence (the brain may re-decide after your protection window), LOCK keeps the pattern, FRZ freezes all behaviour, KEEP saves the idea into the identity vocabulary.</div>
    </div>
  );
}
const REL = { kick: ['solid', 'broken', 'sparse'], snare: ['backbeat', 'fills', 'ghost'], hat: ['steady', 'swing', 'ratchet'], bass: ['avoid', 'follow', 'syncopate', 'contradict'], acid: ['root', 'dissonant', 'sequence'], riff: ['respond', 'gaps', 'counter', 'displace'], stab: ['complement', 'unison', 'push'], noise: ['transition', 'burst', 'silence'], atmos: ['drone', 'swell', 'shimmer'], fx: ['narrative', 'destroy', 'minimal'], lead: ['answer', 'unison', 'free'] };
const RELS = ['FOLLOW', 'ANSWER', 'CONTRADICT', 'AVOID', 'REINFORCE', 'INTERRUPT', 'MIRROR', 'TRANSFORM'];
function RelCycler({ m, st, a }) {
  const r = (st.relations || []).find((x) => x.id === a.id); if (!r || r.id === 'bass') return null;
  const next = RELS[(RELS.indexOf(r.mode) + 1) % RELS.length];
  return <Btn size="xs" c={r.mode === 'CONTRADICT' ? '#ff2a4f' : '#c6ff00'} title={`${r.mode} ${r.target} (${r.changed} notes changed) → ${next}`} onClick={() => m.act({ type: 'rel', agent: a.id, mode: next })}>{r.mode.slice(0, 6)}→{r.target.toUpperCase().slice(0, 4)}</Btn>;
}
function RelationCycler({ m, a }) {
  const list = REL[a.id]; const next = list[(list.indexOf(a.relation) + 1) % list.length];
  return <Btn size="xs" c="#00e5ff" title={`behaviour: ${a.relation} → ${next}`} onClick={() => m.act({ type: 'agent', agent: a.id, prop: 'relation', value: next })}>↻ {a.relation.slice(0, 5).toUpperCase()}</Btn>;
}

// ------------------------------------------------------------------ C. ARRANGEMENT GRID
const TYPES = ['INTRO', 'GROOVE', 'DEVELOPMENT', 'BUILD', 'TENSION', 'DROP', 'BREAKDOWN', 'RELEASE', 'VALLEY', 'BURST'];
export function ArrangementGrid({ m, st }) {
  const [now, setNow] = useState(false);
  const all = [...st.history.map((s) => ({ ...s, kind: 'past' })), st.section && { ...st.section, kind: 'cur' }, ...st.queue.map((q) => ({ ...q, kind: 'plan' }))].filter(Boolean);
  const scale = 3;
  return (
    <div>
      <div className="timeline">
        {all.map((s, i) => (
          <div key={i} className={`sec ${s.kind}`} title={`${s.type} · bar ${s.start} · ${s.len} bars · energy ${(s.energy || 0).toFixed(2)}${s.success != null ? ` · success ${s.success.toFixed(2)}` : ''}${s.why ? ` · ${s.why}` : ''}`}
            style={{ width: Math.max(8, s.len * scale), height: `${20 + (s.energy || 0.3) * 75}%`, background: SECTION_COLORS[s.type] }}>
            {s.len * scale > 14 ? s.type : ''}
            {i > 0 && all[i - 1].act !== undefined && s.act !== undefined && all[i - 1].act !== s.act && <span className="act" />}
          </div>
        ))}
      </div>
      <div className="kv-row" style={{ margin: '8px 0' }}>
        <span className="sticker">ACT {st.act ? st.act.roman : '-'}</span>
        <span className="muted">arc “{st.act && st.act.shape}” · {st.act && st.act.len} bars · theme {st.act && st.act.theme && [st.act.theme.riff, st.act.theme.bass].filter(Boolean).join(' + ') || 'not yet'}</span>
        <span className="muted">· {st.history.length} sections remembered</span>
      </div>
      <div className="zone-title" style={{ marginTop: 6 }}>FORCE {now ? 'NOW' : 'NEXT'} SECTION <span className="spacer" /><Btn size="xs" c="#ff2a4f" on={now} onClick={() => setNow(!now)}>CUT NOW</Btn></div>
      <div className="btn-row">
        {TYPES.map((t) => <Btn key={t} size="sm" c={SECTION_COLORS[t]} onClick={() => m.act({ type: 'section', sectionType: t, when: now ? 'now' : 'next' })}>{t}</Btn>)}
      </div>
      <div className="btn-row" style={{ marginTop: 8 }}>
        <Btn size="sm" c="#fff" onClick={() => m.act({ type: 'extend', bars: 8 })}>EXTEND +8</Btn>
        <Btn size="sm" c="#fff" onClick={() => m.act({ type: 'extend', bars: 16 })}>EXTEND +16</Btn>
        <Btn size="sm" c="#ff2bd6" onClick={() => m.act({ type: 'mutate', target: 'arrangement', mtype: 'structural', intensity: 0.3 })}>RE-PLAN FUTURE</Btn>
        <Btn size="sm" c="#ff7a1a" onClick={() => m.act({ type: 'mutate', target: 'arrangement', mtype: 'structural', intensity: 0.8 })}>DERAIL</Btn>
      </div>
      <div className="help">Past sections (solid), the one playing (outlined) and the brain's plan (striped). Height = energy. Upcoming: {st.queue.map((q) => `${q.type} ${q.len}b${q.why ? ` (${q.why})` : ''}`).join(' → ')}. Scheduled: {st.scheduled.map((s) => `bar ${s.bar} ${s.msg}`).join(' · ') || 'nothing'}.</div>
    </div>
  );
}

// ------------------------------------------------------------------ D. MUTATION GRID
const MTYPES = ['rhythmic', 'harmonic', 'structural', 'timbral', 'density', 'relational', 'chaos'];
export function MutationGrid({ m, st }) {
  const [I, setI] = useState(0.5); const [flash, setFlash] = useState('');
  const targets = [...st.agents.map((a) => [a.id, a.name, AGENT_COLORS[a.id]]), ['harmony', 'HARMONY', '#c6ff00'], ['arrangement', 'ARRANGEMENT', '#fff'], ['all', 'EVERYTHING', '#ff2a4f']];
  const go = (target, mtype) => { setFlash(target + mtype); setTimeout(() => setFlash(''), 500); m.act({ type: 'mutate', target, mtype, intensity: I }); };
  return (
    <div>
      <div className="btn-row" style={{ marginBottom: 10 }}>
        <Btn size="huge" c="#ff2bd6" onClick={() => go('all', 'chaos')}>MUTATE</Btn>
        <Btn size="big" c="#c6ff00" disabled={!st.undoDepth} onClick={() => m.act({ type: 'undo' })}>UNDO ({st.undoDepth})</Btn>
        <div style={{ flex: 1, minWidth: 200 }}><Slider label="INTENSITY" value={I} onChange={setI} c="#ff2bd6" /></div>
      </div>
      <div className="mgrid">
        <span />{MTYPES.map((t) => <div key={t} className="h">{t.toUpperCase()}</div>)}
        {targets.map(([id, name, c]) => (
          <React.Fragment key={id}>
            <div className="lane-name"><Led c={c} lit />{name}</div>
            {MTYPES.map((t) => <button key={t} type="button" className={`mcell ${flash === id + t ? 'flash' : ''}`} onClick={() => go(id, t)} title={`${t} mutation on ${name}`}>{Math.round(I * 100)}</button>)}
          </React.Fragment>
        ))}
      </div>
      <div className="zone-title" style={{ marginTop: 12 }}>MOTIF LINEAGE <span className="tag">{st.motifCount} in memory</span></div>
      <div className="motif-list">
        {st.motifs.slice().reverse().map((x) => (
          <div key={x.id}><b style={{ color: AGENT_COLORS[x.agent] }}>{x.id}</b><span>{x.kind}</span><span className="muted">{x.origin}{x.parent ? ` ← ${x.parent}` : ''} {x.transform || ''}</span><span>{x.protected ? '🔒' : ''}{Math.round(x.fitness * 100)}</span></div>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ E. HARMONIC GRID
const MEL_AG = ['bass', 'acid', 'riff', 'stab', 'lead'];
const AG_OCT = { bass: 1, acid: 2, riff: 3, stab: 4, lead: 4 };
export function HarmonicGrid({ m, st, pos, selected, setSelected }) {
  const sel = MEL_AG.includes(selected) ? selected : 'riff';
  const key = { root: st.keyRoot, mode: st.keyMode };
  const scale = MODES[key.mode];
  const [prog, setProg] = useState([]); const [writing, setWriting] = useState(false);
  const forced = st.forcedChord && st.forcedChord.until > st.bar ? st.forcedChord.deg : null; const lit = forced ?? st.chordDeg; // a chord you force lights up at once, not at the next bar
  const agIdx = Object.fromEntries(st.agents.map((a, i) => [a.id, i]));
  const agent = st.agents[agIdx[sel]];
  const baseOct = AG_OCT[sel];
  const rows = []; for (let d = 15; d >= -3; d--) rows.push(d);
  const chordPcs = [0, 2, 4].map((t) => mod(degreeToMidi(key, st.chordDeg + t, 0), 12));
  const notes = pos && pos.notes ? pos.notes.filter((n) => MEL_AG.includes(st.agents[n.ag].id)) : [];
  const step = pos ? pos.step : -1;
  const follow = agent.pattern && agent.pattern.follow === 'key' ? 'key' : 'chord';
  const cellAt = (d, s) => { const lane = agent.pattern && agent.pattern.lanes.n; if (!lane) return null; const c = lane[s % lane.length]; if (!c) return null; const base = follow === 'key' ? 0 : st.chordDeg; return c.d + (c.o || 0) * 7 + base === d ? c : null; };
  const edit = (d, s) => {
    const lane = agent.pattern && agent.pattern.lanes.n; const cur = lane ? lane[s % lane.length] : null;
    const base = follow === 'key' ? 0 : st.chordDeg; const rel = d - base;
    const exists = cur && cur.d + (cur.o || 0) * 7 === rel;
    m.act({ type: 'step', agent: sel, lane: 'n', step: s, cell: exists ? null : { d: rel, o: 0, c: 0, l: 1, v: 0.9, p: 1, a: false, s: false } });
  };
  return (
    <div>
      <div className="kv-row" style={{ marginBottom: 8 }}>
        <div className="lcd"><div className="mid">{st.key}</div><div className="row"><span>{st.progText}</span><span>NOW {st.chord}</span></div></div>
        <div>
          <div className="zone-title" style={{ marginBottom: 4 }}>ROOT</div>
          <div className="btn-row">{NOTE_NAMES.map((n, i) => <Btn key={n} size="xs" c="#c6ff00" on={st.keyRoot === i} onClick={() => m.act({ type: 'key', root: i })}>{n}</Btn>)}</div>
          <div className="zone-title" style={{ margin: '6px 0 4px' }}>MODE</div>
          <div className="btn-row">{Object.keys(MODES).map((md) => <Btn key={md} size="xs" c="#00e5ff" on={st.keyMode === md} onClick={() => m.act({ type: 'key', mode: md })}>{md.toUpperCase()}</Btn>)}</div>
        </div>
      </div>
      <div className="zone-title">{writing ? 'WRITE A PROGRESSION' : 'FORCE CHORD (4 bars)'} <span className="tag">{writing ? 'press the chords in order, then APPLY' : 'press to override · WRITE makes your own progression'}</span></div>
      <div className="chords" style={{ marginBottom: 8 }}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => <Btn key={d} size="sm" c={lit === d ? '#c6ff00' : '#ffffff'} on={lit === d} onClick={() => (writing ? setProg([...prog, d].slice(-8)) : m.act({ type: 'chord', deg: d, bars: 4 }))} onContextMenu={(e) => { e.preventDefault(); setProg([...prog, d].slice(-8)); }}>{chordName(key, { deg: d })}</Btn>)}
        <Btn size="sm" c="#fff04a" on={writing} title="write your own progression: press the chords one after the other" onClick={() => { if (writing) setProg([]); setWriting(!writing); }}>WRITE</Btn>
        {(writing || prog.length > 0) && <span className="muted" style={{ alignSelf: 'center' }}>{prog.map((d) => chordName(key, { deg: d })).join('–') || '…'}</span>}
        <Btn size="sm" c="#ff2bd6" disabled={prog.length < 2} onClick={() => { m.act({ type: 'progression', degs: prog, barsPer: 1 }); setProg([]); setWriting(false); }}>APPLY PROGRESSION</Btn>
        <Btn size="sm" c="#ff7a1a" onClick={() => m.act({ type: 'mutate', target: 'harmony', mtype: 'harmonic', intensity: 0.85 })}>MODULATE</Btn>
      </div>
      <div className="btn-row" style={{ marginBottom: 6 }}>
        <span className="muted">EDIT</span>{MEL_AG.map((id) => <Btn key={id} size="xs" c={AGENT_COLORS[id]} on={sel === id} onClick={() => setSelected(id)}>{id.toUpperCase()}</Btn>)}
        <span className="muted">· {agent.motifId} follows {follow.toUpperCase()}</span>
      </div>
      <div className="hgrid">
        {rows.map((d) => {
          const midi = degreeToMidi(key, d, baseOct); const pc = mod(midi, 12);
          return (
            <div className="hrow" key={d}>
              <span className={`nn ${pc === key.root ? 'root' : ''}`}>{midiToName(midi)}</span>
              {Array.from({ length: 16 }, (_, s) => {
                const mine = cellAt(d, s);
                const other = notes.find((n) => Math.floor(n.s) === s && mod(n.n, 12) === pc && st.agents[n.ag].id !== sel);
                const c = mine ? AGENT_COLORS[sel] : other ? AGENT_COLORS[st.agents[other.ag].id] : null;
                return <button type="button" key={s} aria-label={`${midiToName(midi)} step ${s + 1}`} className={`hcell ${chordPcs.includes(pc) ? 'ct' : ''} ${s % 4 === 0 ? 'beat' : ''} ${s === step ? 'ph' : ''} ${mine ? 'sel' : ''}`} onClick={() => edit(d, s)}>{c && <i style={{ '--c': c, opacity: mine ? 1 : 0.35 }} />}</button>;
              })}
            </div>
          );
        })}
      </div>
      <div className="help">Rows are degrees of {st.key} (green tint = tones of the current chord). Bright cells = the selected agent's pattern (editable); faint cells = what the other agents play right now. Scale: {scale.map((x) => NOTE_NAMES[(x + key.root) % 12]).join(' ')}.</div>
    </div>
  );
}
