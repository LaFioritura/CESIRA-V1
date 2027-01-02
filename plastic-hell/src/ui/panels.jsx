import { BODIES, BODY_NAMES } from '../library/bodies.js';
import { knobName, SEND_NAME, silent, useful } from './names.js';
import React, { useEffect, useRef, useState } from 'react';
import { Btn, Knob, Led, Slider, Zone, HoldPad, AGENT_COLORS, SECTION_COLORS, useFrame } from './controls.jsx';
import { PERSONALITIES } from '../brain/personalities.js';
import { MASKS } from '../brain/masks.js';

const pct = (v) => `${Math.round((v || 0) * 100)}`;

// ------------------------------------------------------------------ THE CONDUCTOR (musical brain status)
export function Conductor({ st, className = '' }) {
  const logRef = useRef(null);
  useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; }, [st.log.length, st.log[st.log.length - 1] && st.log[st.log.length - 1].n]);
  const sec = st.section || {}; const bis = st.bar - (sec.start || 0) + 1;
  const dims = ['rhythm', 'harmony', 'motif', 'variation', 'spectrum', 'density', 'repetition', 'contrast', 'trajectory', 'identity'];
  return (
    <Zone title="MUSICAL BRAIN" className={`conductor ${className}`} right={<span className="sticker">{st.personality}</span>}>
      <div className="lcd dark">
        <div className="row"><span className="lbl">INTENT</span><span>{(st.strategy || '').toUpperCase()}</span></div>
        <div className="mid" style={{ color: SECTION_COLORS[sec.type] }}>{sec.type} <span style={{ fontSize: 15 }}>{bis}/{sec.len} · ACT {st.act && st.act.roman}</span></div>
        <div className="row"><span className="lbl">PURPOSE</span><span>{sec.purpose}</span></div>
        <div className="row"><span className="lbl">LEAD</span><span>{(sec.fg || []).map((x) => x.toUpperCase()).join(' + ') || '—'}</span></div>
        {st.piece && <div className="row"><span className="lbl">PIECE</span><span>{st.piece.n} · {st.piece.label} · {st.piece.part} · {st.piece.meter}{st.piece.steps ? ` (${st.piece.steps})` : ''}</span></div>}
        {st.song && <div className="row"><span className="lbl">SONG</span><span>{st.song.n} · {st.song.part}{st.song.feel && st.song.feel !== 'straight' ? ` · ${st.song.feel === 'half' ? 'TEMPO DISTESO' : st.song.feel === 'stop' ? 'TEMPO INTERROTTO' : 'FINALE'}` : ''} · {st.song.partGenre || st.song.genre}</span></div>}
        {st.plan && <div className="row"><span className="lbl">PLAN</span><span>{st.plan.protagonist.toUpperCase()}{st.plan.supporters.length ? ` + ${st.plan.supporters.join(', ')}` : ' alone'} · noise {st.plan.noise} · {st.plan.motif}{st.plan.transition !== 'none' ? ` · exit ${st.plan.transition}` : ''}</span></div>}
      </div>
      <div className="lcd">
        <div className="row"><span className="lbl">ENERGY</span><span>{pct(st.energy)} → target {pct(st.targetEnergy)}</span></div>
        <div className="meterbar"><b style={{ width: `${st.energy * 100}%` }} /><u style={{ left: `${st.targetEnergy * 100}%` }} /></div>
        <div className="row" style={{ marginTop: 4 }}><span className="lbl">TENSION</span><span>{pct(st.tension)}</span><span className="lbl">HARMONY</span><span>{st.root} {st.chord}</span></div>
        <div className="row"><span className="lbl">KEY</span><span>{st.key}</span><span>{st.progText}</span></div>
        <div className="row"><span className="lbl">REPEAT</span><span>{st.staleBars}/{Math.round(st.tolerance)} bars {st.hypnotic ? '· HYPNOTIC ✓' : st.staleBars > st.tolerance * 0.7 ? '· getting predictable' : ''}</span></div>
        <div className="row"><span className="lbl">NEXT</span><span>{st.queue.map((q) => `${q.type}${q.len}`).join(' → ')}</span></div>
        {st.scheduled.slice(0, 2).map((s, i) => <div className="row" key={i}><span className="lbl">BAR {s.bar}</span><span>{s.msg}</span></div>)}
        {st.signals.length > 0 && <div className="row"><span className="lbl">DETECT</span><span>{st.signals.map((s) => s.kind).join(', ')}</span></div>}
        {st.tensionPlan && <div className="row"><span className="lbl">PREPARING</span><span>{st.tensionPlan.target}: {st.tensionPlan.steps.join(' › ')}</span></div>}
        <div className="row"><span className="lbl">THEMES</span><span>{(st.themes || []).filter((t) => !t.retired).slice(-3).map((t) => `${t.name}·${t.agent} ${Math.round(t.importance * 100)}`).join('  ') || 'none yet'}</span></div>
        <div className="row"><span className="lbl">SOURCES</span><span>{st.sources ? `lib ${st.sources.library} · inv ${st.sources.procedural} · dev ${st.sources.developed} · human ${st.sources.human}` : ''}</span></div>
        <div className="row"><span className="lbl">FORM</span><span>{st.anti ? `monotony ${st.anti.monotony}${st.anti.strategies.length ? ' · ' + st.anti.strategies.slice(-2).map((x) => x.name).join(', ') : ''}${st.anti.recipes.length ? ' · prep ' + st.anti.recipes.slice(-1)[0] : ''}` : ''}{st.noiseRole ? ` · noise ${st.noiseRole}` : ''}</span></div>
        {st.negotiation && st.negotiation.recent.length > 0 && (() => { const h = st.negotiation.recent[st.negotiation.recent.length - 1]; return <div className="row"><span className="lbl">NEGOTIATE</span><span>{h.agent.toUpperCase()} {h.intent.toLowerCase().replace(/_/g, ' ')} → {h.decision.toLowerCase()}</span></div>; })()}
        {st.conflicts && st.conflicts.active && <div className="row"><span className="lbl">CONFLICT</span><span>{st.conflicts.active.kind} · {st.conflicts.active.events.join(' › ') || 'opening'}</span></div>}
        {st.human && st.human.motifs.length > 0 && <div className="row"><span className="lbl">HUMAN</span><span>{st.human.motifs.slice(-3).map((h) => `${h.id}·${h.agent}${h.playingNow ? '▶' : ''} +${h.derived.length}`).join('  ')}</span></div>}
      </div>
      <div className="lcd">
        <div className="dims">{dims.map((d) => <div className="dim" key={d}><span>{d.slice(0, 7).toUpperCase()}</span><i><b style={{ width: `${(st.dims[d] || 0) * 100}%` }} /></i></div>)}</div>
      </div>
      <div className="lcd blue log-lcd">
        <div className="row"><span className="lbl">DECISIONS</span><span>{st.motifCount} motifs · {st.history.length} sections</span></div>
        <div className="log" ref={logRef}>
          {st.log.slice(-40).map((e) => <div key={e.n}><span className="k">{e.bar >= 0 ? `${e.bar}` : ''} {e.kind}</span> {e.msg}</div>)}
        </div>
      </div>
    </Zone>
  );
}

