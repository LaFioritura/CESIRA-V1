// MY SOUND — sculpt an instrument (attack, body, tail, colour), compare with the original, name it, and let the machine compose with it.
import React, { useEffect, useRef, useState } from 'react';
import { Knob, Btn, Zone, AGENT_COLORS } from './controls.jsx';
import { DESIGN } from '../brain/mysounds.js';

const GROUPS = [['ATTACK', '#ff7a1a'], ['BODY', '#c6ff00'], ['TAIL', '#00e5ff'], ['COLOUR', '#ff2bd6']];
const WHERE = { click: 0, pitch: 0, snap: 0, attack: 0, env: 0, glide: 0, decay: 2, release: 2, size: 2, drive: 3, res: 3, crush: 3, motion: 3, ftype: 3 }; // everything else is BODY
const third = (a, b, c) => (v) => (v < 0.34 ? a : v > 0.66 ? c : b);
const NAMES = { // [label, value text]
  kick: { click: ['CLICK'], pitch: ['PUNCH'], tune: ['TUNE'], model: ['TYPE', third('808', '909', 'FRENCH')], decay: ['LENGTH'], drive: ['DIRT'] },
  bass: { env: ['PLUCK'], glide: ['GLIDE'], cutoff: ['BRIGHT'], sub: ['SUB'], wave: ['WAVE'], model: ['TYPE', third('MOOG', 'FM', 'FOLD')], decay: ['LENGTH'], drive: ['DIRT'], res: ['RESO'] },
  lead: { attack: ['SOFT'], cutoff: ['BRIGHT'], wave: ['SAW'], fm: ['METAL'], release: ['LENGTH'], drive: ['DIRT'], res: ['RESO'] },
};
const MAIN = ['kick', 'bass', 'lead'];
const USES = [['off', 'ITS OWN', 'the machine never uses your sounds'], ['mix', 'BOTH', 'about half the times it changes a sound, it takes one of yours'], ['only', 'ONLY MINE', 'every instrument with a sound of yours always plays yours']];

