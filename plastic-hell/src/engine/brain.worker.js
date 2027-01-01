// ENGINE B + C host: the musical brain and the performance director live in a Worker,
// clocked ONLY by audio frames reported by the AudioWorklet. No UI timer ever schedules a note.
import { Brain } from '../brain/brain.js';
import { planToEvents, renderBrain, AGENT_IDS } from '../brain/performance.js';
import { takeSong } from '../compose/take.js';
import { cleanLibrary, MINE_MODES } from '../brain/mysounds.js';

let brain = null; let port = null; let sr = 48000;
let playing = false; let source = 'brain'; // 'brain' | 'arrangement'
let arrangement = null; let arrPos = 0; let arrLoop = true;
let nextBarFrame = 0; let lastFrame = 0; let tickFrame = 0; let tickWall = 0;
// estimate the audio frame *now* — tick messages can arrive late or in bursts
const nowFrame = () => (tickWall ? tickFrame + Math.max(0, Date.now() - tickWall) * sr / 1000 : 0);
const NEUTRAL = [...Object.entries({ 'auto.filter': 0, 'auto.reverb': 0.1, 'auto.drive': 0, 'auto.noise': 0, 'auto.delay': 0.1, 'auto.level': 0, 'auto.clean': 0, 'auto.wet': 1, 'auto.fb': 0, 'auto.formant': 0.5, 'm.leadCarve': 0 }).map(([key, value]) => ({ key, value })), ...AGENT_IDS.flatMap((id) => ['again', 'acut', 'bend'].map((k) => ({ key: `${id}.${k}`, value: 0 })))];
const moved = new Set(); // what a page of COMPOSE has moved: it goes back to its place when the page stops moving it
function still(keep = null) { for (const k of [...moved]) { if (keep && keep.has(k)) continue; moved.delete(k); const rest = NEUTRAL.find((p) => p.key === k); port.postMessage({ type: 'param', key: k, value: rest ? rest.value : 0 }); } }
const bars = []; // {bar, start, frames, events, autos, sentE, sentA}
const LOOK = 0.2; // seconds of note dispatch lookahead
let reserve = 0; // SAFE audio: the engine works further ahead, so everything is sent a little earlier and a change lands a little later (0 = FAST, as before)
const GEN = 0.5; // generate next bar this long before it starts
let stateTimer = 0;

function post(msg, transfer) { self.postMessage(msg, transfer || []); }

function keepMine(list, mode) { brain.mySounds = cleanLibrary(list, AGENT_IDS); if (MINE_MODES.includes(mode)) brain.mineMode = mode; }
function postMine() { post({ type: 'mySounds', list: brain.mySounds, mode: brain.mineMode }); }

function generateBar(start) {
  let plan;
  if (source === 'arrangement' && arrangement) {
    if (arrPos >= arrangement.bars.length) { if (arrLoop) arrPos = 0; else { stopPlay(); post({ type: 'arrangementEnd' }); return null; } }
    const b = arrangement.bars[arrPos];
    plan = { bar: arrPos, bpm: b.bpm, swing: b.swing, notes: b.notes, auto: b.auto || [], section: b.section || { type: 'ARR', barInSection: arrPos, len: arrangement.bars.length }, chord: b.chord || '', log: [] };
    arrPos++; if (arrangement.page) for (const a of plan.auto) moved.add(a.key);
  } else plan = brain.nextBar();
  const r = planToEvents(plan, start, sr);
  const entry = { bar: plan.bar, start, frames: r.barFrames, events: r.events, autos: r.autos, sentE: 0, sentA: 0, plan };
  bars.push(entry); while (bars.length > 4) bars.shift();
  post({ type: 'bar', source, bar: plan.bar, start, frames: r.barFrames, bpm: plan.bpm, swing: plan.swing, section: plan.section, chord: plan.chord, notes: plan.notes, auto: plan.auto, log: plan.log });
  return entry;
}

