import React, { useRef, useState } from 'react';
import { Btn, Led, AGENT_COLORS, SECTION_COLORS, useFrame } from './controls.jsx';
import { PianoRoll, AutomationEditor, PatternBank, AudioView } from './daw2.jsx';

const SUB = [['timeline', 'TIMELINE'], ['roll', 'PIANO ROLL'], ['auto', 'AUTOMATION'], ['patterns', 'PATTERNS'], ['audio', 'AUDIO']];
export function Daw({ m, s, st }) {
  const [sub, setSub] = useState('timeline'); const [sel, setSel] = useState(null);
  return (
    <div className="daw2">
      <div className="btn-row" style={{ marginBottom: 6 }}>{SUB.map(([id, l]) => <Btn key={id} size="xs" c="#b86bff" on={sub === id} onClick={() => setSub(id)}>{l}</Btn>)}
        {s.source === 'brain' ? <Btn size="xs" c="#c6ff00" disabled={!s.daw.length} onClick={() => m.playArrangement(0)} title="play what you captured (SPACE in this tab)">▶ PLAY DAW</Btn> : <Btn size="xs" c="#ff2bd6" on onClick={() => m.backToBrain()}>⟲ BRAIN</Btn>}
        <span className="muted">now playing: {s.source === 'arrangement' ? 'DAW ARRANGEMENT' : 'THE BRAIN'}</span>{sel && <span className="muted">clip selected: {s.daw.tracks[sel.ti].id.toUpperCase()}</span>}</div>
      {sub === 'timeline' && <DawTimeline m={m} s={s} st={st} sel={sel} setSel={setSel} onEdit={() => setSub('roll')} />}
      {sub === 'roll' && <PianoRoll m={m} s={s} st={st} sel={sel} />}
      {sub === 'auto' && <AutomationEditor m={m} s={s} />}
      {sub === 'patterns' && <PatternBank m={m} s={s} st={st} />}
      {sub === 'audio' && <AudioView m={m} s={s} />}
    </div>
  );
}