// ------------------------------------------------------------------ MASTER ENERGY (brain macros + modes)
const MACRO_C = { energy: '#ff2bd6', chaos: '#ff2a4f', density: '#00e5ff', aggression: '#ff7a1a', harmony: '#c6ff00', evolution: '#b86bff', repetition: '#5ad1ff', contamination: '#fff04a', noise: '#ff9cf0' };
const MACRO_T = { energy: 'up: louder, more hats · down: calm, few hats, no ghost notes', chaos: 'up: notes jump and slip · down: nobody cuts the bar', density: 'how many instruments play together', aggression: 'up: short and hard · down: long and soft', harmony: 'up: richer chords (7th, 9th) · down: bare fifths',
  evolution: 'up: ideas change from the first time · down: they come back as they were', repetition: 'up: one or two bars in a loop · down: more changes', contamination: 'how much the machine takes from what YOU play: it works after you touch a pattern', noise: 'how much room noise gets, from the next section' };
// SOUND MASK: one look for the whole piece. At 0 (or NONE) the sound is exactly the one without it.
export function MaskBar({ m, st }) {
  const k = st.mask || { id: 'none', amount: 0.6 }; const [v, setV] = useState(null); const amount = v ?? k.amount; const send = (id, a) => m.act({ type: 'mask', value: id ? { id } : { amount: a } });
  useEffect(() => { if (v !== null && Math.abs(v - k.amount) < 0.001) setV(null); }, [v, k.amount]);
  return (
    <div className="maskbar"><div className="btn-row">{MASKS.map(([id, l, c, t]) => <Btn key={id} size="sm" c={c} title={t} on={k.id === id} onClick={() => send(id)}>{l}</Btn>)}</div>
      {k.id !== 'none' && <Slider label="MASK" value={amount} c={(MASKS.find((x) => x[0] === k.id) || [])[2]} onChange={(x) => { setV(x); send(null, x); }} />}</div>
  );
}

