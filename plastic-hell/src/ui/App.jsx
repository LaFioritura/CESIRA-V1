import React, { useEffect, useMemo, useState } from 'react';
import { Machine } from '../engine/machine.js';
import { Btn, Zone, useMachine, usePlayhead, Led } from './controls.jsx';
import { DrumGrid, AgentGrid, ArrangementGrid, MutationGrid, HarmonicGrid } from './grids.jsx';
import { Conductor, MasterPanel, PersonalityMixer, SoundLab, Contamination, RecordingDeck, Scope } from './panels.jsx';
import { Daw } from './daw.jsx';

const machine = new Machine();
if (typeof window !== 'undefined') window.__plasticHell = machine; // for tests & curious humans

const TABS = [['drum', 'DRUM GRID', '#ff2bd6'], ['agents', 'AGENT GRID', '#c6ff00'], ['arrange', 'ARRANGEMENT', '#ffb300'], ['mutate', 'MUTATION', '#ff2a4f'], ['harmony', 'HARMONIC', '#00e5ff'], ['daw', 'DAW', '#b86bff']];

export default function App() {
  const s = useMachine(machine);
  const [tab, setTab] = useState('agents');
  const [selected, setSelected] = useState('riff');
  const [booting, setBooting] = useState(false);
  const pos = usePlayhead(machine, 30);
  const st = s.state;

  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); s.playing ? machine.stop() : machine.play(); }
      if (e.key === 's' || e.key === 'S') machine.act({ type: 'snapshot' });
      if (e.key === 'm' || e.key === 'M') machine.act({ type: 'mutate', target: 'all', mtype: 'chaos', intensity: 0.5 });
      if (e.key === 'f' || e.key === 'F') machine.act({ type: 'fill' });
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); machine.act({ type: 'undo' }); }
      const n = Number(e.key); if (n >= 1 && n <= 6) setTab(TABS[n - 1][0]);
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [s.playing]);

  useEffect(() => { if (!s.toast) return; const t = setTimeout(() => machine.set({ toast: null }), 3200); return () => clearTimeout(t); }, [s.toast]);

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

  return (
    <div className="device">
      <span className="screw" style={{ left: 14, top: 14 }} /><span className="screw" style={{ right: 14, top: 14 }} /><span className="screw" style={{ left: 14, bottom: 14 }} /><span className="screw" style={{ right: 14, bottom: 14 }} />
      <header className="topbar">
        <div className="logo"><div><h1>PLASTIC HELL</h1><small>AUTONOMOUS NOISE COMPOSITION WORKSTATION</small></div><span className="model">PH‑2001</span></div>
        <div className="zone" style={{ display: 'flex', gap: 10, alignItems: 'center', padding: 8 }}>
          <Btn size="big" c={s.playing ? '#ff2a4f' : '#c6ff00'} on={s.playing} onClick={() => (s.playing ? machine.stop() : machine.play())}>{s.playing ? '■ STOP' : '▶ PLAY'}</Btn>
          <div className="lcd" style={{ minWidth: 150 }}>
            <div className="row"><span className="lbl">BAR</span><span>{pos ? pos.bar : st.bar}</span><span className="lbl">STEP</span><span>{pos ? pos.step + 1 : '-'}</span></div>
            <div className="row"><span className="lbl">BPM</span><span>{st.bpm.toFixed(1)}</span><span>{st.root} {st.chord}</span></div>
          </div>
          <div style={{ flex: 1, minWidth: 160 }}><Scope m={machine} /></div>
          <div className="kv-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
            <span><Led c="#c6ff00" lit={s.audio === 'running'} /> AUDIO {s.audio}</span>
            <span><Led c="#ff2a4f" lit={s.recording} /> REC</span>
            <span><Led c="#b86bff" lit={s.daw.armed} /> CAPTURE</span>
          </div>
          {s.audio !== 'running' && s.playing && <Btn size="sm" c="#fff04a" className="pulse" onClick={() => machine.ctx.resume()}>RESUME AUDIO</Btn>}
        </div>
        <div className="zone" style={{ padding: 8, display: 'flex', gap: 8, alignItems: 'center' }}>
          <Btn size="sm" c="#ff2bd6" onClick={() => machine.act({ type: 'mutate', target: 'all', mtype: 'chaos', intensity: 0.55 })}>MUTATE</Btn>
          <Btn size="sm" c="#fff04a" onClick={() => machine.act({ type: 'snapshot' })}>SNAPSHOT</Btn>
          <Btn size="sm" c="#ffffff" onClick={() => { if (confirm('Wake a brand-new organism? (identity tendencies are kept, the performance memory is not)')) machine.newOrganism(st.mix); }}>NEW</Btn>
        </div>
      </header>

      <div className="main">
        <div className="col-left">
          <MasterPanel m={machine} st={st} />
          <PersonalityMixer m={machine} st={st} />
        </div>
        <Zone title="CONTROL GRID" tag="all views drive the same engine" className="grid-zone" right={<span className="muted">keys 1–6 · SPACE play · S snapshot · M mutate · F fill · T tap</span>}>
          <div className="tabs">{TABS.map(([id, l, c], i) => <Btn key={id} className="tab" size="sm" c={c} on={tab === id} onClick={() => setTab(id)}>{i + 1}·{l}</Btn>)}</div>
          {tab === 'drum' && <DrumGrid m={machine} st={st} pos={pos} />}
          {tab === 'agents' && <AgentGrid m={machine} st={st} pos={pos} selected={selected} setSelected={setSelected} />}
          {tab === 'arrange' && <ArrangementGrid m={machine} st={st} />}
          {tab === 'mutate' && <MutationGrid m={machine} st={st} />}
          {tab === 'harmony' && <HarmonicGrid m={machine} st={st} pos={pos} selected={selected} setSelected={setSelected} />}
          {tab === 'daw' && <Daw m={machine} s={s} st={st} />}
        </Zone>
        <div className="col-right">
          <Conductor st={st} />
        </div>
      </div>

      <div className="bottom">
        <SoundLab m={machine} st={st} selected={selected} setSelected={setSelected} />
        <Contamination m={machine} st={st} selected={selected} pos={pos} />
        <RecordingDeck m={machine} s={s} st={st} />
      </div>
      {s.toast && <div className="toast">{s.toast.msg}</div>}
      {s.busy && <div className="busy"><span className="pulse">{s.busy}</span></div>}
    </div>
  );
}
