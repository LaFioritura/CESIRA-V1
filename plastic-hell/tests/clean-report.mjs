// CLEAN REPORT — is CLEAN really clean, and is there noise left when every noise option is off?
// usage: node plastic-hell/tests/clean-report.mjs [label] [seconds] [seed]
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'child_process';
import fs from 'fs';
const root = new URL('../../', import.meta.url).pathname;
const label = process.argv[2] || 'current', seconds = Number(process.argv[3] || 180), seed = Number(process.argv[4] || 23);
const server = spawn('node', ['node_modules/vite/bin/vite.js', '--config', 'plastic-hell/tests/vite.test.config.js', '--port', '5196', '--strictPort'], { cwd: root, stdio: 'pipe' });
process.on('exit', () => { try { server.kill(); } catch {} });
await new Promise((res) => { server.stdout.on('data', (d) => { if (String(d).includes('Local')) res(); }); setTimeout(res, 8000); });
const browser = await chromium.launch(); const page = await browser.newPage();
page.on('pageerror', (e) => console.error('PAGEERR', e.message));
await page.goto('http://localhost:5196/plastic-hell/tests/offline.html'); await page.waitForFunction(() => window.cleanReport);
const SETUPS = {
  'pushed (default)': { mixMode: null, acts: [] },
  'clean + clean kit': { mixMode: 'clean', acts: [{ type: 'drumNoise', value: false }] },
  'clean + kit + noise muted': { mixMode: 'clean', acts: [{ type: 'drumNoise', value: false }, { type: 'mix', agent: 'noise', prop: 'mute', value: true }, { type: 'sound', key: 'noise', value: 0 }] },
  'colour DRY locked': { mixMode: 'clean', acts: [{ type: 'drumNoise', value: false }, { type: 'colour', value: 'dry' }] },
};
const res = {};
for (const [name, o] of Object.entries(SETUPS)) { res[name] = await page.evaluate((x) => window.cleanReport(x), { seconds, seed, ...o }); const r = res[name];
  console.log(name.padEnd(28), 'master', JSON.stringify(r.master), '| noise', r.noise.activeWin, 'win | fx flat', r.fx.flatness, 'fx win', r.fx.activeWin, '| colours', (r.colours || []).join(' ')); }
fs.mkdirSync(root + 'plastic-hell/reports', { recursive: true }); fs.writeFileSync(root + `plastic-hell/reports/clean-${label}.json`, JSON.stringify(res, null, 1));
await browser.close(); server.kill(); process.exit(0);
