// Offline install check: builds nothing — run `npm run build` first. Serves dist, opens the app once
// (the service worker stores every file), then shuts the server down and checks that the app still
// opens, the brain composes and the engine plays, also with a ?seed link.
import { spawn, execSync } from 'child_process';
import { chromium } from 'playwright';
const kill = () => { try { execSync("pkill -f 'vite.js preview --port 5199'"); } catch {} };
kill();
const srv = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--port', '5199', '--strictPort'], { stdio: 'pipe' });
await new Promise((r) => { srv.stdout.on('data', (d) => String(d).includes('5199') && r()); setTimeout(r, 6000); });
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); const page = await (await b.newContext()).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
await page.goto('http://localhost:5199/plastic-hell/');
const man = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
ok(man.display === 'standalone' && man.icons.length >= 2, `installable: manifest "${man.name}", ${man.icons.length} icons`);
await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(1500);
const n = await page.evaluate(async () => { const k = await caches.keys(); return k.length ? (await (await caches.open(k[0])).keys()).length : 0; });
ok(n > 10, `every file stored on the device (${n})`);
srv.kill('SIGKILL'); kill(); await new Promise((r) => setTimeout(r, 1500));
const down = await fetch('http://localhost:5199/plastic-hell/').then(() => false, () => true); ok(down, 'server is down (no network)');
await page.reload(); await page.getByText('POWER ON').click({ timeout: 10000 }); await page.waitForTimeout(6000);
const m = await page.evaluate(() => window.__plasticHell.s.meter);
ok(m.rms > 0.005 && m.played > 0, `OFFLINE: brain composes and engine plays (rms ${m.rms.toFixed(4)}, notes ${m.played}, late ${m.late})`);
await page.goto('http://localhost:5199/plastic-hell/?seed=777'); await page.getByText('POWER ON').click({ timeout: 10000 }); await page.waitForTimeout(4000);
const r2 = await page.evaluate(() => window.__plasticHell.s.meter.rms); ok(r2 > 0.005, `OFFLINE: a ?seed link plays (rms ${r2.toFixed(4)})`);
ok(errs.length === 0, `no page errors ${errs.join(' | ')}`);
await b.close(); console.log(fails ? `${fails} OFFLINE TEST(S) FAILED` : 'ALL OFFLINE TESTS PASSED'); process.exit(fails ? 1 : 0);