// the number of the piece: write the same one on the phone and on the computer and you hear the same music
export function SeedBox({ m, seed }) {
  const [v, setV] = useState(null); const go = () => { const n = parseInt(v, 10); setV(null); if (v !== null && Number.isFinite(n) && n !== seed) m.newSeed(n); };
  return <label className="seed" title="the number of this piece. Write the same number on another device: same piece, same notes, same knobs">seed <input inputMode="numeric" aria-label="seed" maxLength={9} value={v ?? seed ?? ''} onFocus={(e) => e.target.select()} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter') { go(); e.target.blur(); } if (e.key === 'Escape') { setV(null); } }} onBlur={go} /></label>;
}
export function MasterPanel({ m, st, bare = false }) {
  const U = useful(st);
  return (
    <Zone title="MASTER ENERGY" bare={bare} className="master">
      <div className="knob-grid">
        {Object.keys(MACRO_C).filter((k) => k !== 'noise' || U.noise).map((k) => <Knob key={k} label={k.toUpperCase()} title={MACRO_T[k]} value={st.macros[k]} def={(st.macroRest || {})[k] ?? 0.5} c={MACRO_C[k]} onChange={(v) => m.act({ type: 'macro', key: k, value: v })} />)}
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>MODE</div>
      <div className="btn-row">
        {[['autonomous', 'AUTO', '#c6ff00'], ['collaborative', 'COLLAB', '#00e5ff'], ['manual', 'MANUAL', '#ffffff'], ['chaos', 'CHAOS', '#ff2a4f']].filter(([id]) => id !== 'chaos' || U.chaosMode || st.mode === 'chaos').map(([id, l, c]) => <Btn key={id} size="sm" c={c} on={st.mode === id} onClick={() => m.act({ type: 'mode', value: id })}>{l}</Btn>)}
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>SOUND MASK</div>
      <MaskBar m={m} st={st} />
      <div className="zone-title" style={{ marginTop: 10 }}>MIX BEHAVIOUR</div>
      <div className="btn-row">
        {[['clean', 'CLEAN', '#5ad1ff'], ['pushed', 'PUSHED', '#ffb300'], ['destroyed', 'DESTROYED', '#ff2a4f']].map(([id, l, c]) => <Btn key={id} size="sm" c={c} on={st.mixMode === id} onClick={() => m.act({ type: 'mixMode', value: id })}>{l}</Btn>)}
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>COLOUR {st.colour && !st.colourLock ? <span className="tag">{st.colour}</span> : null}</div>
      <div className="btn-row">
        {[[null, 'AUTO', '#c6ff00'], ['dry', 'DRY', '#ffffff'], ['clear', 'CLEAR', '#5ad1ff'], ['wide', 'WIDE', '#b86bff'], ['raw', 'RAW', '#ff2a4f']].map(([id, l, c]) => <Btn key={l} size="sm" c={c} on={(st.colourLock || null) === id} onClick={() => m.act({ type: 'colour', value: id })}>{l}</Btn>)}
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>LEAD</div>
      <div className="btn-row">
        {[['dark', 'DARK · POLY', '#b86bff'], ['classic', 'CLASSIC', '#ffb300']].map(([id, l, c]) => <Btn key={id} size="sm" c={c} on={(st.leadStyle || 'dark') === id} onClick={() => m.act({ type: 'leadStyle', value: id })}>{l}</Btn>)}
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>TOUCH</div>
      <div className="btn-row touch">
        {[['live', 'LIVE', '#fff04a', 'a note played harder is brighter, not only louder'], ['flat', 'FLAT', '#ffb300', 'velocity only changes the volume, as before']].map(([id, l, c, t]) => <Btn key={id} size="sm" c={c} title={t} on={(st.touch || 'flat') === id} onClick={() => m.act({ type: 'touch', value: id })}>{l}</Btn>)}
      </div>
      {U.pen && <><div className="zone-title" style={{ marginTop: 10 }}>SONGWRITER</div>
      <div className="btn-row pen">
        {[['on', 'ON', '#c6ff00', 'every song has its own character, tempo, chords and one theme that is said, developed and closed. Works with STYLE: FRENCH ELECTRO. A new song starts at the end of the phrase'], ['off', 'OFF', '#ffb300', 'the machine as it was before']].map(([id, l, c, t]) => <Btn key={id} size="sm" c={c} title={t} on={!!st.pen === (id === 'on')} onClick={() => m.act({ type: 'pen', value: id })}>{l}</Btn>)}
      </div></>}
      {U.mood && <><div className="zone-title" style={{ marginTop: 10 }}>MOOD</div>
      <div className="btn-row mood">
        {[['mixed', 'MIXED', '#c6ff00', 'two songs in the light, one in the dark. A new song starts at the end of the phrase'], ['dark', 'DARK', '#b86bff', 'only dark songs: low, uneven, with holes and endings that do not land'], ['classic', 'CLASSIC', '#ffb300', 'the songs as they were before']].map(([id, l, c, t]) => <Btn key={id} size="sm" c={c} title={t} on={(st.mood || 'classic') === id} onClick={() => m.act({ type: 'mood', value: id })}>{l}</Btn>)}
      </div></>}
      {U.crew && <><div className="zone-title" style={{ marginTop: 10 }}>CREW</div>
      <div className="btn-row crew">
        {[['on', 'ON', '#c6ff00', 'a drummer and a band who know the genre: written grooves and fills, ideas that develop, everybody together on the accents'], ['off', 'OFF', '#ffb300', 'the machine as it was before']].map(([id, l, c, t]) => <Btn key={id} size="sm" c={c} title={t} on={!!st.crew === (id === 'on')} onClick={() => m.act({ type: 'crew', value: id })}>{l}</Btn>)}
      </div></>}
      {U.gov && <><div className="zone-title" style={{ marginTop: 10 }}>BOTS</div>
      <div className="btn-row gov">
        {[['governed', 'GOVERNED', '#c6ff00', 'one score decides who plays, who rests and where the knobs go'], ['free', 'FREE', '#ffb300', 'every bot decides for itself: the behaviour before the governor']].map(([id, l, c, t]) => <Btn key={id} size="sm" c={c} title={t} on={(st.gov || 'free') === id} onClick={() => m.act({ type: 'gov', value: id })}>{l}</Btn>)}
      </div></>}
      {U.style && <><div className="zone-title" style={{ marginTop: 10 }}>STYLE</div>
      <div className="btn-row style">
        {[['electro', 'FRENCH ELECTRO', '#ff2bd6', 'slap bass in front, broken chords, cuts and sudden silence'], ['auto', 'ALL GENRES', '#00e5ff', 'house, techno, disco, garage, breaks, acid, downtempo: as before']].map(([id, l, c, t]) => <Btn key={id} size="sm" c={c} title={t} on={(st.style || 'auto') === id} onClick={() => m.act({ type: 'style', value: id })}>{l}</Btn>)}
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>MELODY</div>
      <div className="btn-row melody">
        {[['written', 'WRITTEN', '#c6ff00', 'whole phrases: an idea, its repeat, its answer and an ending'], ['loops', 'LOOPS', '#ffb300', 'one-bar ideas moved under the chords: the behaviour before the writer']].map(([id, l, c, t]) => <Btn key={id} size="sm" c={c} title={t} on={(st.melody || 'written') === id} onClick={() => m.act({ type: 'melody', value: id })}>{l}</Btn>)}
      </div></>}
      {!U.gov && <div className="help">PIECE writes everything by itself. BOTS, SONGWRITER, CREW, STYLE and MELODY come back with SONG.</div>}
      {U.gov && st.govState && <div className="help">now {st.govState.now}{st.govState.next ? ` · then ${st.govState.next}` : ''}</div>}
      <div className="zone-title form-title" style={{ marginTop: 10 }}>FORM <SeedBox m={m} seed={st.seed} /></div>
      <div className="btn-row">
        {[['song', 'SONG', '#c6ff00', 'verses and choruses'], ['piece', 'PIECE', '#ff2bd6', 'a written piece: one idea is born, grows, breaks and ends. Opening, odd measures, silence, a tempo that holds'], ['flow', 'FLOW', '#00e5ff', 'one long club form, as before']].map(([id, l, c, t]) => <Btn key={id} size="sm" c={c} title={t} on={(st.form || 'flow') === id} onClick={() => m.act({ type: 'form', value: id })}>{l}</Btn>)}
      </div>
      {st.piece && <div className="help">PIECE {st.piece.n} · {st.piece.label} · {st.piece.bpm} BPM · <b>{st.piece.part}</b> {st.piece.meter}{st.piece.of ? ` · part ${st.piece.i + 1} of ${st.piece.of}` : ''}</div>}
      {st.song && <div className="help">SONG {st.song.n} · {st.song.genre} · {st.song.bpm} BPM · <b>{st.song.part}</b>{st.song.feel && st.song.feel !== 'straight' ? ` (${st.song.feel === 'half' ? 'half time' : st.song.feel === 'stop' ? 'stop time' : 'ending'})` : ''}{st.song.partGenre && st.song.partGenre !== st.song.genre ? ` · ${st.song.partGenre}` : ''}<br />{st.song.parts.map((p, i) => i === st.song.at ? `[${p}]` : p).join(' → ')}</div>}
      <div className="zone-title" style={{ marginTop: 10 }}>NOISE</div>
      <div className="btn-row">
        {[[false, 'OFF · CLEAN KIT', '#5ad1ff'], [true, 'ON', '#ff7a1a']].map(([v, l, c]) => <Btn key={l} size="sm" c={c} on={!!st.drumNoise === v} onClick={() => m.act({ type: 'drumNoise', value: v })}>{l}</Btn>)}
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>QUALITY</div>
      <div className="btn-row hd">
        {[['on', 'HD', '#c6ff00', 'the mix in full width: real stereo, less mud, more air, a denser room'], ['off', 'CLASSIC', '#ffb300', 'the mix as it was before']].map(([id, l, c, t]) => <Btn key={id} size="sm" c={c} title={t} on={!!st.hd === (id === 'on')} onClick={() => m.act({ type: 'hd', value: id })}>{l}</Btn>)}
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>SOUNDS</div>
      <div className="btn-row bank">
        {[['on', 'NEW', '#c6ff00', 'every song also picks electric piano, clav, organ, strings, choir, talkbox, guitar, brass. The notes do not change'], ['off', 'CLASSIC', '#ffb300', 'only the sounds the machine was born with']].map(([id, l, c, t]) => <Btn key={id} size="sm" c={c} title={t} on={!!st.bank === (id === 'on')} onClick={() => m.act({ type: 'bank', value: id })}>{l}</Btn>)}
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>DRUMS</div>
      <div className="btn-row kit">
        {[['on', 'on', 'NEW', '#c6ff00', 'layered kick, snare and metal: short, dry, heavy'], ['off', 'on', 'BEFORE', '#5ad1ff', 'the drums of the previous version'], ['off', 'off', 'CLASSIC', '#ffb300', 'the first drums: a snare close to a clap, and more hits']].map(([k, r, l, c, t]) => <Btn key={l} size="sm" c={c} title={t} on={!!st.kit === (k === 'on') && (k === 'on' || !!st.snr === (r === 'on'))} onClick={() => { if (!!st.kit !== (k === 'on')) m.act({ type: 'kit', value: k }); if (!!st.snr !== (r === 'on')) m.act({ type: 'snr', value: r }); }}>{l}</Btn>)}
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>AUDIO</div>
      <div className="btn-row audio">
        {[['safe', 'SAFE', '#c6ff00', 'more sound kept ready: it does not crackle when the device is busy. Keys played by hand answer a little later'], ['fast', 'FAST', '#ffb300', 'the shortest delay, to play by hand: as before']].map(([id, l, c, t]) => <Btn key={id} size="sm" c={c} title={t} on={m.s.audioMode === id} onClick={() => m.setAudioMode(id)}>{l}</Btn>)}
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>YOUR EDITS</div>
      <div className="btn-row">
        {[['temporary', 'TEMP', '#ffb300'], ['persistent', 'PERSIST', '#ff2bd6'], ['learned', 'LEARNED', '#b86bff']].map(([id, l, c]) => <Btn key={id} size="sm" c={c} on={st.policy === id} onClick={() => m.act({ type: 'policy', value: id })}>{l}</Btn>)}
      </div>
      <div className="help">{{ autonomous: 'The brain controls everything; your edits are absorbed and may be overwritten later.', collaborative: 'The brain composes but protects what you touch for twice as long.', manual: 'The brain stops deciding: sections hold, patterns loop as you write them.', chaos: 'The brain hunts for unexpected combinations — still in key, still on the grid.' }[st.mode]}</div>
      <div className="lcd" style={{ marginTop: 8 }}>
        <div className="row"><span className="lbl">BPM</span><span className="mid">{st.bpm.toFixed(1)}</span></div>
        <div className="btn-row" style={{ marginTop: 2 }}>
          <Btn size="xs" c="#fff" onClick={() => m.act({ type: 'tempo', value: st.targetBpm - 2 })}>−2</Btn>
          <Btn size="xs" c="#fff" onClick={() => m.act({ type: 'tempo', value: st.targetBpm + 2 })}>+2</Btn>
          <span style={{ fontSize: 15 }}>→ {st.targetBpm}</span>
        </div>
      </div>
    </Zone>
  );
}

