// AUDIO + PERFORMANCE ANALYSIS of a validation run (streams the WAV; never loads it whole).
// usage: node validation/analyze.mjs <tag>   → writes <tag>-analysis.json and prints a summary
import fs from 'fs';
const tag = process.argv[2]; const dir = new URL('./', import.meta.url).pathname;
const wavPath = `${dir}${tag}.wav`; const tl = JSON.parse(fs.readFileSync(`${dir}${tag}-timeline.json`));

// ---------------------------------------------------------------- WAV
const fd = fs.openSync(wavPath, 'r'); const head = Buffer.alloc(44); fs.readSync(fd, head, 0, 44, 0);
const fmt = { riff: head.toString('ascii', 0, 4), wave: head.toString('ascii', 8, 12), format: head.readUInt16LE(20), channels: head.readUInt16LE(22), sampleRate: head.readUInt32LE(24), bits: head.readUInt16LE(34), dataBytes: head.readUInt32LE(40) };
const fileBytes = fs.statSync(wavPath).size; const sr = fmt.sampleRate; const frames = Math.floor(fmt.dataBytes / 4);
const N = 4096; const win = sr; // 1-second windows
const BANDS = [[20, 80, 'sub'], [80, 250, 'low'], [250, 800, 'lowmid'], [800, 3000, 'mid'], [3000, 8000, 'high'], [8000, 20000, 'air']];
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len; const wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j]; const vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } }
let peak = 0, sumSq = 0, sumL = 0, sumR = 0, clip = 0, n = 0; let zeroRun = 0, dropouts = 0;
const secs = []; const bandTot = BANDS.map(() => 0); const buf = Buffer.alloc(win * 4);
let pos = 44; let prevRms = 0;
while (pos < 44 + fmt.dataBytes) {
  const got = fs.readSync(fd, buf, 0, Math.min(buf.length, 44 + fmt.dataBytes - pos), pos); if (!got) break; pos += got;
  const fr = got / 4; let acc = 0, pk = 0; const mono = new Float64Array(fr);
  for (let i = 0; i < fr; i++) {
    const l = buf.readInt16LE(i * 4) / 32768, r = buf.readInt16LE(i * 4 + 2) / 32768; const a = Math.max(Math.abs(l), Math.abs(r));
    if (a > peak) peak = a; if (a > pk) pk = a; if (a >= 0.999) clip++;
    acc += l * l + r * r; sumL += l; sumR += r; mono[i] = (l + r) / 2; n++;
    if (a < 1e-4) zeroRun++; else { if (zeroRun > sr * 0.05 && prevRms > 0.02) dropouts++; zeroRun = 0; }
  }
  sumSq += acc; const rms = Math.sqrt(acc / (2 * fr)); prevRms = rms;
  const bands = BANDS.map(() => 0);
  if (fr >= N) { const re = new Float64Array(N), im = new Float64Array(N); const off = Math.floor((fr - N) / 2); for (let i = 0; i < N; i++) re[i] = mono[off + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); fft(re, im); for (let k = 1; k < N / 2; k++) { const f = k * sr / N; const p = re[k] * re[k] + im[k] * im[k]; const b = BANDS.findIndex(([lo, hi]) => f >= lo && f < hi); if (b >= 0) bands[b] += p; } }
  const bt = bands.reduce((a, b) => a + b, 0) || 1; bands.forEach((b, i) => { bandTot[i] += b / bt; });
  secs.push({ rmsDb: +(20 * Math.log10(rms + 1e-9)).toFixed(1), peak: +pk.toFixed(3) });
}
fs.closeSync(fd);
const rmsAll = Math.sqrt(sumSq / (2 * n)); const rmsDb = 20 * Math.log10(rmsAll + 1e-9); const peakDb = 20 * Math.log10(peak + 1e-9);
const silent = secs.filter((s) => s.rmsDb < -50).length;
const loud = secs.map((s) => s.rmsDb).sort((a, b) => a - b); const pct = (q) => loud[Math.floor(q * (loud.length - 1))];
const audio = {
  file: `${tag}.wav`, format: fmt.format === 1 ? 'PCM' : fmt.format, riffValid: fmt.riff === 'RIFF' && fmt.wave === 'WAVE', headerMatchesFile: fmt.dataBytes + 44 === fileBytes,
  sampleRate: sr, channels: fmt.channels, bits: fmt.bits, durationSec: +(frames / sr).toFixed(2), peakDbfs: +peakDb.toFixed(2), rmsDb: +rmsDb.toFixed(2), crestDb: +(peakDb - rmsDb).toFixed(2),
  dcOffset: { L: +(sumL / n).toExponential(2), R: +(sumR / n).toExponential(2) }, clippedSamples: clip, silentSeconds: silent, dropoutsOver50ms: dropouts,
  dynamics: { quietest10pctDb: pct(0.1), medianDb: pct(0.5), loudest10pctDb: pct(0.9), rangeDb: +(pct(0.9) - pct(0.1)).toFixed(1) },
  spectrumShare: Object.fromEntries(BANDS.map(([, , k], i) => [k, +(bandTot[i] / secs.length * 100).toFixed(1)])),
  rmsPerMinute: Array.from({ length: Math.ceil(secs.length / 60) }, (_, m) => { const w = secs.slice(m * 60, m * 60 + 60); return +(w.reduce((a, s) => a + s.rmsDb, 0) / w.length).toFixed(1); }),
};

