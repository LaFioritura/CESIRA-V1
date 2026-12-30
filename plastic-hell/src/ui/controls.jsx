import React, { useEffect, useRef, useState, useSyncExternalStore, useCallback } from 'react';

export const AGENT_COLORS = { kick: '#ec6040', snare: '#f0a63c', hat: '#dccb50', bass: '#67a4dc', acid: '#a0be50', riff: '#ea8196', stab: '#ab94d6', noise: '#c0925f', atmos: '#6fb9b1', fx: '#cbc7b6', lead: '#eab0ca' };
export const SECTION_COLORS = { INTRO: '#8fb6c4', GROOVE: '#a3bb62', DEVELOPMENT: '#7fb58b', BUILD: '#e6b14e', TENSION: '#e18a48', DROP: '#e8583a', BREAKDOWN: '#9da0cf', RELEASE: '#df8fa0', VALLEY: '#83b8ac', BURST: '#d9607a', ARR: '#e4e5df' };
// colour is information: only these colours reach a key. Everything else asked for is drawn neutral; red marks what stops, records or throws away.
const MEANS = new Set([...Object.values(AGENT_COLORS), ...Object.values(SECTION_COLORS)]); export const means = (...cs) => cs.forEach((c) => MEANS.add(c)); const HOT = '#ff2a4f';

export function useMachine(machine) {
  return useSyncExternalStore(useCallback((cb) => machine.subscribe(cb), [machine]), () => machine.get());
}

// animation-frame clock for playheads (visual only — audio never depends on it)
export function useFrame(fn, deps = []) {
  useEffect(() => { let raf; const loop = () => { fn(); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, deps); // eslint-disable-line
}
export function usePlayhead(machine, fps = 30) {
  const [pos, setPos] = useState(null); const last = useRef(0); const lastKey = useRef('');
  useFrame(() => {
    const now = performance.now(); if (now - last.current < 1000 / fps) return; last.current = now;
    const p = machine.position(); const key = p ? `${p.bar}:${Math.floor(p.step)}` : '';
    if (key !== lastKey.current) { lastKey.current = key; setPos(p ? { bar: p.bar, step: Math.floor(p.step), frac: p.step, notes: p.b.notes, section: p.b.section, chord: p.b.chord } : null); }
  }, [machine]);
  return pos;
}

export function Btn({ c, on, children, className = '', size, ...rest }) {
  const tint = MEANS.has(c);
  return <button type="button" className={`btn ${size || ''} ${on ? 'on' : ''} ${tint ? 'tint' : c === HOT ? 'hot' : ''} ${className}`} style={tint ? { '--c': c } : undefined} {...rest}>{children}</button>;
}
export function Led({ c = '#e8481c', lit }) { return <span className={`led ${lit ? 'lit' : ''}`} style={{ '--c': MEANS.has(c) ? c : c === HOT || c === '#e8481c' ? '#e8481c' : '#5b5f59' }} />; }

export function Knob({ label, value = 0, onChange, c, size = 44, def = 0.5, fmt, small, title }) {
  const ref = useRef(null); const drag = useRef(null);
  const v = Math.max(0, Math.min(1, value));
  const onDown = (e) => { e.preventDefault(); ref.current.setPointerCapture(e.pointerId); drag.current = { y: e.clientY, v }; };
  const onMove = (e) => { if (!drag.current) return; const dv = (drag.current.y - e.clientY) / (e.shiftKey ? 600 : 160); const nv = Math.max(0, Math.min(1, drag.current.v + dv)); onChange && onChange(+nv.toFixed(3)); };
  const onUp = () => { drag.current = null; };
  const onWheel = (e) => { e.preventDefault(); onChange && onChange(Math.max(0, Math.min(1, +(v - Math.sign(e.deltaY) * 0.02).toFixed(3)))); };
  useEffect(() => { const el = ref.current; if (!el) return; el.addEventListener('wheel', onWheel, { passive: false }); return () => el.removeEventListener('wheel', onWheel); });
  const a0 = -135, a = a0 + v * 270; const r = size / 2;
  const arc = (from, to, rad) => { const p = (deg) => { const t = (deg - 90) * Math.PI / 180; return [r + rad * Math.cos(t), r + rad * Math.sin(t)]; }; const [x1, y1] = p(from), [x2, y2] = p(to); return `M${x1},${y1} A${rad},${rad} 0 ${to - from > 180 ? 1 : 0} 1 ${x2},${y2}`; };
  const t = (a - 90) * Math.PI / 180, cap = r - 7;
  return (
    <div className={`knob ${small ? 'sm' : ''}`} title={title}>
      <svg ref={ref} width={size} height={size} viewBox={`0 0 ${size} ${size}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onDoubleClick={() => onChange && onChange(def)} role="slider" aria-label={label} aria-valuenow={Math.round(v * 100)}>
        <path d={arc(a0, 135, r - 2)} stroke="#a3a69e" strokeWidth="3" fill="none" />
        {v > 0.005 && <path d={arc(a0, a, r - 2)} stroke="#e8481c" strokeWidth="3" fill="none" />}
        <circle cx={r} cy={r} r={Math.max(1, cap)} fill={MEANS.has(c) ? c : '#1b1d1b'} stroke="#1b1d1b" strokeWidth="1.5" />
        <line x1={r + cap * 0.3 * Math.cos(t)} y1={r + cap * 0.3 * Math.sin(t)} x2={r + (cap - 1) * Math.cos(t)} y2={r + (cap - 1) * Math.sin(t)} stroke={MEANS.has(c) ? '#1b1d1b' : '#fff'} strokeWidth="2.5" />
      </svg>
      <div className="kl">{label}</div>
      <div className="kv">{fmt ? fmt(v) : Math.round(v * 100)}</div>
    </div>
  );
}

export function Slider({ label, value, onChange, min = 0, max = 1, step = 0.01, c, fmt }) {
  return (
    <label className="slider">
      <span className="sl">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="sv">{fmt ? fmt(value) : Math.round(value * 100)}</span>
    </label>
  );
}

export function Wordmark({ as: T = 'span' }) { return <T className="wordmark" aria-label="PLASTIC HELL"><b>PLASTIC</b><i>HELL</i></T>; }

export function Zone({ title, tag, right, children, className = '', style, bare = false }) {
  if (bare) return <div className={`zone-bare ${className}`} style={style}>{children}</div>;
  return (
    <section className={`zone ${className}`} style={style}>
      <div className="zone-title"><span>{title}</span>{tag && <span className="tag">{tag}</span>}<span className="spacer" />{right}</div>
      {children}
    </section>
  );
}

export function useIsMobile(bp = 900) {
  const q = typeof window !== 'undefined' ? window.matchMedia(`(max-width: ${bp}px)`) : null;
  const [m, setM] = useState(q ? q.matches : false);
  useEffect(() => { if (!q) return; const f = () => setM(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []); // eslint-disable-line
  return m;
}

export function HoldPad({ label, sub, c, onDown, onUp }) {
  const [d, setD] = useState(false);
  return (
    <button type="button" className={`pad ${d ? 'down' : ''}`} 
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setD(true); onDown && onDown(); }}
      onPointerUp={() => { setD(false); onUp && onUp(); }} onPointerCancel={() => { setD(false); onUp && onUp(); }}>
      {label}{sub && <small>{sub}</small>}
    </button>
  );
}