function dispatch(frame) {
  const horizon = frame + (LOOK + reserve) * sr;
  for (const b of bars) {
    const evs = []; while (b.sentE < b.events.length && b.events[b.sentE].f < horizon) evs.push(b.events[b.sentE++]);
    const aus = []; while (b.sentA < b.autos.length && b.autos[b.sentA].f < horizon) aus.push(b.autos[b.sentA++]);
    if (evs.length) port.postMessage({ type: 'events', list: evs });
    if (aus.length) port.postMessage({ type: 'autos', list: aus });
  }
}

function onTick(frame) {
  lastFrame = frame;
  if (!playing) return;
  // recovery: the audio clock jumped (suspension, throttling) — resynchronise instead of bursting
  if (frame > nextBarFrame + sr * 1.5 && bars.length) {
    nextBarFrame = frame + (0.05 + reserve) * sr; bars.length = 0;
    port.postMessage({ type: 'cancelAll', from: 0 });
    if (brain) brain.say('brain', 'Audio clock interruption detected — resynchronised without losing musical state');
  }
  if (!bars.length && nextBarFrame < frame + (0.03 + reserve) * sr) nextBarFrame = frame + (0.06 + reserve) * sr; // never schedule into the past
  let guard = 0;
  while (frame + GEN * sr >= nextBarFrame && guard++ < 4) { const e = generateBar(nextBarFrame); if (!e) return; nextBarFrame += e.frames; }
  dispatch(frame);
  if (++stateTimer % 6 === 0) post({ type: 'state', state: brain.uiState(), frame });
}

// re-render the latest generated bar after an intervention: cancel unsent/unplayed notes and swap
function applyRerender(r) {
  if (!r || !bars.length) return;
  const b = bars[bars.length - 1]; if (b.bar !== r.bar) return;
  lastFrame = nowFrame(); const cutoff = Math.max(b.start, lastFrame + (0.04 + reserve) * sr);
  const chs = new Set(r.agents);
  port.postMessage({ type: 'cancel', from: cutoff, channels: r.agents });
  const fresh = planToEvents({ ...b.plan, notes: r.notes, auto: [] }, b.start, sr).events.filter((e) => e.f >= cutoff);
  const kept = b.events.filter((e) => !chs.has(e.c) || e.f < cutoff);
  b.events = kept.concat(fresh).sort((x, y) => x.f - y.f);
  b.sentE = b.events.findIndex((e) => e.f >= Math.max(cutoff, lastFrame + (LOOK + reserve) * sr)); if (b.sentE < 0) b.sentE = b.events.length;
  // anything between cutoff and the sent horizon must be sent now (it was cancelled)
  const now = b.events.filter((e) => e.f >= cutoff && e.f < lastFrame + (LOOK + reserve) * sr);
  if (now.length) port.postMessage({ type: 'events', list: now });
  b.plan = { ...b.plan, notes: b.plan.notes.filter((n) => !chs.has(n.ag)).concat(r.notes) };
  post({ type: 'barUpdate', bar: b.bar, notes: b.plan.notes });
}

function startPlay() {
  if (playing) return; playing = true; bars.length = 0;
  lastFrame = nowFrame(); nextBarFrame = lastFrame + (0.15 + reserve) * sr;
  if (source === 'brain' && brain) for (const p of brain.allParams()) port.postMessage({ type: 'param', ...p });
  post({ type: 'transport', playing });
}
function stopPlay() {
  playing = false; bars.length = 0;
  port.postMessage({ type: 'cancelAll', from: 0 }); still();
  post({ type: 'transport', playing });
}

self.onmessage = (e) => {
  const m = e.data;
  try { handle(m); } catch (err) {
    console.error('[brain]', err);
    post({ type: 'error', id: m.id, message: String(err && err.message || err), stack: String(err && err.stack || '') });
    if (brain) brain.say('brain', `Internal error survived: ${err.message}`);
  }
};

