// SONG FORM — music in phases, not a continuous flow.
// In SONG mode the director no longer chains club sections freely: it plays SONGS. A song has parts
// (INTRO · VERSE · PRE · CHORUS · BRIDGE · OUTRO), each with its own role, harmony, idea and FEEL:
//   straight  — the normal groove
//   half      — "tempo disteso": half-time drums (kick 1 and the "and" of 2, snare on 3), long bass notes
//   stop      — "tempo interrotto": stop-time hits with rests; the band hits, the lead answers in the gaps
//   outro     — the song thins out and really ends
// The CHORUS keeps one hook that comes back every time; the VERSE has its own idea; the BRIDGE can change genre.
// When a song ends, a new one starts (new genre, tempo, key and material): a SET of songs, not one endless track.
// The parts map onto the existing section types, so the Composition Director, the mixer and the agents keep working.
import { buildProgression } from './theory.js';
import { hash01 } from './colour.js';
import { CHARACTERS } from './songwriter.js';

// genre = drum styles + bass style + tempo range (+ a preferred hook voice)
export const GENRES = {
  house: { label: 'HOUSE', kick: 'four', snare: 'back', hat: 'house', bass: ['offbeat', 'slap'], bpm: [120, 126], hook: ['stab', 'riff'] },
  techno: { label: 'TECHNO', kick: 'four', snare: 'back', hat: 'sixteen', bass: ['rolling', 'pump'], bpm: [126, 132], hook: ['riff', 'acid'] },
  disco: { label: 'DISCO', kick: 'four', snare: 'back', hat: 'offbeat', bass: ['octave', 'slap'], bpm: [114, 122], hook: ['stab', 'lead'] },
  garage: { label: 'GARAGE', kick: 'broken', snare: 'back', hat: 'garage', bass: ['syncop', 'reverse'], bpm: [128, 134], hook: ['stab', 'riff'] },
  breaks: { label: 'BREAKS', kick: 'broken', snare: 'broken', hat: 'broken', bass: ['syncop', 'octave'], bpm: [124, 132], hook: ['riff', 'lead'] },
  acid: { label: 'ACID', kick: 'four', snare: 'back', hat: 'sixteen', bass: ['rolling', 'reverse'], bpm: [124, 130], hook: ['acid', 'riff'] },
  electro: { label: 'FRENCH ELECTRO', kick: 'four', snare: 'back', hat: 'offbeat', bass: ['slap', 'octave'], bpm: [108, 124], hook: ['stab', 'riff'] }, // only with STYLE: FRENCH ELECTRO
  downtempo: { label: 'DOWNTEMPO', kick: 'half', snare: 'half', hat: 'swing', bass: ['sustained', 'syncop'], bpm: [112, 120], hook: ['lead', 'stab'] },
};
export const GENRE_W = {
  destroyer: { house: 1, disco: 0.8, techno: 0.6, garage: 0.35, breaks: 0.3, downtempo: 0.15 },
  industrial: { techno: 1, breaks: 0.7, garage: 0.3, house: 0.25, downtempo: 0.2 },
  acid: { acid: 1, techno: 0.6, house: 0.5, breaks: 0.25 },
  pop: { disco: 1, house: 0.9, garage: 0.5, downtempo: 0.4, breaks: 0.2 },
  noise: { breaks: 1, techno: 0.8, garage: 0.3, downtempo: 0.3 },
};
// part → existing section type (the composer's purpose, density and drums follow from it)
const PART_TYPE = { INTRO: 'INTRO', VERSE: 'GROOVE', PRE: 'BUILD', CHORUS: 'DROP', OUTRO: 'VALLEY' };
const TEMPLATES = [
  { name: 'verse-chorus', parts: [['INTRO', 8], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['BRIDGE', 16], ['CHORUS', 16], ['OUTRO', 8]] },
  { name: 'short song', parts: [['INTRO', 8], ['VERSE', 16], ['CHORUS', 16], ['VERSE', 16], ['CHORUS', 16], ['BRIDGE', 8], ['CHORUS', 16], ['OUTRO', 8]] },
  { name: 'hook first', parts: [['INTRO', 4], ['CHORUS', 8], ['VERSE', 16], ['PRE', 8], ['CHORUS', 16], ['BRIDGE', 16], ['VERSE', 8], ['CHORUS', 16], ['OUTRO', 8]] },
  { name: 'club song', parts: [['INTRO', 16], ['VERSE', 16], ['BRIDGE', 8], ['CHORUS', 16], ['VERSE', 16], ['BRIDGE', 16], ['PRE', 8], ['CHORUS', 32], ['OUTRO', 16]] },
];
export const PART_NAMES = { INTRO: 'INTRO', VERSE: 'STROFA', PRE: 'PRE-RIT.', CHORUS: 'RITORNELLO', BRIDGE: 'BRIDGE', OUTRO: 'OUTRO' };
const MEL = ['riff', 'stab', 'lead', 'acid', 'bass'];

