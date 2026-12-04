// Loads a page, prints console errors and exceptions, and optionally saves a screenshot.
// Usage: node dev/bench/screenshot.mjs <outDir> <url> [screenshot.png]   (env: CDP_PORT)
import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {join} from 'node:path';
const [OUT, URL, SHOT] = process.argv.slice(2);
// DevTools port; set CDP_PORT when several test runs share the machine.
const PORT = Number(process.env.CDP_PORT ?? 9338);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(OUT, 'p-'))}`, '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', 'about:blank'], {stdio: 'ignore'});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 50 && !t; i++) { await sleep(200); try { t = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch {} }
const ws = new WebSocket(t.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, {once: true}));
let id = 0; const out = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') out.push('EXC ' + (m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 400)); if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warn'].includes(m.params.type)) out.push(m.params.type + ' ' + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 400)); });
const pend = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({id: n, method, params})); });
send('Runtime.enable'); send('Page.enable'); send('Emulation.setDeviceMetricsOverride', {width: 1000, height: 900, deviceScaleFactor: 1, mobile: false}); send('Page.navigate', {url: URL});
await sleep(8000);
if (SHOT) { const r = await send('Page.captureScreenshot', {format: 'png'}); (await import('node:fs')).writeFileSync(SHOT, Buffer.from(r.result.data, 'base64')); }
console.log(out.join('\n') || 'no errors');
ws.close(); chrome.kill();