export function PersonalityMixer({ m, st, bare = false }) {
  const [mix, setMix] = useState(st.mix);
  useEffect(() => setMix(st.mix), [JSON.stringify(st.mix)]); // eslint-disable-line
  const apply = (nm) => m.act({ type: 'personality', mix: nm });
  const timer = useRef(null); // the sliders act by themselves half a second after you stop moving them (no hidden INJECT step)
  const slide = (nm) => { setMix(nm); clearTimeout(timer.current); timer.current = setTimeout(() => apply(nm), 500); };
  return (
    <Zone title="PERSONALITY" tag="blend identities" bare={bare}>
      {Object.entries(PERSONALITIES).map(([id, p]) => (
        <Slider key={id} label={p.name} c={p.color} value={mix[id] || 0} onChange={(v) => slide({ ...mix, [id]: v })} />
      ))}
      <div className="btn-row" style={{ marginTop: 6 }}>
        <Btn size="sm" c="#ff2bd6" onClick={() => apply(mix)}>INJECT BLEND</Btn>
        {Object.entries(PERSONALITIES).map(([id, p]) => <Btn key={id} size="xs" c={p.color} onClick={() => { const nm = { [id]: 1 }; setMix(nm); apply(nm); }}>{p.name.split(' ')[0]}</Btn>)}
      </div>
      <div className="help">A personality changes probabilities, harmony, arrangement strategy, rhythm and mutation — not just sounds. Identity "{st.identity.name}": {Object.entries(st.identity.tendencies).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${pct(v)}`).join(', ')}.</div>
    </Zone>
  );
}

// ------------------------------------------------------------------ SOUND LAB
const SOUND_C = { distortion: '#ff2a4f', saturation: '#ff7a1a', crush: '#fff04a', filter: '#00e5ff', resonance: '#5ad1ff', feedback: '#b86bff', width: '#c6ff00', chaos: '#ff2bd6', pressure: '#ff9cf0', noise: '#ffffff' };
export function SoundLab({ m, st, selected, setSelected, withMixer = true, bare = false }) {
  const a = st.agents.find((x) => x.id === selected) || st.agents[0];
  return (
    <Zone title="SOUND LAB" tag="engine macros · per-agent timbre" bare={bare}>
      <div className="knob-grid">
        {Object.keys(SOUND_C).map((k) => <Knob key={k} small size={46} label={k.toUpperCase()} value={st.sound[k]} c={SOUND_C[k]} def={k === 'filter' ? 0.5 : 0.3} fmt={k === 'filter' ? (v) => (v < 0.48 ? `LP${Math.round((0.5 - v) * 200)}` : v > 0.52 ? `HP${Math.round((v - 0.5) * 200)}` : 'OPEN') : undefined} onChange={(v) => m.sound(k, v)} />)}
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>AGENT SOUND
        <select className="plastic" value={a.id} onChange={(e) => setSelected(e.target.value)}>{st.agents.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <Btn size="xs" c="#fff" onClick={() => m.act({ type: 'presetStep', agent: a.id, dir: -1 })} aria-label="previous sound">◀</Btn>
        <span className="lcd preset-lcd">{a.preset || '—'}</span>
        <Btn size="xs" c="#fff" onClick={() => m.act({ type: 'presetStep', agent: a.id, dir: 1 })} aria-label="next sound">▶</Btn>
        <Btn size="xs" c="#ff2bd6" onClick={() => m.act({ type: 'presetRandom', agent: a.id })} aria-label="random sound" title="random sound">?</Btn>
        {BODIES[a.id] && <select className="plastic bodies" aria-label="instrument" title="how this part makes its sound: AUTO = the machine chooses, song by song" value={st.bank ? a.bodyPick : 0} onChange={(e) => m.act({ type: 'body', agent: a.id, value: e.target.value === 'auto' ? 'auto' : +e.target.value })}>{['auto', 0, ...BODIES[a.id]].map((b) => <option key={b} value={b}>{b === 'auto' ? `AUTO${st.bank && a.bodyPick === 'auto' ? ` · ${BODY_NAMES[a.body]}` : ''}` : BODY_NAMES[b]}</option>)}</select>}
        <span className="grit"><b>DISTORTION</b><span>{[['fine', 'FINE', 'clean curves: no digital dirt, the low end does not grind the rest'], ['classic', 'CLASSIC', 'the original, rougher sound']].map(([id, l, t]) => { const on = (st.grit || 'fine') === id; return <Btn key={id} size="xs" c={on ? '#ff7a1a' : '#fff'} on={on} title={t} onClick={() => m.act({ type: 'grit', value: id })}>{l}</Btn>; })}</span></span>
      </div>
      <div className="muted bank-info">{a.presetCount} sounds for {a.name} · bank {st.library ? st.library.sounds : ''} sounds · library {st.library ? st.library.parts : ''} parts</div>
      <div className="knob-grid">
        {Object.entries(a.timbre).filter(([k]) => !silent(st, a.id, k)).map(([k, v]) => <Knob key={k} small size={46} label={knobName(k)} value={v} c={AGENT_COLORS[a.id]} onChange={(nv) => m.timbre(a.id, k, nv)} />)}
      </div>
      {withMixer && <Mixer m={m} st={st} />}
    </Zone>
  );
}

export function Mixer({ m, st }) {
  const vus = useRef([]);
  useFrame(() => { const met = m.s.meter; if (!met) return; met.ch.forEach((v, i) => { const el = vus.current[i]; if (el) el.style.transform = `scaleY(${Math.min(1, Math.sqrt(v) * 1.1).toFixed(2)})`; }); }, [m]);
  return (
    <div className="mixer">
      {st.agents.map((a, i) => {
        const mx = st.mixer[a.id];
        return (
          <div className="strip" key={a.id} style={{ '--c': AGENT_COLORS[a.id] }}>
            <span className="nm">{a.name}</span>
            <span className="muted" title="automatic gain set by the brain's mix engineer (on top of your fader)" >{st.mixGain && st.mixGain[a.id] ? `A${st.mixGain[a.id] > 0 ? '+' : ''}${st.mixGain[a.id]}` : 'A 0'}</span>
            <div style={{ display: 'flex', gap: 3 }}>
              <input className="vfader" type="range" min="0" max="1" step="0.01" value={mx.vol} aria-label={`${a.name} volume`} onChange={(e) => m.act({ type: 'mix', agent: a.id, prop: 'vol', value: Number(e.target.value) })} />
              <div className="vu"><b ref={(el) => { vus.current[i] = el; }} /></div>
            </div>
            <input type="range" min="-1" max="1" step="0.05" value={mx.pan} style={{ width: '100%' }} aria-label={`${a.name} pan`} onChange={(e) => m.act({ type: 'mix', agent: a.id, prop: 'pan', value: Number(e.target.value) })} onDoubleClick={() => m.act({ type: 'mix', agent: a.id, prop: 'pan', value: 0 })} />
            <div className="strip-sends">
              <Knob small size={26} label={SEND_NAME.dly} title={`${a.name}: echo`} value={mx.dly ?? 0.5} c="#b86bff" onChange={(v) => m.act({ type: 'mix', agent: a.id, prop: 'dly', value: v })} />
              <Knob small size={26} label={SEND_NAME.rev} title={`${a.name}: room`} value={mx.rev ?? 0.5} c="#5ad1ff" onChange={(v) => m.act({ type: 'mix', agent: a.id, prop: 'rev', value: v })} />
            </div>
            <div className="btn-row" style={{ justifyContent: 'center', gap: 2 }}>
              <Btn size="xs" c="#ff2a4f" on={mx.mute} onClick={() => m.act({ type: 'mix', agent: a.id, prop: 'mute', value: !mx.mute })}>M</Btn>
              <Btn size="xs" c="#fff04a" on={mx.solo} onClick={() => m.act({ type: 'mix', agent: a.id, prop: 'solo', value: !mx.solo })}>S</Btn>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ LIVE CONTAMINATION
export function LivePads({ m, st, selected }) {
  const sel = st.agents.find((a) => a.id === selected) || st.agents[0];
  return (
    <div className="pads">
      <HoldPad label="STUTTER 1/16" sub="hold" c="#ff2bd6" onDown={() => m.stutter(true, 1)} onUp={() => m.stutter(false)} />
      <HoldPad label="STUTTER 1/8" sub="hold" c="#ff4f8b" onDown={() => m.stutter(true, 2)} onUp={() => m.stutter(false)} />
      <HoldPad label="REPEAT 1/4" sub="hold" c="#b86bff" onDown={() => m.stutter(true, 4)} onUp={() => m.stutter(false)} />
      <HoldPad label="INTERRUPT" sub="cut + impact" c="#ff2a4f" onDown={() => m.act({ type: 'interrupt', step: (m.position() || { step: 8 }).step + 0.5 })} />
      <HoldPad label="NOISE" sub="burst" c="#ff7a1a" onDown={() => m.noiseHit(60)} />
      <HoldPad label="METAL" sub="industrial hit" c="#ffb300" onDown={() => m.noiseHit(62)} />
      <HoldPad label="IMPACT" sub="boom" c="#fff04a" onDown={() => m.fxHit(72)} />
      <HoldPad label={st.freeze ? 'UNFREEZE' : 'FREEZE'} sub="hold the moment" c="#5ad1ff" onDown={() => m.act({ type: 'freeze', value: !st.freeze })} />
      <HoldPad label="REVERSE" sub={sel.name} c="#00e5ff" onDown={() => m.act({ type: 'reverse', agent: sel.id })} />
      <HoldPad label="DESTROY" sub={sel.name} c="#ff2a4f" onDown={() => m.act({ type: 'destroy', agent: sel.id })} />
      <HoldPad label="DENSITY +" c="#c6ff00" onDown={() => m.act({ type: 'density', delta: 0.15 })} />
      <HoldPad label="DENSITY −" c="#6fd6c0" onDown={() => m.act({ type: 'density', delta: -0.15 })} />
      <HoldPad label="GATE" sub="hold" c="#ff9cf0" onDown={() => m.fx('fx.gate', 0.9)} onUp={() => m.fx('fx.gate', 0)} />
      <HoldPad label="TAPE STOP" sub="one beat" c="#c6ff00" onDown={() => m.fx('fx.tapestop', 1, Math.round((m.sr || 48000) * 60 / (st.bpm || 120)))} />
      <HoldPad label="PITCH ↓" sub="hold" c="#5ad1ff" onDown={() => { m.ramp('riff.bend', -7, 0.15); m.ramp('bass.bend', -7, 0.15); }} onUp={() => { m.ramp('riff.bend', 0, 0.05); m.ramp('bass.bend', 0, 0.05); }} />
      <HoldPad label="DRIVE" sub="hold" c="#ff2a4f" onDown={() => m.ramp('auto.drive', 0.9, 0.05)} onUp={() => m.ramp('auto.drive', 0.1, 0.2)} />
    </div>
  );
}

export function LiveTools({ m, st, selected }) {
  const [taps, setTaps] = useState(null);
  const sel = st.agents.find((a) => a.id === selected) || st.agents[0];
  const tap = () => {
    const p = m.position(); if (!p) return;
    const s = Math.round(p.step) % 16;
    setTaps((t) => { const cur = t && t.bar === p.bar ? t : t && p.bar === t.bar + 1 && t.steps.length ? t : { bar: p.bar, steps: [] }; return { ...cur, steps: [...new Set([...cur.steps, s])].sort((a, b) => a - b) }; });
  };
  const inject = () => { if (taps && taps.steps.length) m.act({ type: 'inject', agent: sel.id, steps: taps.steps }); setTaps(null); };
  useEffect(() => {
    const onKey = (e) => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return; if (e.key === 't' || e.key === 'T') tap(); if (e.key === 'Enter') inject(); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className="live-tools">
      <div className="zone-title">TAP NEW RHYTHM INTO {sel.name} <span className="tag">key T · ENTER injects</span></div>
      <div className="btn-row">
        <HoldPad label="TAP" c="#c6ff00" onDown={tap} />
        <div className="lcd" style={{ flex: 1, minWidth: 140 }}><div className="row">{Array.from({ length: 16 }, (_, i) => <span key={i} style={{ opacity: taps && taps.steps.includes(i) ? 1 : 0.25 }}>{i % 4 === 0 ? '█' : '▮'}</span>)}</div></div>
        <Btn size="sm" c="#ff2bd6" disabled={!taps} onClick={inject}>INJECT</Btn>
      </div>
      <div className="zone-title" style={{ marginTop: 10 }}>GESTURES → AUTOMATION</div>
      <div className="btn-row">
        <Btn size="sm" c="#fff04a" onClick={() => m.startGesture(2)}>REC GESTURE 2 BARS</Btn>
        <Btn size="sm" c="#fff04a" onClick={() => m.startGesture(4)}>4 BARS</Btn>
        <Btn size="sm" c="#ffffff" disabled={!st.gestures.length} onClick={() => m.act({ type: 'clearGestures' })}>CLEAR ({st.gestures.length})</Btn>
        <Btn size="sm" c="#c6ff00" onClick={() => m.act({ type: 'swap', from: sel.id, to: sel.id === 'riff' ? 'acid' : 'riff' })}>HAND {sel.name} → {sel.id === 'riff' ? 'ACID' : 'RIFF'}</Btn>
      </div>
      <div className="help">After REC GESTURE, turn any SOUND LAB knob: the movement loops in sync and is written into DAW automation if capture is armed.</div>
    </div>
  );
}

export function Contamination({ m, st, selected }) {
  const sel = st.agents.find((a) => a.id === selected) || st.agents[0];
  return (
    <Zone title="LIVE CONTAMINATION" tag={`target: ${sel.name}`}>
      <LivePads m={m} st={st} selected={selected} />
      <div style={{ marginTop: 10 }}><LiveTools m={m} st={st} selected={selected} /></div>
    </Zone>
  );
}

// ------------------------------------------------------------------ RECORDING DECK
export function RecordingDeck({ m, s, st, bare = false }) {
  const fileRef = useRef(null);
  const [label, setLabel] = useState('');
  const [, force] = useState(0);
  useEffect(() => { if (!s.recording) return; const t = setInterval(() => force((x) => x + 1), 250); return () => clearInterval(t); }, [s.recording]);
  return (
    <Zone title="RECORDING DECK" tag="nothing stops" bare={bare} className="rec-deck">
      <div className="rec-col">
      <Btn className="snapshot-btn" size="huge" c="#fff04a" onClick={() => m.act({ type: 'snapshot', label: label || undefined })}>SNAPSHOT</Btn>
      <input placeholder="name the moment (optional)" value={label} onChange={(e) => setLabel(e.target.value)} style={{ width: '100%', marginTop: 8, padding: 6, borderRadius: 8, border: 0, fontFamily: 'var(--f-mono)' }} />
      <div className="snaplist">
        {st.snapshots.slice().reverse().map((x) => (
          <div key={x.id}><Led c={x.auto ? '#00e5ff' : '#fff04a'} lit /><span title={x.label}>{x.id} · {x.label} · bar {x.bar}</span>
            <Btn size="xs" c="#c6ff00" onClick={() => m.act({ type: 'recall', id: x.id })}>NEXT</Btn>
            <Btn size="xs" c="#ff2bd6" onClick={() => m.act({ type: 'recall', id: x.id, now: true })}>NOW</Btn>
            <Btn size="xs" c="#555" onClick={() => m.act({ type: 'deleteSnapshot', id: x.id })}>×</Btn></div>
        ))}
        {!st.snapshots.length && <div className="muted">No snapshots yet. Press when something extraordinary happens.</div>}
      </div>
      </div>
      <div className="rec-col">
      <div className="btn-row">
        {!s.recording ? <Btn size="big" c="#ff2a4f" onClick={() => m.startRecording()}>● REC WAV</Btn> : <Btn size="big" c="#ff2a4f" on className="pulse" onClick={() => m.stopRecording()}>■ STOP {s.recSeconds.toFixed(1)}s</Btn>}
        <Btn size="sm" c="#00e5ff" onClick={() => m.renderForecast(120)}>RENDER FUTURE 2 MIN</Btn>
        <Btn size="sm" c="#00e5ff" onClick={() => m.renderForecast(300)}>5 MIN</Btn>
      </div>
      <div className="btn-row" style={{ marginTop: 8 }}>
        <Btn size="sm" c="#c6ff00" onClick={() => m.saveProject()}>SAVE PROJECT</Btn>
        <Btn size="sm" c="#c6ff00" onClick={() => fileRef.current.click()}>LOAD</Btn>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files[0]; if (f) m.loadProject(f).catch((err) => m.toast('Load failed: ' + err.message)); e.target.value = ''; }} />
        <Btn size="sm" c="#b86bff" onClick={() => m.exportIdentity()}>EXPORT IDENTITY</Btn>
        <Btn size="sm" c="#b86bff" onClick={() => m.exportPatterns()}>EXPORT PATTERNS</Btn>
      </div>
      <div className="help">Live REC captures the master output sample-exact from the audio thread. RENDER FUTURE clones the brain and renders its next minutes offline while the live performance continues untouched. Session autosaves every 30 s.</div>
      </div>
    </Zone>
  );
}

// ------------------------------------------------------------------ SCOPE
export function Scope({ m }) {
  const ref = useRef(null); const buf = useRef(null); const last = useRef(0);
  useFrame(() => {
    const cv = ref.current; const an = m.analyser; const now = performance.now(); if (!cv || !an || now - last.current < 32) return; last.current = now; // 30 pictures a second are enough
    const W = cv.clientWidth, h = 44; if (cv.width !== W) { cv.width = W; cv.height = h; } if (!W) return;
    const g = cv.getContext('2d', { alpha: false }); const b = (buf.current = buf.current || { f: new Uint8Array(an.frequencyBinCount), t: new Uint8Array(an.fftSize) }); an.getByteFrequencyData(b.f); an.getByteTimeDomainData(b.t);
    g.fillStyle = '#1a1c1b'; g.fillRect(0, 0, W, h); g.fillStyle = '#555b57'; const bars = 48; for (let i = 0; i < bars; i++) { const v = b.f[Math.floor(Math.pow(i / bars, 2) * b.f.length * 0.7)] / 255; g.fillRect(Math.round(i / bars * W), h - v * h, Math.max(1, W / bars - 2), v * h); }
    g.strokeStyle = '#eceee6'; g.lineWidth = 1.5; g.beginPath(); const st = Math.max(1, Math.floor(b.t.length / W)); for (let i = 0; i < b.t.length; i += st) { const x = i / b.t.length * W, y = b.t[i] / 255 * h; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    const k = m.s.meter; if (k && k.peak > 0.93) { g.fillStyle = '#e8481c'; g.fillRect(W - 6, 0, 6, h); }
  }, [m]);
  return <canvas ref={ref} className="scope" title="the sound going out; red at the right edge: almost too loud" />;
}

// ------------------------------------------------------------------ DJ DECK — the PERFORMER's knobs (they move by themselves)
const DJ_C = { 'bass.cutoff': '#00e5ff', 'bass.res': '#5ad1ff', 'bass.env': '#c6ff00', 'bass.decay': '#a6ff4d', 'hat.decay': '#fff04a', 'kick.decay': '#ff2bd6', 'stab.cutoff': '#b86bff', 'auto.filter': '#ff7a1a', 'auto.delay': '#ff9cf0', 'auto.reverb': '#ffffff' };
export function DjDeck({ m, st }) {
  const knobs = st.dj || [];
  const [held, setHeld] = useState({}); // a knob you grab is yours for a minute: it shows YOUR value, not the performer's
  const throwT = useRef({});
  const grab = (k, v) => {
    setHeld((h) => ({ ...h, [k.id]: { v, t: Date.now() } }));
    if (k.id.startsWith('auto.')) {
      if (k.id === 'auto.filter') { m.sound('filter', v); return; }
      /* DELAY / REVERB THROW: your throw has its own send, so it passes at full strength even in a DRY section; it fades back after the minute */
      const uk = k.id.replace('auto.', 'user.'); m.fx(uk, v); clearTimeout(throwT.current[uk]); throwT.current[uk] = setTimeout(() => m.ramp(uk, 0, 2), 60000); return;
    }
    const [agent, key] = k.id.split('.'); m.timbre(agent, key, v);
  };
  const shown = (k) => { const h = held[k.id]; return h && Date.now() - h.t < 60000 ? h.v : (k.bipolar ? (k.value + 1) / 2 : k.value); };
  return (
    <div className="dj-deck">
      <div className="lcd dark dj-lcd"><div className="row"><span className="lbl">PERFORMER</span><span>{st.djLast ? st.djLast.replace(/^DJ: /, '') : 'listening…'}</span></div></div>
      <div className="knob-grid dj-knobs">
        {knobs.map((k) => (
          <Knob key={k.id} small size={50} label={k.label} c={DJ_C[k.id] || '#fff'}
            value={shown(k)}
            fmt={k.bipolar ? (v) => (v < 0.48 ? `LP ${Math.round((0.5 - v) * 200)}` : v > 0.52 ? `HP ${Math.round((v - 0.5) * 200)}` : 'OPEN') : undefined}
            onChange={(v) => grab(k, v)} />
        ))}
      </div>
      <div className="help">These knobs are played live by the PERFORMER agent (filter journeys, resonance swells, hat-decay rides, delay/reverb throws, bass kills before drops). Grab one and it is yours for ~1 minute.</div>
    </div>
  );
}
