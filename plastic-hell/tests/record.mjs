// Live streaming-recording test: record N seconds of the real performance, check memory and the WAV file.
// usage: node plastic-hell/tests/record.mjs <seconds> <outfile.wav> [personality]
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
const seconds = Number(process.argv[2] || 60); const out = process.argv[3] || '/tmp/rec-test.wav';
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5189', '--strictPort'], { cwd: new URL('../../', import.meta.url).pathname, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ acceptDownloads: true }); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
const heap = async () => (await cdp.send('Performance.getMetrics')).metrics.find((x) => x.name === 'JSHeapUsedSize').value / 1e6;
await page.goto('http://localhost:5189/plastic-hell/'); await page.getByText('POWER ON').click(); await page.waitForTimeout(3000);
await page.evaluate(() => window.__plasticHell.startRecording()); await page.waitForTimeout(500);
const mode = await page.evaluate(() => window.__plasticHell.s.recMode); const h0 = await heap(); const t0 = Date.now();
let maxHeap = h0; while (Date.now() - t0 < seconds * 1000) { await page.waitForTimeout(Math.min(10000, seconds * 1000)); maxHeap = Math.max(maxHeap, await heap()); }
const dl = page.waitForEvent('download', { timeout: 120000 }); await page.evaluate(() => window.__plasticHell.stopRecording());
const d = await dl; await d.saveAs(out);
const rec = await page.evaluate(() => window.__plasticHell.s.lastRecording); const met = await page.evaluate(() => window.__plasticHell.s.meter);
const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=sample_rate,channels,codec_name:format=duration,size', '-of', 'json', out]).toString();
const p = JSON.parse(probe);
console.log(JSON.stringify({ requestedSeconds: seconds, recorderMode: mode, recordedSeconds: +rec.seconds.toFixed(2), file: out, sizeMB: +(fs.statSync(out).size / 1e6).toFixed(2), ffprobe: { codec: p.streams[0].codec_name, sr: p.streams[0].sample_rate, ch: p.streams[0].channels, duration: +p.format.duration }, heapStartMB: +h0.toFixed(1), heapMaxMB: +maxHeap.toFixed(1), lateEvents: met.late, played: met.played, recorderWarnings: rec.errors, pageErrors: errors }, null, 1));
await browser.close(); process.exit(0);
