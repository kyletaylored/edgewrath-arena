// Frame sequence from the model viewer at exact animation times, plus a contact sheet (needs ffmpeg).
// Usage: node dev/bench/frames.mjs <outDir> <models.html URL with manual=1> <name> <t1,t2,...> [cols]   (env: CDP_PORT)
// Example: node dev/bench/frames.mjs /tmp/f "http://localhost:5199/models.html?hero=barbarian&cam=side&attack=right&manual=1" chop 0.9,0.95,1,1.05,1.1,1.2
import {execFileSync, spawn} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [OUT, URL, NAME, TIMES, COLS] = process.argv.slice(2);
const times = TIMES.split(',').map(Number);
// DevTools port; set CDP_PORT when several test runs share the machine.
const PORT = Number(process.env.CDP_PORT ?? 9339);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(OUT, 'p-'))}`, '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', 'about:blank'], {stdio: 'ignore'});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 50 && !t; i++) { await sleep(200); try { t = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch {} }
const ws = new WebSocket(t.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, {once: true}));
let id = 0; const pend = new Map(); const errs = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description?.slice(0, 300)); });
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({id: n, method, params})); });
await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {width: 480, height: 520, deviceScaleFactor: 1, mobile: false});
await send('Page.navigate', {url: URL}); await sleep(5000);
const files = [];
for (const [i, time] of times.entries()) {
  // Label each frame with its time in the page, so the sheet needs no ffmpeg text support.
  await send('Runtime.evaluate', {expression: `(() => { window.__advanceTo(${time}); let l = document.getElementById('frame-label'); if (!l) { l = document.createElement('div'); l.id = 'frame-label'; l.style.cssText = 'position:fixed;top:6px;left:8px;font:16px monospace;color:#111'; document.body.appendChild(l); } l.textContent = 't=${time.toFixed(2)}s'; })()`, returnByValue: true});
  await sleep(150);
  const r = await send('Page.captureScreenshot', {format: 'png'});
  const f = join(OUT, `${NAME}-${String(i).padStart(2, '0')}.png`);
  writeFileSync(f, Buffer.from(r.result.data, 'base64'));
  files.push(f);
}
const cols = Number(COLS ?? Math.min(times.length, 6));
const rows = Math.ceil(files.length / cols);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...files.flatMap((f) => ['-i', f]), '-filter_complex', `${times.map((_, i) => `[${i}:v]`).join('')}xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % cols) * 480}_${Math.floor(i / cols) * 520}`).join('|')}:fill=white`, '-frames:v', '1', join(OUT, `${NAME}-sheet.png`)]);
console.log(JSON.stringify({sheet: join(OUT, `${NAME}-sheet.png`), rows, errs}));
ws.close(); chrome.kill();