function DawTimeline({ m, s, st, sel, setSel, onEdit }) {
  const d = s.daw; const [zoom, setZoom] = useState(10); const [autoKey, setAutoKey] = useState(null);
  const drag = useRef(null); const headRef = useRef(null);
  const len = Math.max(d.length, ...d.tracks.flatMap((t) => t.clips.map((c) => c.start + c.len)), 16);
  const width = len * zoom + 40;
  useFrame(() => { const el = headRef.current; if (!el) return; const p = m.position(); if (p && s.source === 'arrangement') { el.style.display = 'block'; el.style.left = `${(p.bar + p.step / 16) * zoom}px`; } else if (p && d.armed) { el.style.display = 'block'; el.style.left = `${(d.length - 1 + p.step / 16) * zoom}px`; } else el.style.display = 'none'; }, [m, zoom, s.source, d.armed, d.length]);
  const clipOf = (ti, id) => d.tracks[ti].clips.find((c) => c.id === id);
  const onDown = (e, ti, c) => { e.stopPropagation(); setSel({ ti, id: c.id }); drag.current = { ti, id: c.id, x: e.clientX, start: c.start }; e.currentTarget.setPointerCapture(e.pointerId); };
  const onMove = (e) => { const g = drag.current; if (!g) return; const db = Math.round((e.clientX - g.x) / zoom); const c = clipOf(g.ti, g.id); if (c && c.start !== Math.max(0, g.start + db)) m.dawUpdate((dd) => { const cc = dd.tracks[g.ti].clips.find((x) => x.id === g.id); cc.start = Math.max(0, g.start + db); }); };
  const onUp = () => { drag.current = null; };
  const dup = () => sel && m.dawUpdate((dd) => { const t = dd.tracks[sel.ti]; const c = t.clips.find((x) => x.id === sel.id); if (!c) return; const end = Math.max(...t.clips.map((x) => x.start + x.len)); t.clips.push({ ...c, id: dd.nextClip++, start: Math.max(c.start + c.len, end) }); });
  const del = () => sel && m.dawUpdate((dd) => { const t = dd.tracks[sel.ti]; t.clips = t.clips.filter((x) => x.id !== sel.id); setSel(null); });
  const split = () => sel && m.dawUpdate((dd) => { const t = dd.tracks[sel.ti]; const c = t.clips.find((x) => x.id === sel.id); if (!c || c.len < 2) return; const h = Math.floor(c.len / 2); t.clips.push({ id: dd.nextClip++, start: c.start + h, src: c.src + h, len: c.len - h }); c.len = h; });
  const dupSection = () => m.dawUpdate((dd) => { // duplicate the whole arrangement region of the selected clip across all tracks
    if (!sel) return; const c = dd.tracks[sel.ti].clips.find((x) => x.id === sel.id); if (!c) return; const end = Math.max(...dd.tracks.flatMap((t) => t.clips.map((x) => x.start + x.len)));
    for (const t of dd.tracks) for (const x of t.clips.slice()) { const a = Math.max(x.start, c.start), b = Math.min(x.start + x.len, c.start + c.len); if (b > a) t.clips.push({ id: dd.nextClip++, start: end + (a - c.start), src: x.src + (a - x.start), len: b - a }); }
  });
  const autoKeys = Object.keys(d.automation);
  const ak = autoKey || autoKeys[0];
  return (
    <div>
      <div className="btn-row" style={{ marginBottom: 8 }}>
        <Btn size="sm" c="#ff2a4f" on={d.armed} className={d.armed ? 'pulse' : ''} onClick={() => m.arm(!d.armed)}>{d.armed ? '● CAPTURING' : '● ARM CAPTURE'}</Btn>
        {s.source === 'brain' ? <Btn size="sm" c="#c6ff00" disabled={!d.length} onClick={() => m.playArrangement(0)}>▶ PLAY ARRANGEMENT</Btn> : <Btn size="sm" c="#ff2bd6" on onClick={() => m.backToBrain()}>⟲ BACK TO THE BRAIN</Btn>}
        <Btn size="sm" c="#fff" disabled={!sel} onClick={dup}>DUPLICATE</Btn>
        <Btn size="sm" c="#fff" disabled={!sel} onClick={dupSection}>DUP ALL TRACKS</Btn>
        <Btn size="sm" c="#fff" disabled={!sel} onClick={split}>SPLIT</Btn>
        <Btn size="sm" c="#ff2a4f" disabled={!sel} onClick={del}>DELETE</Btn>
        <Btn size="sm" c="#c6ff00" disabled={!sel} onClick={onEdit}>EDIT NOTES</Btn>
        <Btn size="sm" c="#00e5ff" disabled={!d.length} onClick={() => m.renderArrangement()}>RENDER WAV</Btn>
        <Btn size="sm" c="#b86bff" disabled={!d.length} onClick={() => m.exportMidi()}>MIDI</Btn>
        <Btn size="xs" c="#fff" onClick={() => setZoom(Math.max(3, zoom - 3))}>−</Btn><Btn size="xs" c="#fff" onClick={() => setZoom(Math.min(40, zoom + 3))}>+</Btn>
        <Btn size="xs" c="#555" onClick={() => { if (confirm('Clear the captured arrangement?')) m.clearDaw(); }}>CLEAR</Btn>
        <span className="muted">{d.length} bars captured · source: {s.source.toUpperCase()}</span>
      </div>
      <div className="daw" onPointerMove={onMove} onPointerUp={onUp}>
        <div style={{ width: width + 156, position: 'relative' }}>
          <div className="druler">{Array.from({ length: Math.ceil(len / 8) + 1 }, (_, i) => <i key={i} style={{ left: i * 8 * zoom }}>{i * 8}</i>)}</div>
          <div className="dtrack"><div className="th">SECTIONS</div><div className="dlane" style={{ width }}>{d.sections.filter((x) => x.first).map((x, i) => <div key={i} className="clip" style={{ '--c': SECTION_COLORS[x.type] || '#fff', left: x.at * zoom, width: 6 * zoom, opacity: 0.7, cursor: 'default' }}><span>{x.type}</span></div>)}</div></div>
          {d.tracks.map((t, ti) => {
            const c = AGENT_COLORS[t.id];
            return (
              <div className="dtrack" key={t.id}>
                <div className="th"><Led c={c} lit={t.clips.length > 0} /><span style={{ width: 44 }}>{t.id.toUpperCase()}</span>
                  <Btn size="xs" c="#ff2a4f" on={t.mute} onClick={() => m.dawUpdate((dd) => { dd.tracks[ti].mute = !dd.tracks[ti].mute; })}>M</Btn>
                  <Btn size="xs" c="#fff04a" on={t.solo} onClick={() => m.dawUpdate((dd) => { dd.tracks[ti].solo = !dd.tracks[ti].solo; })}>S</Btn>
                  <input type="range" min="0" max="1.5" step="0.05" value={t.gain} style={{ width: 38 }} title="track gain" onChange={(e) => { const v = Number(e.target.value); m.dawUpdate((dd) => { dd.tracks[ti].gain = v; }); }} />
                  <Btn size="xs" c="#00e5ff" title="render this track as a WAV stem" disabled={!t.clips.length} onClick={() => m.renderStem(ti)}>⤓</Btn>
                </div>
                <div className="dlane" style={{ width }} onPointerDown={() => setSel(null)}>
                  {t.clips.map((cl) => <div key={cl.id} className={`clip ${sel && sel.ti === ti && sel.id === cl.id ? 'sel' : ''}`} style={{ '--c': c, left: cl.start * zoom, width: Math.max(3, cl.len * zoom - 1) }} onPointerDown={(e) => onDown(e, ti, cl)} onDoubleClick={onEdit} title={`bars ${cl.start}–${cl.start + cl.len} (source ${cl.src})`}><span>{cl.len >= 4 ? cl.len : ''}</span></div>)}
                </div>
              </div>
            );
          })}
          <div className="dtrack autolane"><div className="th">AUTOMATION {autoKeys.length > 0 && <select className="plastic" value={ak} onChange={(e) => setAutoKey(e.target.value)}>{autoKeys.map((k) => <option key={k}>{k}</option>)}</select>}</div>
            <div className="dlane" style={{ width, height: 38 }}>
              {ak && <svg width={width} height="38" style={{ position: 'absolute', left: 0, top: 0 }}><polyline fill="none" stroke="#fff04a" strokeWidth="2" points={(d.automation[ak] || []).map((p) => `${p.at * zoom},${36 - p.v * 34}`).join(' ')} /></svg>}
              {!autoKeys.length && <span className="muted" style={{ fontSize: 9, paddingLeft: 6 }}>arm capture + REC GESTURE, then move knobs</span>}
            </div>
          </div>
          <div ref={headRef} className="dhead" style={{ marginLeft: 156 }} />
        </div>
      </div>
      <div className="help">ARM CAPTURE writes what the brain actually plays into per-agent tracks (clips = continuous activity). Drag clips to move them (bar-quantised), duplicate, split, delete, mute/solo, set gain. PLAY ARRANGEMENT performs your edit through the same audio engine; RENDER WAV / ⤓ stems render offline, faster than real time. {st.bpm ? '' : ''}</div>
    </div>
  );
}
