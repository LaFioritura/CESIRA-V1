// Offline render test: brain + audio engine together, analysed for continuity & evolution.
// usage: node plastic-hell/tests/render-offline.mjs [seconds] [seed] [personality] [outdir]
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
import fs from 'fs';
const seconds = Number(process.argv[2] || 60), seed = Number(process.argv[3] || 7), pers = process.argv[4] || 'destroyer', outDir = process.argv[5] || '/tmp', form = process.argv[6] || 'flow', mixMode = process.argv[7] || null, colour = process.argv[8] && process.argv[8] !== '-' ? process.argv[8] : null, lead = process.argv[9] || null, solo = process.argv[10] || null; const tag = (mixMode ? `-${mixMode}` : '') + (colour ? `-${colour}` : '') + (lead ? `-lead-${lead}` : '') + (solo ? `-solo-${solo}` : '');
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5199', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
process.on('uncaughtException', (e) => { console.error(e); process.exit(1); });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ acceptDownloads: true });
page.on('console', (m) => { if (m.type() === 'error') console.error('PAGE', m.text()); });
page.on('pageerror', (e) => console.error('PAGEERR', e.message));
await page.goto('http://localhost:5199/plastic-hell/tests/offline.html');
await page.waitForFunction(() => window.renderOffline);
const dl = page.waitForEvent('download', { timeout: 0 }).catch(() => null);
const res = await page.evaluate((o) => window.renderOffline(o), { seconds, seed, mix: { [pers]: 1 }, download: true, form, mixMode, solo, acts: [...(colour ? [{ type: 'colour', value: colour }] : []), ...(lead ? [{ type: 'leadStyle', value: lead }] : [])] });
const d = await dl; if (d) await d.saveAs(`${outDir}/plastic-hell-${pers}-${seed}${form === 'song' ? '-song' : ''}${tag}.wav`);
fs.writeFileSync(`${outDir}/render-${pers}-${seed}.json`, JSON.stringify(res, null, 1));
const s = res.secs; const silent = s.filter((x) => x.rms < -45).length;
console.log(`rendered ${seconds}s: brain ${res.tBrain.toFixed(0)}ms, audio ${(res.tAudio / 1000).toFixed(1)}s (${(seconds / (res.tAudio / 1000)).toFixed(2)}x realtime)`);
console.log(`events ${res.events}, motifs ${res.motifs}, maxPeak ${res.maxPeak.toFixed(3)}, clipSeconds ${res.clip}, silentSeconds ${silent}`);
const rms = s.map((x) => x.rms); console.log('rms dB min/avg/max', Math.min(...rms).toFixed(1), (rms.reduce((a, b) => a + b, 0) / rms.length).toFixed(1), Math.max(...rms).toFixed(1));
console.log('sections:', res.plans.filter((p) => p.bis === 0).map((p) => `${p.t}s ${p.section}`).join(' | '));
await browser.close(); server.kill(); process.exit(0);