function handle(m) {
  switch (m.type) {
    case 'init': {
      sr = m.sampleRate; port = m.port; reserve = m.reserve || 0;
      port.onmessage = (ev) => { if (ev.data.type === 'tick') { const d = ev.data; if (d.wall >= tickWall) { tickFrame = d.frame; tickWall = d.wall || Date.now(); } try { onTick(nowFrame()); } catch (err) { console.error('[brain tick]', err); post({ type: 'error', message: 'tick: ' + err.message, stack: String(err.stack) }); } } };
      brain = m.restore ? Brain.restore(m.restore) : new Brain({ mySounds: m.mySounds && m.mySounds.list, mineMode: m.mySounds && m.mySounds.mode, seed: m.seed, mix: m.mix, identity: m.identity, form: m.form || 'song', gov: m.gov || 'governed', style: m.style || 'electro', crew: 'on', pen: 'on', touch: 'live', hd: 'on', bank: 'on', snr: 'on', kit: 'on', mood: m.mood || 'mixed' }); // the app writes SONGS by default (PIECE and FLOW are one click away)
      if (m.restore && m.restore.gov && m.restore.gov.pen === undefined) { brain.act({ type: 'pen', value: 'on' }); if (!brain.gov.crew) brain.act({ type: 'crew', value: 'on' }); } // a session saved before the SONGWRITER: the part that is playing ends, then the new way of writing starts (once; both switches stay yours)
      if (m.restore) for (const k of ['hd', 'bank', 'snr', 'kit']) if (m.restore[k] === undefined) brain.act({ type: k, value: k === 'kit' && m.restore.snr === 'off' ? 'off' : 'on' }); // a session saved before QUALITY and SOUNDS: they start once, both switches stay yours
      if (m.restore && brain.gov.mood === undefined) brain.gov.mood = 'mixed'; // a session saved before MOOD: the song that is playing stays, the next ones can be dark. The switch stays yours
      if (m.restore && m.restore.pieces === 1 && brain.form === 'piece') brain.act({ type: 'form', value: 'song' }); // one version put PIECE on by itself: the songs come back once, FORM stays yours
      if (m.restore && m.mySounds) keepMine(m.mySounds.list, m.mySounds.mode); // your sound library lives on the device, not in one session
      if (brain.gov.pen) try { const w = Brain.restore(JSON.parse(JSON.stringify(brain.serialize()))); for (let i = 0; i < 12; i++) w.nextBar(); } catch { /* only a rehearsal */ } // a copy writes the first bars and is thrown away: the first song is ready to be written fast when PLAY is pressed
      port.postMessage({ type: 'seed', value: brain.seed });
      for (const p of brain.allParams()) port.postMessage({ type: 'param', ...p });
      post({ type: 'ready', state: brain.uiState() });
      break;
    }
    case 'play': startPlay(); break;
    case 'stop': stopPlay(); break;
    case 'act': {
      if (!brain) break;
      const out = brain.act(m.action);
      for (const p of out.params) port.postMessage({ type: 'param', ...p });
      if (out.rerender && playing && source === 'brain') applyRerender(brain.rerender(out.rerender));
      if (/^(mySave|myDelete|mineMode)$/.test(m.action.type)) postMine();
      post({ type: 'acted', id: m.id, log: out.log, snapshot: out.snapshot || null, state: brain.uiState() });
      break;
    }
    case 'param': { // direct sound param, also stored in brain for persistence
      if (brain) brain.act({ type: m.kind || 'sound', key: m.key, value: m.value, agent: m.agent });
      port.postMessage({ type: 'param', key: m.fullKey || m.key, value: m.value });
      break;
    }
    case 'serialize': post({ type: 'serialized', id: m.id, data: brain.serialize() }); break;
    case 'restore': {
      const lib = brain ? brain.mySounds : [], mode = brain ? brain.mineMode : 'mix';
      brain = Brain.restore(m.data); if (brain.gov.mood === undefined) brain.gov.mood = 'mixed'; for (const k of ['hd', 'bank', 'snr', 'kit']) if (m.data[k] === undefined) brain.act({ type: k, value: k === 'kit' && m.data.snr === 'off' ? 'off' : 'on' }); keepMine([...lib, ...brain.mySounds.filter((s) => !lib.some((x) => x.id === s.id))], mode); postMine(); // a project brings its sounds in, and never removes yours
      if (playing) { bars.length = 0; port.postMessage({ type: 'cancelAll', from: 0 }); lastFrame = nowFrame(); nextBarFrame = lastFrame + (0.1 + reserve) * sr; }
      for (const p of brain.allParams()) port.postMessage({ type: 'param', ...p });
      post({ type: 'state', state: brain.uiState() });
      break;
    }
    case 'newSeed': {
      brain = Brain.reseed(brain, m.seed, m.identity);
      if (playing) { bars.length = 0; port.postMessage({ type: 'cancelAll', from: 0 }); lastFrame = nowFrame(); nextBarFrame = lastFrame + (0.1 + reserve) * sr; }
      for (const p of brain.allParams()) port.postMessage({ type: 'param', ...p });
      post({ type: 'state', state: brain.uiState() });
      break;
    }
    case 'reset': {
      brain = new Brain({ hd: brain ? brain.hd : 'on', bank: brain ? brain.bank : 'on', snr: brain ? brain.snr : 'on', kit: brain ? brain.kit : 'on', seed: m.seed, mix: m.mix, identity: m.identity, form: m.form || (brain && brain.form) || 'song', gov: m.gov || (brain && !brain.gov.on ? 'free' : 'governed'), melody: brain && !brain.gov.write ? 'loops' : 'written', style: m.style || (brain ? brain.gov.style : 'electro'), crew: !brain || brain.gov.crew ? 'on' : 'off', pen: !brain || brain.gov.pen ? 'on' : 'off', mood: brain ? brain.gov.mood : 'mixed', touch: brain ? brain.touchMode : 'live', mask: brain ? brain.mask : null, mySounds: brain && brain.mySounds, mineMode: brain && brain.mineMode });
      if (playing) { bars.length = 0; port.postMessage({ type: 'cancelAll', from: 0 }); lastFrame = nowFrame(); nextBarFrame = lastFrame + (0.1 + reserve) * sr; }
      for (const p of brain.allParams()) port.postMessage({ type: 'param', ...p });
      post({ type: 'state', state: brain.uiState() });
      break;
    }
    case 'exportIdentity': post({ type: 'identity', id: m.id, data: brain.memory.exportIdentity() }); break;
    case 'importIdentity': brain.memory.importIdentity(m.data); brain.say('memory', `Identity "${brain.memory.identity.name}" imported (${brain.memory.identity.vocabulary.length} learned motifs)`); break;
    case 'source': {
      if (m.source === 'brain' && arrangement && !arrangement.page) for (const b of arrangement.bars) for (const a of b.auto || []) if (/\.acut$|^auto\.(filter|drive|delay)$/.test(a.key)) moved.add(a.key); // a page sent to the DAW moves the same things
      source = m.source; if (m.arrangement) arrangement = m.arrangement; arrPos = m.from || 0; arrLoop = m.loop !== false;
      if (playing) { bars.length = 0; port.postMessage({ type: 'cancelAll', from: 0 }); lastFrame = nowFrame(); nextBarFrame = lastFrame + (0.08 + reserve) * sr; }
      still(); if (m.clean) for (const p of [...NEUTRAL, ...brain.allParams()]) port.postMessage({ type: 'param', ...p }); // COMPOSE starts from the sounds as designed: nothing the machine was doing (filters, kills, fades) stays on your page
      if (source === 'brain' && brain) { brain.mixGain = {}; for (const p of brain.allParams()) port.postMessage({ type: 'param', ...p }); } // the brain takes its mixer back
      post({ type: 'source', source });
      break;
    }
    case 'swap': if (source === 'arrangement') { arrangement = m.arrangement; arrPos %= Math.max(1, arrangement.bars.length); still(new Set(arrangement.bars.flatMap((b) => (b.auto || []).map((a) => a.key)))); } break; // COMPOSE: the page changed while it plays
    case 'takeSong': post({ type: 'song', id: m.id, ...takeSong(Brain.restore(structuredClone(brain.serialize()))) }); break; // COMPOSE: from a clone, the live brain is untouched
    case 'forecast': { // render the brain's future offline from a clone — the live brain is untouched
      const clone = Brain.restore(structuredClone(brain.serialize())); /* a deep copy: sharing the mixer let the clone move the live faders */
      const r = renderBrain(clone, m.seconds, m.sampleRate || sr);
      post({ type: 'forecast', id: m.id, events: r.events, autos: r.autos, frames: r.frames, params: brain.allParams(), plans: r.plans.length });
      break;
    }
    default: break;
  }
}
