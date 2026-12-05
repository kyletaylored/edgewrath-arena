// Local harness only. Starts a round and screenshots the round intro every STEP ms.
// Usage: node dev/bench/intro-shots.mjs <outDir> <url>   (env: CLASS=Barbarian, MOBILE=1, STEP=400, SHOTS=13, CDP_PORT)
import {spawn} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [OUT, URL] = process.argv.slice(2);
// DevTools port; set CDP_PORT when several test runs share the machine.
const PORT = Number(process.env.CDP_PORT ?? 9337);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(OUT, 'p-'))}`, '--window-size=1280,800', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', 'about:blank'], {stdio: 'ignore'});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 50 && !t; i++) { await sleep(200); try { t = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch {} }
const ws = new WebSocket(t.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, {once: true}));
let id = 0; const pend = new Map(); const errs = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description?.slice(0, 300)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); });
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({id: n, method, params})); });
const ev = async (expression) => (await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true})).result?.result?.value;
const shot = async (name) => { const r = await send('Page.captureScreenshot', {format: 'jpeg', quality: 85}); writeFileSync(join(OUT, name), Buffer.from(r.result.data, 'base64')); };
const H = `const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent));`;
const click = async (p) => { const r = await ev(`(() => { ${H} const r = btn(${p})?.getBoundingClientRect(); return r ? {x: r.x + r.width/2, y: r.y + r.height/2} : null; })()`); if (!r) return false; for (const type of ['mouseMoved','mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent', {type, x: r.x, y: r.y, button: 'left', clickCount: 1}); return true; };
const key = async (k, code, vk, type) => send('Input.dispatchKeyEvent', {type, key: k, code, windowsVirtualKeyCode: vk});
await send('Page.enable'); await send('Runtime.enable');
if (process.env.MOBILE) await send('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 2, mobile: true});
await send('Page.navigate', {url: URL}); await sleep(5000);
if (process.env.CLASS) { console.error('class:', await click(new RegExp(process.env.CLASS, 'i').toString())); await sleep(600); }
await click('/START/i');
const step = Number(process.env.STEP ?? 400);
for (let i = 0; i < Number(process.env.SHOTS ?? 13); i++) {
  await sleep(step);
  await shot(`intro-${String(i).padStart(2, '0')}.jpg`);
}
console.log(JSON.stringify({errs: [...new Set(errs)]}));
ws.close(); chrome.kill();
