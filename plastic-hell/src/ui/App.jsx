import React, { useEffect, useState, useRef } from 'react';
import { Machine } from '../engine/machine.js';
import { Btn, Zone, useMachine, usePlayhead, useIsMobile, Led } from './controls.jsx';
import { DrumGrid, AgentGrid, ArrangementGrid, MutationGrid, HarmonicGrid } from './grids.jsx';
import { MySound } from './design.jsx';
import { Conductor, MasterPanel, PersonalityMixer, SoundLab, Mixer, LivePads, LiveTools, RecordingDeck, Scope, DjDeck } from './panels.jsx';
import { Daw } from './daw.jsx';
import { Composer } from '../compose/composer.jsx';
import { degreeToMidi } from '../brain/theory.js';

const machine = new Machine();
// VARY: a gentle variation of the voice that leads now (it used to scramble all eleven voices at once)
const vary = () => { const st0 = machine.s.state; const id = (st0 && st0.plan && st0.plan.protagonist) || 'riff'; return machine.act({ type: 'mutate', target: id, mtype: 'rhythmic', intensity: 0.35 }); };
if (typeof window !== 'undefined') window.__plasticHell = machine; // for tests & curious humans

const TABS = [['drum', 'DRUM', '#ff2bd6'], ['agents', 'AGENTS', '#c6ff00'], ['arrange', 'ARRANGE', '#ffb300'], ['mutate', 'MUTATE', '#ff2a4f'], ['harmony', 'HARMONY', '#00e5ff'], ['daw', 'DAW', '#b86bff']];
const RACK = [['dj', 'DJ · PERFORMER', '#ff7a1a'], ['sound', 'SOUND LAB', '#00e5ff'], ['design', 'MY SOUND', '#fff04a'], ['mixer', 'MIXER', '#c6ff00'], ['live', 'TAP · GESTURE', '#ff2bd6'], ['persona', 'PERSONALITY', '#ffb300'], ['rec', 'REC · SAVE', '#ff2a4f']];
const MOBILE = [['grid', 'GRID', '▦'], ['brain', 'BRAIN', '◉'], ['macro', 'MACRO', '◎'], ['live', 'LIVE', '✦'], ['sound', 'SOUND', '≋'], ['rec', 'REC', '●']];