export class SongForm {
  constructor(brain) { this.brain = brain; this.song = null; this.pend = null; this.n = 0; this.qi = 0; this.lastGenre = null; }
  of(sec) { return sec && this.song && sec.songN === this.song.n ? this.song : sec && this.pend && sec.songN === this.pend.n ? this.pend : null; }

  // ---------------------------------------------------------------- a new song
  newSong(rng) {
    const b = this.brain; const P = b.P; const dom = P.dominant || 'destroyer';
    const gw = { ...(GENRE_W[dom] || GENRE_W.destroyer) }; if (this.lastGenre && gw[this.lastGenre]) gw[this.lastGenre] *= 0.25; // the next song changes genre
    const gov = b.gov && b.gov.on ? b.gov : null; // GOVERNED: the genre also decides the form, the tempo and the feels of the song
    const genre = gov && gov.style === 'electro' ? 'electro' : rng.weighted(gov ? gov.genreWeights(gw) : gw); const alts = Object.keys(gw).filter((g) => g !== genre);
    const alt = genre === 'electro' ? 'electro' : rng.weighted(Object.fromEntries(alts.map((g) => [g, gw[g] + (g === 'downtempo' ? 0.5 : 0)])));
    let tpl = TEMPLATES[(this.n === 0 ? rng.int(0, 1) : rng.int(0, TEMPLATES.length - 1))];
    const G = GENRES[genre]; let bpm = rng.int(G.bpm[0], G.bpm[1]);
    if (gov) { const f = gov.shape(genre, this.n + 1); tpl = { name: f.name, parts: f.parts }; if (f.bpm) bpm = f.bpm; }
    const en = (id) => b.agents[id] && b.agents[id].enabled;
    const hookW = Object.fromEntries(MEL.filter((id) => en(id) && id !== 'bass').map((id) => [id, ((P.focus[id] ?? 0.3) + 0.05 + (G.hook.includes(id) ? 0.6 : 0) + (id === 'lead' && (P.focus.lead ?? 0) < 0.5 ? -0.2 : 0)) * (id === 'acid' && genre !== 'acid' ? 0.35 : 1)]));
    if (genre === 'electro') { delete hookW.acid; if (hookW.lead) hookW.lead *= 0.4; } /* this language is bass, chords and a torn riff */
    for (const k of Object.keys(hookW)) if (hookW[k] <= 0) delete hookW[k];
    let hook = Object.keys(hookW).length ? rng.weighted(hookW) : 'riff';
    const verseW = Object.fromEntries(MEL.filter((id) => en(id) && id !== hook).map((id) => [id, id === 'bass' ? 1.4 : (P.focus[id] ?? 0.3) * 0.6]));
    if (genre === 'electro') { delete verseW.acid; if (verseW.bass) verseW.bass *= 1.5; }
    let verse = Object.keys(verseW).length ? rng.weighted(verseW) : 'bass';
    const who = gov ? gov.who(this.n + 1, genre) : null; if (who) { const H = CHARACTERS[who].hook.filter(en); if (H.length) hook = H[Math.floor(hash01(`${b.seed}:${this.n + 1}:hook`) * H.length)]; verse = en('bass') && hash01(`${b.seed}:${this.n + 1}:verse`) < (CHARACTERS[who].bassLed ?? (['slapfunk', 'stomp', 'cutup', 'race'].includes(who) ? 0.85 : 0.35)) ? 'bass' : hook; }
    const parts = tpl.parts.map(([part, len], i) => {
      let feel = 'straight', g = genre, type = PART_TYPE[part];
      if (part === 'VERSE' && rng.chance(0.25)) feel = 'half';
      if (part === 'INTRO' && rng.chance(0.25)) feel = 'half';
      if (part === 'PRE' && rng.chance(0.35)) feel = 'stop';
      if (part === 'OUTRO') feel = 'outro';
      if (part === 'BRIDGE') {
        const k = rng.weighted({ half: 1, stop: 0.7, strip: 0.6 });
        if (k === 'half') { feel = 'half'; g = alt; type = 'DEVELOPMENT'; } // genre change + "tempo disteso"
        else if (k === 'stop') { feel = 'stop'; type = 'GROOVE'; }
        else { feel = 'straight'; type = 'BREAKDOWN'; }
      }
      if (gov) { feel = gov.feelFor(genre, part, feel); if (part === 'BRIDGE' && feel === 'straight') type = 'BREAKDOWN'; }
      return { part, len, type, feel, genre: g, i };
    });
    // harmony per part: the verse and the chorus have their own progressions, the bridge goes elsewhere
    const key = this.n === 0 ? b.key : { root: (b.key.root + rng.pick([2, 5, 7, 9, 10, 3])) % 12, mode: rng.weighted(P.modes) }; // the key changes when the song starts
    const progs = { CHORUS: buildProgression(rng, key, P, b.macros.harmony) };
    progs.VERSE = rng.chance(0.4) ? progs.CHORUS : buildProgression(rng, key, P, b.macros.harmony, progs.CHORUS.id);
    progs.BRIDGE = buildProgression(rng, key, P, Math.min(1, b.macros.harmony + 0.3), progs.CHORUS.id);
    const W = gov && gov.writes() ? gov.harmony(this.n + 1, genre, key) : null; if (W) { Object.assign(progs, W.progs); } /* WRITTEN: chords in the language of the genre */
    this.n++; this.lastGenre = genre;
    return { ...(W ? { written: true } : {}), ...(who ? { character: who } : {}), n: this.n, template: tpl.name, genre, alt, bpm, hook, verse, parts, progs, key: W ? W.key : key, motifs: {}, started: false };
  }

