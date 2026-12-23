import React, { useEffect, useRef, useState, useSyncExternalStore, useCallback } from 'react';

export const AGENT_COLORS = { kick: '#ff2bd6', snare: '#ffb300', hat: '#c6ff00', bass: '#00e5ff', acid: '#a6ff4d', riff: '#ff4f8b', stab: '#b86bff', noise: '#ff7a1a', atmos: '#5ad1ff', fx: '#fff04a', lead: '#ff9cf0' };
export const SECTION_COLORS = { INTRO: '#5ad1ff', GROOVE: '#c6ff00', DEVELOPMENT: '#a6ff4d', BUILD: '#ffb300', TENSION: '#ff7a1a', DROP: '#ff2bd6', BREAKDOWN: '#8a8aff', RELEASE: '#ff4f8b', VALLEY: '#6fd6c0', BURST: '#ff2a4f', ARR: '#ffffff' };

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
  return <button type="button" className={`btn ${size || ''} ${on ? 'on' : ''} ${className}`} style={c ? { '--c': c } : undefined} {...rest}>{children}</button>;
}
export function Led({ c = '#c6ff00', lit }) { return <span className={`led ${lit ? 'lit' : ''}`} style={{ '--c': c }} />; }

export function Knob({ label, value = 0, onChange, c = '#ff2bd6', size = 52, def = 0.5, fmt, small }) {
  const ref = useRef(null); const drag = useRef(null);
  const v = Math.max(0, Math.min(1, value));
  const onDown = (e) => { e.preventDefault(); ref.current.setPointerCapture(e.pointerId); drag.current = { y: e.clientY, v }; };
  const onMove = (e) => { if (!drag.current) return; const dv = (drag.current.y - e.clientY) / (e.shiftKey ? 600 : 160); const nv = Math.max(0, Math.min(1, drag.current.v + dv)); onChange && onChange(+nv.toFixed(3)); };
  const onUp = () => { drag.current = null; };
  const onWheel = (e) => { e.preventDefault(); onChange && onChange(Math.max(0, Math.min(1, +(v - Math.sign(e.deltaY) * 0.02).toFixed(3)))); };
  useEffect(() => { const el = ref.current; if (!el) return; el.addEventListener('wheel', onWheel, { passive: false }); return () => el.removeEventListener('wheel', onWheel); });
  const a0 = -135, a = a0 + v * 270; const r = size / 2;
  const arc = (from, to, rad) => { const p = (deg) => { const t = (deg - 90) * Math.PI / 180; return [r + rad * Math.cos(t), r + rad * Math.sin(t)]; }; const [x1, y1] = p(from), [x2, y2] = p(to); return `M${x1},${y1} A${rad},${rad} 0 ${to - from > 180 ? 1 : 0} 1 ${x2},${y2}`; };
  const gid = `kg${label}`.replace(/\W/g, '');
  return (
    <div className={`knob ${small ? 'sm' : ''}`}>
      <svg ref={ref} width={size} height={size} viewBox={`0 0 ${size} ${size}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onDoubleClick={() => onChange && onChange(def)} role="slider" aria-label={label} aria-valuenow={Math.round(v * 100)}>
        <defs>
          <radialGradient id={gid} cx="35%" cy="28%" r="75%"><stop offset="0" stopColor="#fff" /><stop offset="0.35" stopColor={c} /><stop offset="1" stopColor="#1a0030" /></radialGradient>
        </defs>
        <path d={arc(a0, 135, r - 3)} stroke="rgba(0,0,0,0.45)" strokeWidth="5" fill="none" strokeLinecap="round" />
        {v > 0.005 && <path d={arc(a0, a, r - 3)} stroke={c} strokeWidth="5" fill="none" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 3px ${c})` }} />}
        <circle cx={r} cy={r} r={Math.max(1, r - 9)} fill={`url(#${gid})`} stroke="rgba(255,255,255,0.6)" strokeWidth="1.5" />
        <circle cx={r} cy={r} r={Math.max(0, r - 15)} fill="rgba(255,255,255,0.12)" />
        <line x1={r} y1={r} x2={r + (r - 13) * Math.cos((a - 90) * Math.PI / 180)} y2={r + (r - 13) * Math.sin((a - 90) * Math.PI / 180)} stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
      <div className="kl">{label}</div>
      <div className="kv">{fmt ? fmt(v) : Math.round(v * 100)}</div>
    </div>
  );
}

export function Slider({ label, value, onChange, min = 0, max = 1, step = 0.01, c, fmt }) {
  return (
    <label className="slider" style={c ? { '--c': c } : undefined}>
      <span className="sl">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <span className="sv">{fmt ? fmt(value) : Math.round(value * 100)}</span>
    </label>
  );
}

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
    <button type="button" className={`pad ${d ? 'down' : ''}`} style={{ '--c': c }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setD(true); onDown && onDown(); }}
      onPointerUp={() => { setD(false); onUp && onUp(); }} onPointerCancel={() => { setD(false); onUp && onUp(); }}>
      {label}{sub && <small>{sub}</small>}
    </button>
  );
}