export default function App() {
  const s = useMachine(machine);
  const mobile = useIsMobile(900);
  const [tab, setTab] = useState('agents'); const tabRef = useRef('agents'); tabRef.current = tab;
  const [compose, setCompose] = useState(false); const composeRef = useRef(false); composeRef.current = compose; // MACHINE: it writes · COMPOSE: you write
  const goCompose = (on) => { if (on === composeRef.current) return; setCompose(on); setView('grid'); if (!on && machine.s.composing) machine.backToBrain(); };
  const [rack, setRack] = useState('dj');
  const [view, setView] = useState('grid');
  const [selected, setSelected] = useState('riff');
  const [booting, setBooting] = useState(false);
  const pos = usePlayhead(machine, 30);
  const st = s.state;
  // in the DAW tab, PLAY (and SPACE) plays the arrangement you captured; everywhere else it plays the brain
  const dawPlays = tab === 'daw' && s.daw.length > 0;
  const togglePlay = () => { const ms = machine.s; if (ms.playing) return machine.stop(); if (composeRef.current) return machine.playScore(ms.lastCompose || 'scene'); if (tabRef.current === 'daw' && ms.daw.length > 0 && ms.source === 'brain') return machine.playArrangement(0); return machine.play(); };

  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (composeRef.current) { if (e.code === 'Space') { e.preventDefault(); togglePlay(); } else machine.composeKey(e, true); return; }
      const NK = 'ASDFGHJK'.indexOf(e.key); const st0 = machine.s.state;
      if (e.shiftKey && NK >= 0) { if (st0 && !e.repeat) machine.hit(5, degreeToMidi({ root: st0.keyRoot, mode: st0.keyMode }, NK, 4), 0.95, 2); return; }
      if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
      if (e.key === 's' || e.key === 'S') machine.act({ type: 'snapshot' });
      if (e.key === 'm' || e.key === 'M') vary();
      if (e.key === 'n' || e.key === 'N') machine.newSeed();
      if (e.key === 'f' || e.key === 'F') machine.act({ type: 'fill' });
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); machine.act({ type: 'undo' }); }
      const n = Number(e.key); if (n >= 1 && n <= 6) { setTab(TABS[n - 1][0]); setView('grid'); }
      // live playing: Z X C V = kick / snare / hat / open hat · A–K = riff notes on the current scale
      const DR = { z: [0, 36], x: [1, 38], c: [2, 42], v: [2, 46] }; const k = e.key.toLowerCase();
      if (DR[k] && !e.repeat) machine.hit(DR[k][0], DR[k][1]);

    };
    const offKey = (e) => { if (composeRef.current) machine.composeKey(e, false); };
    window.addEventListener('keydown', onKey); window.addEventListener('keyup', offKey); return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', offKey); };
  }, [s.playing]);

  useEffect(() => { if (!s.toast) return; const t = setTimeout(() => machine.set({ toast: null }), 3200); return () => clearTimeout(t); }, [s.toast]);
  useEffect(() => { document.body.classList.toggle('is-mobile', mobile); document.body.classList.toggle('is-desktop', !mobile); }, [mobile]);

  const power = async () => { setBooting(true); try { await machine.boot(); await machine.play(); } catch (e) { console.error(e); machine.toast('Audio failed to start: ' + e.message); } setBooting(false); };

  if (!st) {
    return (
      <div className="boot">
        <div className="egg">
          <span className="sticker wiggle">ALTERNATIVE 2001 · PH-2001</span>
          <div className="logo" style={{ justifyContent: 'center', margin: '18px 0' }}><h1>PLASTIC<br />HELL</h1></div>
          <p>An autonomous noise-composition organism. Eleven electronic musicians and one conductor share a brain, a memory and a bad attitude. It already wants to make music — you are the other musician in the room.</p>
          <Btn size="huge" c="#c6ff00" onClick={power} disabled={booting}>{booting ? 'WAKING UP…' : '⏻ POWER ON'}</Btn>
          <p className="muted" style={{ fontSize: 10 }}>Everything runs inside this browser tab: Web Audio + AudioWorklet synthesis, a local composition brain in a worker. No cloud, no API, no samples downloaded.</p>
        </div>
      </div>
    );
  }

  const grid = (
    <>
      {tab === 'drum' && <DrumGrid m={machine} st={st} pos={pos} />}
      {tab === 'agents' && <AgentGrid m={machine} st={st} pos={pos} selected={selected} setSelected={setSelected} />}
      {tab === 'arrange' && <ArrangementGrid m={machine} st={st} />}
      {tab === 'mutate' && <MutationGrid m={machine} st={st} />}
      {tab === 'harmony' && <HarmonicGrid m={machine} st={st} pos={pos} selected={selected} setSelected={setSelected} />}
      {tab === 'daw' && <Daw m={machine} s={s} st={st} />}
    </>
  );
  const gridTabs = <div className="tabs">{TABS.map(([id, l, c], i) => <Btn key={id} className="tab" size="sm" c={c} on={tab === id} onClick={() => setTab(id)}>{mobile ? l : `${i + 1}·${l}`}</Btn>)}</div>;
  const overlays = <>{s.toast && <div className="toast">{s.toast.msg}</div>}{s.busy && <div className="busy"><span className="pulse">{s.busy}</span></div>}</>;
  const transport = <Btn size={mobile ? 'sm' : 'big'} c={s.playing ? '#ff2a4f' : '#c6ff00'} on={s.playing} onClick={togglePlay}>{s.playing ? '■ STOP' : dawPlays && !compose ? '▶ PLAY DAW' : '▶ PLAY'}</Btn>;
  const lcd = (
    <div className="lcd head-lcd">
      <div className="row"><span className="lbl">BAR</span><span>{pos ? pos.bar : st.bar}</span><span className="lbl">STEP</span><span>{pos ? pos.step + 1 : '-'}</span></div>
      <div className="row"><span className="lbl">BPM</span><span>{(s.composing ? s.score.bpm : st.bpm).toFixed(1)}</span><span>{s.composing ? (pos && pos.chord) || '' : `${st.root} ${st.chord}`}</span></div>
    </div>
  );
  const modeSw = <span className="mode-sw"><Btn size="sm" c="#c6ff00" on={!compose} title="the machine writes and plays" onClick={() => goCompose(false)}>MACHINE</Btn><Btn size="sm" c="#fff04a" on={compose} title="you write the music, with the same instruments" onClick={() => goCompose(true)}>✎ COMPOSE</Btn></span>;
  const resume = s.audio !== 'running' && s.playing && <Btn size="sm" c="#fff04a" className="pulse" onClick={() => machine.ctx.resume()}>RESUME AUDIO</Btn>;

  // ------------------------------------------------------------------ MOBILE: one view at a time + bottom nav
  if (mobile) {
    return (
      <div className="m-app">
        <header className="m-head">
          <div className="m-logo">PLASTIC<b>HELL</b></div>
          {transport}
          {lcd}
          {!compose && <><Btn size="sm" c="#c6ff00" onClick={() => machine.newSeed()} aria-label="new seed" title="NEW SEED: a new piece, your settings kept">🎲</Btn>
          <Btn size="sm" c="#fff04a" onClick={() => machine.act({ type: 'snapshot' })} aria-label="snapshot">📸</Btn></>}
        </header>
        <div className="m-sec"><span className="sticker" style={{ background: st.pcolor }}>{st.personality}</span><span>{st.section && st.section.type} {st.section ? `${st.bar - st.section.start + 1}/${st.section.len}` : ''}</span>{!compose && <span className="muted">{(st.strategy || '').toUpperCase()}</span>}{modeSw}{resume}</div>
        <main className="m-main">
          {compose && view === 'grid' && <Composer m={machine} s={s} st={st} pos={pos} mobile />}
          {!compose && view === 'grid' && <Zone title="CONTROL GRID" className="grid-zone">{gridTabs}<div className="grid-body">{grid}</div></Zone>}
          {view === 'brain' && <Conductor st={st} />}
          {view === 'macro' && <><MasterPanel m={machine} st={st} /><PersonalityMixer m={machine} st={st} /></>}
          {view === 'live' && <Zone title="LIVE CONTAMINATION" tag={`target: ${selected.toUpperCase()}`}><LivePads m={machine} st={st} selected={selected} /><div style={{ marginTop: 12 }}><LiveTools m={machine} st={st} selected={selected} /></div></Zone>}
          {view === 'sound' && <><MySound m={machine} st={st} /><Zone title="DJ · PERFORMER" tag="knobs played by the brain"><DjDeck m={machine} st={st} /></Zone><SoundLab m={machine} st={st} selected={selected} setSelected={setSelected} withMixer={false} /><Zone title="MIXER" tag="swipe →"><div className="mixer-scroll"><Mixer m={machine} st={st} /></div></Zone></>}
          {view === 'rec' && <RecordingDeck m={machine} s={s} st={st} />}
        </main>
        <nav className="m-nav">{MOBILE.map(([id, l, ic]) => <button key={id} type="button" className={view === id ? 'on' : ''} onClick={() => setView(id)}><i>{ic}</i>{l}</button>)}</nav>
        {overlays}
      </div>
    );
  }

  // ------------------------------------------------------------------ DESKTOP: everything on one screen, no page scroll
  return (
    <div className="d-app">
      <header className="d-head">
        <div className="logo"><div><h1>PLASTIC HELL</h1><small>AUTONOMOUS NOISE COMPOSITION WORKSTATION</small></div><span className="model">PH‑2001</span></div>
        {transport}
        {lcd}
        {modeSw}
        <div className="d-scope"><Scope m={machine} /></div>
        <div className="d-leds">
          <span><Led c="#c6ff00" lit={s.audio === 'running'} /> AUDIO</span>
          <span><Led c="#ff2a4f" lit={s.recording} /> REC</span>
          <span><Led c="#b86bff" lit={s.daw.armed} /> CAPTURE</span>
        </div>
        {resume}
        <div className="btn-row d-quick">
          {!compose && <><Btn size="sm" c="#c6ff00" title={`a new piece right now, with all your settings (key N)${st.seed !== undefined ? ' · seed ' + st.seed : ''}`} onClick={() => machine.newSeed()}>🎲 NEW SEED</Btn>
          <Btn size="sm" c="#ff2bd6" title="a gentle variation of the voice that leads now" onClick={vary}>VARY</Btn>
          <Btn size="sm" c="#fff04a" onClick={() => machine.act({ type: 'snapshot' })}>📸 SNAPSHOT</Btn></>}
          {!s.recording ? <Btn size="sm" c="#ff2a4f" onClick={() => machine.startRecording()}>● REC</Btn> : <Btn size="sm" c="#ff2a4f" on className="pulse" onClick={() => machine.stopRecording()}>■ {s.recSeconds.toFixed(0)}s</Btn>}
          {!compose && <Btn size="sm" c="#ffffff" onClick={() => { if (confirm('Wake a brand-new organism? (identity tendencies are kept, the performance memory is not)')) machine.newOrganism(st.mix); }}>NEW</Btn>}
        </div>
      </header>

      <div className={`d-body ${compose ? 'composing' : ''}`}>
        {!compose && <aside className="d-left">
          <MasterPanel m={machine} st={st} />
          <Zone title="LIVE PADS" tag={`target: ${selected.toUpperCase()}`} className="d-pads"><LivePads m={machine} st={st} selected={selected} /></Zone>
        </aside>}

        {compose && <Composer m={machine} s={s} st={st} pos={pos} />}
        {!compose && <><Zone title="CONTROL GRID" tag="all views drive the same engine" className="grid-zone d-center" right={gridTabs}>
          <div className="grid-body">{grid}</div>
        </Zone>

        <section className="zone d-rack">
          <div className="tabs rack-tabs">{RACK.map(([id, l, c]) => <Btn key={id} size="sm" c={c} on={rack === id} onClick={() => setRack(id)}>{l}</Btn>)}<span className="muted keys">SPACE play · N new seed · S snap · M vary · F fill · T tap · 1–6 grids</span></div>
          <div className="rack-body">
            {rack === 'dj' && <DjDeck m={machine} st={st} />}
            {rack === 'sound' && <SoundLab m={machine} st={st} selected={selected} setSelected={setSelected} withMixer={false} bare />}
            {rack === 'design' && <MySound m={machine} st={st} bare />}
            {rack === 'mixer' && <Mixer m={machine} st={st} />}
            {rack === 'live' && <LiveTools m={machine} st={st} selected={selected} />}
            {rack === 'persona' && <PersonalityMixer m={machine} st={st} bare />}
            {rack === 'rec' && <RecordingDeck m={machine} s={s} st={st} bare />}
          </div>
        </section>

        <Conductor st={st} className="d-right" /></>}
      </div>
      {overlays}
    </div>
  );
}