  // ---------------------------------------------------------------- the director asks for the next section
  nextSection(rng, start, mk) {
    let s = this.pend || this.song;
    if (!s || this.qi >= s.parts.length) { s = this.newSong(rng); this.qi = 0; if (this.song) this.pend = s; else this.song = s; } // the next song is prepared while this one ends
    const p = s.parts[this.qi++];
    const sec = mk(p.type, start, p.len, `song ${s.n} · ${PART_NAMES[p.part]}${p.feel !== 'straight' ? ` · ${p.feel === 'half' ? 'tempo disteso' : p.feel === 'stop' ? 'tempo interrotto' : 'finale'}` : ''}${p.genre !== s.genre ? ` · genre → ${GENRES[p.genre].label}` : ''}`);
    Object.assign(sec, { part: p.part, feel: p.feel, genre: p.genre, songN: s.n, partIdx: p.i, songEnd: p.i === s.parts.length - 1 });
    if (p.feel === 'stop') sec.stopHits = rng.pick([[0, 3, 6, 10], [0, 6, 12], [0, 10], [0, 3, 8, 11]]);
    return sec;
  }
  // a HUMAN asks for a kind of section: in SONG form it becomes a part of the song (the nearest one of that kind
  // comes forward; if the song has none left, one is inserted), so the song bends to the request instead of breaking
  force(type, rng) {
    const WANT = { DROP: 'CHORUS', BURST: 'CHORUS', RELEASE: 'CHORUS', BREAKDOWN: 'BRIDGE', VALLEY: 'BRIDGE', DEVELOPMENT: 'BRIDGE', BUILD: 'PRE', TENSION: 'PRE', GROOVE: 'VERSE', INTRO: 'VERSE' };
    const want = WANT[type] || 'CHORUS';
    let s = this.pend || this.song;
    if (!s || this.qi >= s.parts.length) { s = this.newSong(rng); this.qi = 0; if (this.song) this.pend = s; else this.song = s; }
    let idx = s.parts.findIndex((p, i) => i >= this.qi && p.part === want);
    if (idx < 0) {
      const outro = s.parts.findIndex((p, i) => i >= this.qi && p.part === 'OUTRO'); idx = outro >= 0 ? outro : s.parts.length;
      const type0 = want === 'BRIDGE' ? (type === 'DEVELOPMENT' ? 'DEVELOPMENT' : 'BREAKDOWN') : PART_TYPE[want];
      s.parts.splice(idx, 0, { part: want, len: want === 'CHORUS' ? 16 : 8, type: type0, feel: 'straight', genre: s.genre, i: idx });
      s.parts.forEach((p, i) => { p.i = i; });
    }
    const skipped = idx - this.qi; this.qi = idx;
    return { part: want, name: PART_NAMES[want], skipped };
  }
  // a part's idea can come from the human: what you play in a verse or a chorus becomes that part's idea and comes back with it
  adopt(sec, agent, motifId) {
    const s = this.of(sec); if (!s || !sec || !['VERSE', 'CHORUS'].includes(sec.part) || !MEL.includes(agent) || !motifId) return false;
    s.motifs[sec.part] = { agent, motifId, human: true }; return true;
  }
  // a queue that is thrown away (replan, human override) gives its parts back
  rewind(queue) {
    const cur = queue.filter((x) => this.song && x.songN === this.song.n && x.partIdx !== undefined);
    if (cur.length) { this.qi = Math.min(...cur.map((x) => x.partIdx)); if (this.pend) { this.n = this.song.n; this.lastGenre = this.song.genre; this.pend = null; } return; }
    const nx = queue.filter((x) => this.pend && x.songN === this.pend.n && x.partIdx !== undefined); if (nx.length) this.qi = Math.min(...nx.map((x) => x.partIdx));
  }

