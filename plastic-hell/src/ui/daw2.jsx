// DAW 2.0 — piano roll, automation editor, pattern bank, audio (waveform / trim) — all on real musical data.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Btn, Led, AGENT_COLORS, useFrame } from './controls.jsx';
import { MODES, midiToName, NOTE_NAMES } from '../brain/theory.js';
import { T } from '../brain/patterns.js';
import { Rng } from '../brain/rng.js';

const DRUM_ROWS = { 0: [36], 1: [38, 39, 37], 2: [42, 46, 51, 49] };
const DRUM_NAMES = { 36: 'KICK', 37: 'RIM', 41: 'TOM LO', 45: 'TOM HI', 38: 'SNARE', 39: 'CLAP', 42: 'HAT', 46: 'OPEN', 49: 'CRASH', 51: 'RIDE' };

// ------------------------------------------------------------------ PIANO ROLL
export function PianoRoll({ m, s, st, sel }) {
  const d = s.daw; const [cell, setCell] = useState(14);
  const clip = sel ? d.tracks[sel.ti].clips.find((c) => c.id === sel.id) : null;
  if (!clip) return <div className="help">Select a clip in TIMELINE (click it), then edit its notes here. Captured material only appears after ARM CAPTURE.</div>;
  const ti = sel.ti; const agent = d.tracks[ti].id; const color = AGENT_COLORS[agent];
  const notes = []; for (let k = 0; k < clip.len; k++) { const bar = d.bars[clip.src + k]; if (!bar) continue; bar.notes.forEach((n, idx) => { if (n[0] === ti) notes.push({ bar: k, idx, n }); }); }
  const drum = ti <= 2;
  const pitches = drum ? DRUM_ROWS[ti] : (() => { const ps = notes.map((x) => x.n[2]); const lo = Math.min(...ps, 48) - 3, hi = Math.max(...ps, 60) + 3; const out = []; for (let p = hi; p >= lo; p--) out.push(p); return out; })();
  const scale = new Set((MODES[st.keyMode] || MODES.aeolian).map((x) => (x + st.keyRoot) % 12));
  const cols = clip.len * 16;
  const edit = (fn) => m.dawUpdate((dd) => { const c = m.makeUnique(dd, ti, clip.id); if (c) fn(dd, c); });
  const at = (col, pitch) => notes.find((x) => Math.abs(x.bar * 16 + x.n[1] - col) < 0.5 && x.n[2] === pitch);
  const click = (col, pitch, e) => edit((dd, c) => {
    const bar = dd.bars[c.src + Math.floor(col / 16)]; const s0 = col % 16;
    const i = bar.notes.findIndex((n) => n[0] === ti && Math.abs(n[1] - s0) < 0.5 && n[2] === pitch);
    if (i >= 0) { if (e.shiftKey) bar.notes[i][3] = bar.notes[i][3] > 0.85 ? 0.5 : bar.notes[i][3] > 0.6 ? 1 : 0.75; else if (e.altKey) bar.notes[i][4] = (bar.notes[i][4] % 8) + 1; else bar.notes.splice(i, 1); }
    else bar.notes.push([ti, s0, pitch, 0.9, 1, 0, 0]);
  });
  const all = (fn) => edit((dd, c) => { for (let k = 0; k < c.len; k++) { const bar = dd.bars[c.src + k]; bar.notes = bar.notes.map((n) => (n[0] === ti ? fn(n) : n)).filter(Boolean); } });
  return (
    <div>
      <div className="btn-row" style={{ marginBottom: 6 }}>
        <span className="sticker" style={{ background: color, color: '#1b1d1b' }}>{agent.toUpperCase()} · bars {clip.start}–{clip.start + clip.len}</span>
        <Btn size="sm" c="#c6ff00" onClick={() => m.playClip(clip)}>▶ LOOP CLIP</Btn>
        <Btn size="sm" c="#fff" onClick={() => all((n) => [n[0], Math.round(n[1]), n[2], n[3], n[4], n[5], n[6]])}>QUANTIZE 1/16</Btn>
        <Btn size="sm" c="#fff" onClick={() => all((n) => [n[0], n[1], n[2], Math.min(1, +(n[3] + 0.1).toFixed(2)), n[4], n[5], n[6]])}>VEL +</Btn>
        <Btn size="sm" c="#fff" onClick={() => all((n) => [n[0], n[1], n[2], Math.max(0.1, +(n[3] - 0.1).toFixed(2)), n[4], n[5], n[6]])}>VEL −</Btn>
        {!drum && <Btn size="sm" c="#fff" onClick={() => all((n) => [n[0], n[1], n[2] + 12, n[3], n[4], n[5], n[6]])}>OCT +</Btn>}
        {!drum && <Btn size="sm" c="#fff" onClick={() => all((n) => [n[0], n[1], n[2] - 12, n[3], n[4], n[5], n[6]])}>OCT −</Btn>}
        <Btn size="xs" c="#fff" onClick={() => setCell(Math.max(8, cell - 3))}>−</Btn><Btn size="xs" c="#fff" onClick={() => setCell(Math.min(30, cell + 3))}>+</Btn>
        <span className="muted">{notes.length} notes · click add/delete · SHIFT velocity · ALT length</span>
      </div>
      <div className="daw proll">
        <div style={{ width: 52 + cols * cell }}>
          {pitches.map((p) => (
            <div className="prow" key={p} style={{ height: drum ? 22 : 14 }}>
              <span className={`pname ${scale.has(p % 12) ? 'in' : ''} ${p % 12 === st.keyRoot ? 'root' : ''}`}>{drum ? DRUM_NAMES[p] : midiToName(p)}</span>
              {Array.from({ length: cols }, (_, col) => { const hit = at(col, p); return (
                <button type="button" key={col} className={`pcell ${col % 16 === 0 ? 'bar' : col % 4 === 0 ? 'beat' : ''} ${!drum && scale.has(p % 12) ? 'scale' : ''}`} style={{ width: cell }} onClick={(e) => click(col, p, e)} aria-label={`${agent} ${p} step ${col}`}>
                  {hit && <i style={{ '--c': color, width: Math.max(cell - 2, hit.n[4] * cell - 2), opacity: 0.35 + hit.n[3] * 0.65 }} />}
                </button>); })}
            </div>
          ))}
        </div>
      </div>
      <div className="help">Edits change the captured musical data of this clip (duplicated clips are made independent first). PLAY ARRANGEMENT / RENDER / MIDI use the edited notes.</div>
    </div>
  );
}