// ---------------------------------------------------------------- PERFORMANCE / MUSIC (from the live polls)
const P = tl.polls; const AG = P[0].st.agents.map((a) => a.id);
const activity = Object.fromEntries(AG.map((id) => [id, +(100 * P.filter((p) => { const a = p.st.agents.find((x) => x.id === id); return a.on && a.level > 0 && a.notes > 0; }).length / P.length).toFixed(0)]));
const sections = []; for (const p of P) { const s = p.st.section; if (!s) continue; const last = sections.at(-1); if (!last || last.bar !== s.start) sections.push({ t: p.t, bar: s.start, type: s.type, len: s.len, lead: s.fg }); }
const layers = P.map((p) => p.st.agents.filter((a) => a.on && a.level > 0 && a.notes > 0 && !['kick', 'snare', 'hat', 'fx'].includes(a.id)).length);
const last = P.at(-1); const first = P[0];
const motifs = { themes: last.st.themes, themeEvents: tl.log.filter((e) => e.kind === 'obsession').map((e) => ({ t: e.t, bar: e.bar, msg: e.msg })), recalls: tl.log.filter((e) => /Recalling|returns|varied|Theme of act/.test(e.msg)).map((e) => ({ t: e.t, bar: e.bar, msg: e.msg })), motifsCreated: last.st.motifCount, sources: last.st.sources };
const keyChanges = []; for (const p of P) if (!keyChanges.length || keyChanges.at(-1).key !== p.st.key) keyChanges.push({ t: p.t, key: p.st.key });
const perf = {
  bars: last.st.bar - first.st.bar, sections: sections.length, sectionTypes: [...new Set(sections.map((s) => s.type))], keyChanges,
  agentActivityPct: activity, avgMelodicLayers: +(layers.reduce((a, b) => a + b, 0) / layers.length).toFixed(2), maxMelodicLayers: Math.max(...layers),
  scheduler: { eventsPlayed: last.meter.played, lateEvents: last.meter.late, droppedEvents: last.meter.dropped, maxLateMs: last.meter.maxLateMs, nanResets: last.meter.nan },
  memory: { heapStartMB: first.heapMB, heapEndMB: last.heapMB, heapMaxMB: Math.max(...P.map((p) => p.heapMB)), heapPerMinute: Array.from({ length: Math.ceil(P.length / 12) }, (_, m) => P[Math.min(P.length - 1, m * 12)].heapMB) },
  decisions: tl.log.length, decisionKinds: tl.log.reduce((o, e) => { o[e.kind] = (o[e.kind] || 0) + 1; return o; }, {}), pageErrors: tl.pageErrors.length,
  recordedSeconds: tl.recording.seconds, recorderMode: tl.recording.mode, recorderWarnings: tl.recording.errors,
};
// ---------------------------------------------------------------- v3: form, conflicts, noise, evolution, human material
const kinds = (k) => tl.log.filter((e) => e.kind === k);
const types = sections.map((x) => x.type); const trans = types.slice(1).map((t, i) => `${types[i]}>${t}`);
const tri = types.slice(2).map((t, i) => `${types[i]}>${types[i + 1]}>${t}`); const seenTri = new Set(); let triRep = 0; for (const t of tri) { if (seenTri.has(t)) triRep++; seenTri.add(t); }
const recipes = {}; for (const e of kinds('tension')) { const r = /· ([A-Z]+[A-Za-z]*):/.exec(e.msg); if (r) recipes[r[1]] = (recipes[r[1]] || 0) + 1; }
const roles = {}; for (const e of kinds('noise')) { const r = /role ([A-Z]+)/.exec(e.msg); if (r) roles[r[1]] = (roles[r[1]] || 0) + 1; }
const noiseByRolePolls = {}; for (const p of P) { const a = p.st.agents.find((x) => x.id === 'noise'); if (a && a.on && a.level > 0 && a.notes > 0) noiseByRolePolls[p.st.noiseRole || '?'] = (noiseByRolePolls[p.st.noiseRole || '?'] || 0) + 1; }
const v3 = last.st.anti ? {
  structure: { drops: types.filter((t) => t === 'DROP').length, buildToDrop: `${trans.filter((t) => t === 'BUILD>DROP').length}/${types.filter((t, i) => t === 'BUILD' && i < types.length - 1).length}`, distinctTransitions: new Set(trans).size, trigramRepetition: +(triRep / Math.max(1, tri.length)).toFixed(2), oddLengths: sections.filter((x) => ![4, 8, 16, 32].includes(x.len)).length, sectionLengths: sections.map((x) => x.len) },
  antiFormula: { strategies: kinds('anti').map((e) => ({ t: e.t, bar: e.bar, msg: e.msg })), recipes, longform: kinds('longform').map((e) => ({ t: e.t, bar: e.bar, msg: e.msg })), finalMonotony: last.st.anti.monotony, finalMetrics: last.st.anti.metrics },
  conflicts: { events: kinds('conflict').map((e) => ({ t: e.t, bar: e.bar, msg: e.msg })), recent: last.st.conflicts && last.st.conflicts.recent },
  noise: { rolesAnnounced: roles, activePollsByRole: noiseByRolePolls, activePct: activity.noise },
  evolution: { themes: last.st.themes.map((t) => ({ name: t.name, agent: t.agent, state: t.state, returns: t.returns, plays: t.plays, human: t.human, agents: t.agents, identity: t.identity, history: t.history })), stateChanges: kinds('obsession').filter((e) => /is now/.test(e.msg)).map((e) => ({ t: e.t, bar: e.bar, msg: e.msg })) },
  obsession: { stateChanges: kinds('obsession').filter((e) => /is now|DORMANT|REBORN|let go/.test(e.msg)).map((e) => ({ t: e.t, bar: e.bar, msg: e.msg })), orchestrations: kinds('obsession').filter((e) => /OBSESSION reorganises/.test(e.msg)).map((e) => ({ t: e.t, bar: e.bar, msg: e.msg })) },
  negotiation: { events: kinds('negotiation').map((e) => ({ t: e.t, bar: e.bar, msg: e.msg })), final: last.st.negotiation || null },
  composition: { events: tl.log.filter((e) => ['anti', 'intro'].includes(e.kind) || /Micro → section|unresolved pause|Return after silence|alone — negative space/.test(e.msg)).map((e) => ({ t: e.t, bar: e.bar, kind: e.kind, msg: e.msg })), drops: sections.filter((x) => x.type === 'DROP').length },
  plans: tl.log.filter((e) => e.kind === 'plan' || e.kind === 'space').map((e) => ({ t: e.t, bar: e.bar, kind: e.kind, msg: e.msg })),
  human: last.st.human || null, snapshots: last.st.snapshots || [],
} : null;
const res = { tag, audio, performance: perf, sections, motifs, interventions: tl.interventions || [], v3 };
fs.writeFileSync(`${dir}${tag}-analysis.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ audio, performance: { ...perf, keyChanges: perf.keyChanges.length } }, null, 1));
if (v3) console.log(JSON.stringify({ structure: v3.structure, recipes, strategies: v3.antiFormula.strategies.length, longform: v3.antiFormula.longform.length, conflicts: v3.conflicts.events.length, noiseRoles: roles, themes: v3.evolution.themes.map((t) => `${t.name}:${t.state}:${t.returns}r:${(t.agents || []).length}ag`) }));