  // ---------------------------------------------------------------- section setup (called by the brain)
  // 1) before the agents: harmony, tempo, genre (drum styles), fresh material for a new song
  setup(sec, prev, rng) {
    const b = this.brain; let s = this.of(sec); if (!s) return;
    if (s === this.pend) { this.song = s; this.pend = null; } // the prepared song begins
    const A = b.agents; const can = (id) => b.canModify(id) && A[id].enabled;
    if (!s.started) {
      s.started = true; b.targetBpm = s.bpm; if (s.character) b.bpm = s.bpm; /* the tempo of a song starts with the song: it does not slide through it */ b.homeProg = s.progs.CHORUS; if (s.n > 1 || s.written) b.key = s.key;
      // the song is an act: its own energy arc and its own themes
      const songLen = s.parts.reduce((t, p) => t + p.len, 0);
      if (b.intel) { b.intel.acts = (b.intel.acts || 0) + 1; b.intel.act = { n: b.intel.acts, start: b.bar, len: songLen, shape: 'arch', theme: { riff: null, bass: null, prog: s.progs.CHORUS.id } }; }
      if (s.n > 1) { // a new song: new material for every melodic voice (the previous song's ideas stay in memory)
        if (b.riffHold) b.riffHold = null;
        for (const id of MEL) if (A[id]) A[id].styleMotifs = {};
        for (const id of MEL) if (can(id)) { const ctx = b.contextForBar(); const p = A[id].generate(rng, ctx, id === 'bass' ? rng.pick(GENRES[s.genre].bass) : A[id].style); if (!p) continue; A[id].planHoldUntil = 0; const m = b.memory.addMotif({ kind: A[id].motifKind(), agent: id, pattern: p, bar: b.bar }); A[id].setPattern(p, m.id, b, `song ${s.n} begins`); }
      }
      b.say('song', `SONG ${s.n} · ${s.character ? CHARACTERS[s.character].label : GENRES[s.genre].label} · ${s.bpm} BPM · ${s.template} (${s.parts.map((p) => PART_NAMES[p.part]).join(' → ')}) · hook ${A[s.hook].name} · verse ${A[s.verse].name}`);
    }
    b.prog = s.progs[sec.part] || s.progs.CHORUS; sec.prog = b.prog.id;
    b.composer.contrastFrom = null; // the song decides what comes back (the hook, the verse), not the club-form contrast/return logic
    // genre → drum styles (only when the genre changes, or at the song start)
    const G = GENRES[sec.genre] || GENRES.house; const ctx = b.contextForBar();
    for (const [id, st] of [['kick', G.kick], ['snare', G.snare], ['hat', G.hat]]) if (can(id) && A[id].style !== st) { A[id].planHoldUntil = 0; A[id].ensurePattern(rng, ctx, b, st); A[id].style = st; }
    if (sec.genre !== s.genre && sec.part === 'BRIDGE') b.say('song', `BRIDGE changes genre: ${GENRES[s.genre].label} → ${G.label}${sec.feel === 'half' ? ', half-time' : ''}`);
    // the part's lead: the verse voice in the verses, the hook voice in the choruses
    if (sec.part === 'VERSE' && A[s.verse] && A[s.verse].enabled) sec.fgHint = s.verse;
    if (sec.part === 'CHORUS' && A[s.hook] && A[s.hook].enabled) sec.fgHint = s.hook;
    if (sec.part === 'INTRO' && s.parts[1] && s.parts[1].part === 'CHORUS' && A[s.hook].enabled) sec.fgHint = s.hook;
  }
  // 2) after the composer: remember the ideas of this part
  afterPlan(sec) {
    const b = this.brain; const s = this.of(sec); if (!s) return;
    const A = b.agents; if (b.canModify('bass') && (sec.feel === 'half' || sec.part === 'OUTRO')) A.bass.env = 'long'; // tempo disteso: long bass notes
    // a part that comes back brings its idea back (the hook IS the chorus)
    const mem = s.motifs[sec.part];
    if (mem && ['VERSE', 'CHORUS'].includes(sec.part)) {
      const m = b.memory.getMotif(mem.motifId); const a = A[mem.agent]; const can = (id) => b.canModify(id) && A[id].enabled;
      if (m && a && can(mem.agent) && a.motifId !== mem.motifId) { if (mem.agent === 'riff' && b.riffHold) b.riffHold = null; a.planHoldUntil = 0; a.keepUntil = 0; a.setPattern(m.pattern, m.id, b, `the ${PART_NAMES[sec.part]} comes back`); }
      if (m && a && can(mem.agent)) a.planHoldUntil = sec.start + sec.len; // nothing replaces the hook during its part
      if (m) b.say('song', `${PART_NAMES[sec.part]} again: ${A[mem.agent].name} brings back ${mem.motifId}`);
    }
    if (!['VERSE', 'CHORUS'].includes(sec.part) || s.motifs[sec.part]) return;
    const lead = (b.composer.plan && b.composer.plan.protagonist) || sec.fgHint; const a = b.agents[lead];
    if (a && a.motifId && MEL.includes(lead)) { s.motifs[sec.part] = { agent: lead, motifId: a.motifId }; b.say('song', `${PART_NAMES[sec.part]} idea: ${a.name} ${a.motifId}${sec.part === 'CHORUS' ? ' — this is the hook, it will come back' : ''}`); }
  }