// ------------------------------------------------------------------ AUTOMATION EDITOR
const AUTOMATABLE = ['m.filter', 'm.distortion', 'm.saturation', 'm.feedback', 'm.width', 'bass.cutoff', 'bass.res', 'bass.env', 'riff.cutoff', 'riff.drive', 'stab.cutoff', 'acid.cutoff', 'hat.decay', 'kick.decay', 'auto.reverb', 'auto.delay'];
export function AutomationEditor({ m, s }) {
  const d = s.daw; const keys = [...new Set([...Object.keys(d.automation), ...AUTOMATABLE])];
  const [key, setKey] = useState(Object.keys(d.automation)[0] || 'm.filter'); const [zoom, setZoom] = useState(16); const drag = useRef(null);
  const len = Math.max(d.length, 16); const W = len * zoom; const H = 150;
  const pts = (d.automation[key] || []).slice().sort((a, b) => a.at - b.at);
  const interp = (d.autoInterp || {})[key] || 'step';
  const toPt = (e) => { const r = e.currentTarget.getBoundingClientRect(); return { at: Math.max(0, +((e.clientX - r.left) / zoom).toFixed(3)), v: Math.min(1, Math.max(0, +(1 - (e.clientY - r.top) / H).toFixed(3))) }; };
  const add = (e) => { if (e.target.tagName === 'circle') return; const p = toPt(e); m.dawUpdate((dd) => { (dd.automation[key] = dd.automation[key] || []).push(p); }); };
  const move = (e) => { const g = drag.current; if (!g) return; const p = toPt({ clientX: e.clientX, clientY: e.clientY, currentTarget: g.svg }); m.dawUpdate((dd) => { const arr = dd.automation[key]; if (arr && arr[g.i]) arr[g.i] = p; }); };
  const path = pts.map((p, i) => { const x = p.at * zoom, y = (1 - p.v) * H; if (i === 0) return `M${x},${y}`; return interp === 'step' ? `H${x} V${y}` : `L${x},${y}`; }).join(' ');
  return (
    <div>
      <div className="btn-row" style={{ marginBottom: 6 }}>
        <select className="plastic" value={key} onChange={(e) => setKey(e.target.value)}>{keys.map((k) => <option key={k}>{k}{d.automation[k] ? ` (${d.automation[k].length})` : ''}</option>)}</select>
        <span className="seg">{['step', 'linear'].map((x) => <Btn key={x} size="xs" c="#fff04a" on={interp === x} onClick={() => m.dawUpdate((dd) => { dd.autoInterp = { ...(dd.autoInterp || {}), [key]: x }; })}>{x.toUpperCase()}</Btn>)}</span>
        <Btn size="sm" c="#ff2a4f" disabled={!pts.length} onClick={() => m.dawUpdate((dd) => { delete dd.automation[key]; })}>CLEAR LANE</Btn>
        <Btn size="xs" c="#fff" onClick={() => setZoom(Math.max(4, zoom - 4))}>−</Btn><Btn size="xs" c="#fff" onClick={() => setZoom(Math.min(60, zoom + 4))}>+</Btn>
        <span className="muted">click to add · drag points · double-click to delete · gestures recorded live land here too</span>
      </div>
      <div className="daw" onPointerMove={move} onPointerUp={() => { drag.current = null; }}>
        <svg width={W} height={H} className="autosvg" onPointerDown={add} role="img" aria-label={`automation ${key}`}>
          {Array.from({ length: Math.ceil(len / 4) + 1 }, (_, i) => <line key={i} x1={i * 4 * zoom} x2={i * 4 * zoom} y1={0} y2={H} stroke="rgba(255,255,255,0.1)" />)}
          {pts.length > 0 && <path d={path} fill="none" stroke="#eceee6" strokeWidth="2" />}
          {pts.map((p, i) => <circle key={i} cx={p.at * zoom} cy={(1 - p.v) * H} r="6" fill="#e8481c" stroke="#fff" onPointerDown={(e) => { e.stopPropagation(); drag.current = { i: (d.automation[key] || []).indexOf(p), svg: e.currentTarget.ownerSVGElement }; }} onDoubleClick={() => m.dawUpdate((dd) => { dd.automation[key] = (dd.automation[key] || []).filter((q) => !(q.at === p.at && q.v === p.v)); })} />)}
        </svg>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ PATTERN BANK
export function PatternBank({ m, s, st }) {
  const d = s.daw; const bank = d.patterns || []; const [agent, setAgent] = useState('riff'); const [cmp, setCmp] = useState([]);
  const vary = (p) => { const r = new Rng(Date.now() & 0xffff); const pat = p.pattern.lanes.n ? T.varyPitch(T.varyRhythm(p.pattern, r, 1), r, 1) : T.varyRhythm(p.pattern, r, 2); m.dawUpdate((dd) => { dd.patterns.push({ ...p, id: dd.nextPattern++, name: `${p.name} var`, pattern: pat, at: Date.now() }); }); };
  return (
    <div>
      <div className="btn-row" style={{ marginBottom: 6 }}>
        <select className="plastic" value={agent} onChange={(e) => setAgent(e.target.value)}>{st.agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <Btn size="sm" c="#c6ff00" onClick={() => m.savePattern(agent)}>SAVE CURRENT PATTERN</Btn>
        <span className="muted">{bank.length} patterns · LOAD plays it live (and into the arrangement while capture is armed)</span>
      </div>
      <div className="pbank">
        {bank.slice().reverse().map((p) => (
          <div key={p.id} className="pitem" style={{ '--c': AGENT_COLORS[p.agent] }}>
            <MiniPattern p={p.pattern} c={AGENT_COLORS[p.agent]} />
            <span className="pname2">{p.name}</span>
            <div className="btn-row">
              <Btn size="xs" c="#c6ff00" onClick={() => m.act({ type: 'pattern', agent: p.agent, pattern: p.pattern })}>LOAD</Btn>
              <Btn size="xs" c="#fff" onClick={() => m.act({ type: 'pattern', agent: p.agent, pattern: p.pattern }).then(() => m.act({ type: 'agent', agent: p.agent, prop: 'locked', value: true }))}>LOAD+LOCK</Btn>
              <Btn size="xs" c="#fff" onClick={() => m.dawUpdate((dd) => { dd.patterns.push({ ...structuredClone(p), id: dd.nextPattern++, name: `${p.name} copy` }); })}>DUP</Btn>
              <Btn size="xs" c="#ff2bd6" onClick={() => vary(p)}>VARY</Btn>
              <Btn size="xs" c="#00e5ff" on={cmp.includes(p.id)} onClick={() => setCmp((c) => (c.includes(p.id) ? c.filter((x) => x !== p.id) : [...c, p.id].slice(-2)))}>CMP</Btn>
              <Btn size="xs" c="#555" onClick={() => m.dawUpdate((dd) => { dd.patterns = dd.patterns.filter((x) => x.id !== p.id); })}>×</Btn>
            </div>
          </div>
        ))}
        {!bank.length && <div className="help">Save the patterns you like from any agent; load, lock, vary and compare them later. The bank is saved with the project.</div>}
      </div>
      {cmp.length === 2 && <div className="pcompare">{cmp.map((id) => { const p = bank.find((x) => x.id === id); return p ? <div key={id}><b>{p.name}</b><MiniPattern p={p.pattern} c={AGENT_COLORS[p.agent]} big /></div> : null; })}</div>}
    </div>
  );
}
function MiniPattern({ p, c, big }) {
  const lanes = Object.entries(p.lanes || {}); const len = p.len || 16;
  return (
    <div className={`minipat ${big ? 'big' : ''}`}>
      {lanes.map(([k, lane]) => <div key={k} className="mrow">{Array.from({ length: len }, (_, i) => <i key={i} style={{ background: lane[i] ? c : undefined, opacity: lane[i] ? 0.4 + (lane[i].v || 0.8) * 0.6 : 1 }} />)}</div>)}
    </div>
  );
}

// ------------------------------------------------------------------ AUDIO (waveform of the last recording, trim, playback)
export function AudioView({ m, s }) {
  const rec = m.lastRecording; const cv = useRef(null); const audio = useRef(null); const [selR, setSel] = useState(null); const drag = useRef(null);
  const url = useMemo(() => (rec ? URL.createObjectURL(rec.blob) : null), [rec]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useFrame(() => {
    const c = cv.current; if (!c || !rec) return; const g = c.getContext('2d'); const w = (c.width = c.clientWidth * 2), h = (c.height = 240);
    g.fillStyle = '#1a1c1b'; g.fillRect(0, 0, w, h); const pk = rec.peaks; const n = pk.length / 2;
    g.fillStyle = '#eceee6'; for (let x = 0; x < w; x++) { const i = Math.floor((x / w) * n) * 2; const lo = pk[i] || 0, hi = pk[i + 1] || 0; g.fillRect(x, h / 2 - hi * h / 2, 1, Math.max(1, (hi - lo) * h / 2)); }
    if (selR) { g.fillStyle = 'rgba(232,72,28,0.4)'; g.fillRect(selR[0] / rec.seconds * w, 0, (selR[1] - selR[0]) / rec.seconds * w, h); }
    const a = audio.current; if (a && !a.paused) { g.fillStyle = '#e8481c'; g.fillRect(a.currentTime / rec.seconds * w, 0, 3, h); }
  }, [rec, selR]);
  if (!rec) return <div className="help">Record something with ● REC (top bar or REC · SAVE). The recording streams to disk; its waveform appears here for playback and trimming.</div>;
  const toSec = (e) => { const r = e.currentTarget.getBoundingClientRect(); return Math.max(0, Math.min(rec.seconds, ((e.clientX - r.left) / r.width) * rec.seconds)); };
  return (
    <div>
      <div className="btn-row" style={{ marginBottom: 6 }}>
        <span className="sticker">{rec.name} · {rec.seconds.toFixed(1)} s · {rec.mode}</span>
        <Btn size="sm" c="#c6ff00" onClick={() => { const a = audio.current; if (!a) return; if (a.paused) { if (selR) a.currentTime = selR[0]; a.play(); } else a.pause(); }}>▶ / ❚❚</Btn>
        <Btn size="sm" c="#ff2bd6" disabled={!selR} onClick={() => m.exportTrim(selR[0], selR[1])}>EXPORT SELECTION WAV</Btn>
        <Btn size="sm" c="#fff" disabled={!selR} onClick={() => setSel(null)}>CLEAR SELECTION</Btn>
        <span className="muted">{selR ? `${selR[0].toFixed(2)}–${selR[1].toFixed(2)} s` : 'drag on the waveform to select a region'}</span>
      </div>
      <canvas ref={cv} className="wave" onPointerDown={(e) => { const t0 = toSec(e); drag.current = t0; setSel([t0, t0]); e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (drag.current === null) return; const t1 = toSec(e); setSel([Math.min(drag.current, t1), Math.max(drag.current, t1)]); }} onPointerUp={() => { drag.current = null; }} />
      <audio ref={audio} src={url} preload="metadata" onTimeUpdate={(e) => { if (selR && e.currentTarget.currentTime >= selR[1]) e.currentTarget.pause(); }} />
      <div className="help">Playback and trimming read the WAV from disk (the recording is never loaded whole into memory). {void NOTE_NAMES}</div>
    </div>
  );
}
export { Led };