export function MySound({ m, st, bare = false }) {
  const [id, setId] = useState('kick'); const [name, setName] = useState(''); const [side, setSide] = useState('B'); const [del, setDel] = useState(null);
  const orig = useRef(null); const mine = useRef(null); // A = the sound as you found it, B = yours
  const a = st.agents.find((x) => x.id === id); const spec = DESIGN[id]; const val = { ...(spec || {}), ...a.timbre };
  const keys = Object.keys(spec || a.timbre); const list = st.mySounds.filter((s) => s.agent === id); const solo = st.mixer[id].solo;
  const send = (t) => { for (const k of keys) if (t[k] !== undefined) m.timbre(id, k, t[k]); };
  const forget = () => { orig.current = null; mine.current = null; setSide('B'); };
  const release = () => { forget(); m.act({ type: 'design', agent: null }); };
  useEffect(() => () => { m.act({ type: 'design', agent: null }); }, [m]);
  useEffect(() => { forget(); }, [st.seed]); // a new piece starts from new sounds
  useEffect(() => { if (!del) return; const t = setTimeout(() => setDel(null), 3000); return () => clearTimeout(t); }, [del]);
  const pick = (x) => { release(); setId(x); setName(''); };
  const turn = (k, v) => {
    if (!orig.current) { orig.current = { ...val }; mine.current = { ...val }; m.act({ type: 'design', agent: id }); } // from the first touch nobody else moves this sound
    if (side === 'A') { send(mine.current); setSide('B'); }
    mine.current[k] = v; m.timbre(id, k, v);
  };
  const compare = () => { if (!orig.current) return; if (side === 'B') { send(orig.current); setSide('A'); } else { send(mine.current); setSide('B'); } };
  const start = (act) => { release(); m.act({ ...act, agent: id }); };
  const ok = name.trim().length > 0;
  const save = () => { if (!ok) return; if (side === 'A') send(mine.current); m.act({ type: 'mySave', agent: id, name }); m.toast(`“${name.trim().toUpperCase()}” is yours: the machine can compose with it`); setName(''); release(); };
  const erase = (s) => { if (del !== s.id) return setDel(s.id); m.act({ type: 'myDelete', id: s.id }); setDel(null); };
  const shown = (k) => (mine.current ? (side === 'A' ? orig.current : mine.current)[k] : val[k]);
  return (
    <Zone title="MY SOUND" tag="sculpt it, name it, the machine plays it" bare={bare}>
      <div className="ds">
        <div className="ds-edit">
          <div className="btn-row">
            {MAIN.map((x) => <Btn key={x} size="sm" c={AGENT_COLORS[x]} on={id === x} onClick={() => pick(x)}>{x.toUpperCase()}</Btn>)}
            <select className="plastic" aria-label="other instruments" value={MAIN.includes(id) ? '' : id} onChange={(e) => e.target.value && pick(e.target.value)}><option value="">OTHERS…</option>{st.agents.filter((x) => !MAIN.includes(x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
            <span className="ds-from"><Btn size="xs" c="#fff" aria-label="start from the previous sound" onClick={() => start({ type: 'presetStep', dir: -1 })}>◀</Btn><span className="lcd preset-lcd">{a.preset || '—'}</span><Btn size="xs" c="#fff" aria-label="start from the next sound" onClick={() => start({ type: 'presetStep', dir: 1 })}>▶</Btn></span>
            <Btn size="sm" c="#c6ff00" title="hear it on its own" onClick={() => m.tryOut(id)}>▶ TRY</Btn>
            <Btn size="sm" c="#fff04a" on={solo} title="only this instrument, inside the music" onClick={() => m.act({ type: 'mix', agent: id, prop: 'solo', value: !solo })}>SOLO</Btn>
            <Btn size="sm" c="#5ad1ff" on={side === 'A'} disabled={!orig.current} title="switch between the sound you started from and yours" onClick={compare}>{side === 'A' ? 'A · BEFORE' : 'B · MINE'}</Btn>
          </div>
          <div className="ds-groups">
            {GROUPS.map(([g, c], gi) => { const ks = keys.filter((k) => (WHERE[k] ?? 1) === gi); return ks.length ? (
              <div className="ds-group" key={g} style={{ '--c': c }}><b>{g}</b><div>
                {ks.map((k) => { const [label, fmt] = (NAMES[id] && NAMES[id][k]) || [k.toUpperCase()]; return <Knob key={id + k} small size={46} label={label} fmt={fmt} value={shown(k) ?? 0.5} def={orig.current ? orig.current[k] ?? 0.5 : val[k] ?? 0.5} c={c} onChange={(v) => turn(k, v)} />; })}
              </div></div>) : null; })}
          </div>
        </div>
        <div className="ds-lib">
          <form className="ds-save" onSubmit={(e) => { e.preventDefault(); save(); }}>
            <input aria-label="name of your sound" placeholder={`name this ${a.name.toLowerCase()}`} maxLength={18} value={name} onChange={(e) => setName(e.target.value)} />
            <Btn size="sm" type="submit" c="#ff2bd6" disabled={!ok} onClick={(e) => { e.preventDefault(); save(); }}>SAVE</Btn>
          </form>
          <div className="ds-list">
            {list.length ? list.map((s) => <span key={s.id} className="ds-item"><Btn size="xs" c={AGENT_COLORS[id]} on={a.presetId === s.id} onClick={() => start({ type: 'preset', id: s.id })}>{s.name}</Btn><Btn size="xs" c={del === s.id ? '#ff2a4f' : '#fff'} aria-label={`delete ${s.name}`} onClick={() => erase(s)}>{del === s.id ? 'DELETE?' : '×'}</Btn></span>) : <span className="muted">No {a.name.toLowerCase()} of yours yet: turn the knobs, give it a name, SAVE.</span>}
          </div>
          <div className="ds-uses"><b>THE MACHINE USES</b><div className="btn-row">{USES.map(([v, l, t]) => <Btn key={v} size="xs" c={st.mineMode === v ? '#c6ff00' : '#fff'} on={st.mineMode === v} title={t} onClick={() => m.act({ type: 'mineMode', value: v })}>{l}</Btn>)}</div></div>
        </div>
      </div>
    </Zone>
  );
}