  // ---------------------------------------------------------------- every bar: the FEEL acts on the final notes
  feel(byAgent, ctx) {
    const b = this.brain; const sec = b.director.section; if (!sec || !sec.feel || sec.feel === 'straight' || b.mode === 'manual') return;
    const held = (id) => b.composer.humanHeld(id); const bis = ctx.barInSection; const last = bis === sec.len - 1;
    const keep = (id, f) => { if (byAgent[id] && !held(id)) byAgent[id] = byAgent[id].filter(f); };
    if (sec.feel === 'half') { // TEMPO DISTESO
      keep('kick', (n) => n.s < 1 || (n.s >= 10 && n.s < 11));
      if (byAgent.snare && byAgent.snare.length && !held('snare')) { const t = byAgent.snare.find((n) => n.n === 38 || n.n === 39) || byAgent.snare[0]; byAgent.snare = [{ ...t, s: 8, v: Math.max(t.v, 0.85) }]; }
      if (byAgent.hat && !held('hat')) byAgent.hat = byAgent.hat.filter((n) => n.s % 2 === 0 && (n.n !== 46 || n.s === 14)).map((n) => ({ ...n, v: n.v * (n.s % 4 === 0 ? 0.9 : 0.6) }));
      if (byAgent.bass && byAgent.bass.length && !held('bass')) { const bs = byAgent.bass.slice().sort((x, y) => x.s - y.s); const a1 = bs.find((n) => n.s < 8), a2 = bs.find((n) => n.s >= 8); byAgent.bass = [a1, a2].filter(Boolean).map((n, i, arr) => ({ ...n, x: n.x === 2 ? 2 : undefined, sl: false, l: Math.max(1, (arr[i + 1] ? arr[i + 1].s : 16) - n.s - 0.1) })); }
      for (const id of ['stab', 'lead']) if (byAgent[id] && !held(id)) byAgent[id] = byAgent[id].map((n, i, arr) => ({ ...n, l: Math.max(n.l || 1, Math.min((n.l || 1) * 2, (arr.find((m) => m.s > n.s) || { s: 16 }).s - n.s)) }));
    } else if (sec.feel === 'stop') { // TEMPO INTERROTTO: the band hits together and rests; on the odd bars the lead answers alone
      const H = new Set(sec.stopHits || [0, 6, 12]); const answer = bis % 2 === 1 && !last;
      const band = ['kick', 'snare', 'bass', 'stab', 'hat'];
      if (answer) { for (const id of band) if (id !== 'hat') keep(id, () => false); keep('hat', (n) => n.s % 4 === 0 && n.n === 42); }
      else {
        for (const id of band) keep(id, (n) => H.has(Math.floor(n.s)) || (id === 'bass' && H.has(Math.floor(n.s - 0.12))));
        if (byAgent.kick && !held('kick') && b.agents.kick.level > 0) for (const s of H) if (!byAgent.kick.some((n) => Math.floor(n.s) === s)) byAgent.kick.push({ s, n: 36, v: 0.95, l: 1 });
        for (const id of ['riff', 'acid', 'lead']) keep(id, (n) => H.has(Math.floor(n.s)) || n.s >= 13);
      }
      if (last && byAgent.snare && !held('snare') && b.agents.snare.level > 0) for (let s = 12; s < 16; s++) byAgent.snare.push({ s, n: 38, v: 0.55 + (s - 12) * 0.12, l: 1 }); // fill back into the groove
    } else if (sec.feel === 'outro') { // the song thins out and ends
      const left = sec.len - bis;
      if (left <= 4) for (const id of ['snare', 'hat', 'acid', 'stab', 'lead']) keep(id, () => false);
      if (left <= 2) keep('riff', () => false);
      if (last) for (const id of Object.keys(byAgent)) if (id !== 'atmos' && id !== 'fx') keep(id, (n) => n.s < 1); // one last downbeat, then the song is over
    }
  }

  state() { const s = this.song; const sec = this.brain.director.section; if (!s) return null; return { n: s.n, genre: GENRES[s.genre].label, bpm: s.bpm, template: s.template, hook: s.hook, verse: s.verse, part: sec && sec.part ? PART_NAMES[sec.part] : null, feel: sec && sec.feel, partGenre: sec && sec.genre ? GENRES[sec.genre].label : null, parts: s.parts.map((p) => PART_NAMES[p.part]), at: sec && sec.partIdx !== undefined ? sec.partIdx : -1 }; }
  serialize() { return { song: this.song, pend: this.pend, n: this.n, qi: this.qi, lastGenre: this.lastGenre }; }
  restore(o) { if (o) Object.assign(this, JSON.parse(JSON.stringify(o))); }
}
