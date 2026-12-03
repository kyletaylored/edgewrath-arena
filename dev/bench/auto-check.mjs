// Local harness only. Throttles the CPU 12x and checks that Auto quality steps down. Run with npm run dev going: node dev/bench/auto-check.mjs
import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = process.argv[2] ?? 'http://localhost:5199/';
const PORT = 9333;
const profile = mkdtempSync(join(process.env.SCRATCH ?? tmpdir(), 'chrome-'));

const chrome = spawn(CHROME, [
  '--headless=new', '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=1280,720', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist',
  '--no-first-run', '--no-default-browser-check', 'about:blank',
], {stdio: 'ignore'});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50 && !targets; i++) {
  await sleep(200);
  try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch {}
}
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, {once: true}));

let id = 0;
const pending = new Map();
const consoleLines = [];
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  if (msg.method === 'Runtime.consoleAPICalled') {
    const text = msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
    if (/quality|error/i.test(text) || msg.params.type === 'error') consoleLines.push(`[${msg.params.type}] ${text}`);
  }
  if (msg.method === 'Runtime.exceptionThrown') consoleLines.push(`[exception] ${msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text}`);
});
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({id: n, method, params})); });
const evaluate = async (expression) => {
  const res = await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
  return res.result?.result?.value ?? res.result?.exceptionDetails?.exception?.description;
};

await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', {url: URL});
await sleep(4000);

const helpers = `const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent));`;
const gpu = await evaluate(`(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; })()`);
await evaluate(`${helpers} btn(/START/i)?.click(); true`);
await sleep(1500);
// Use a real mouse click: the game menu ignores synthetic .click() in some states.
const realClick = async (pattern) => {
  const rect = await evaluate(`(() => { ${helpers} const r = btn(${pattern})?.getBoundingClientRect(); return r ? {x: r.x + r.width / 2, y: r.y + r.height / 2} : null; })()`);
  if (!rect) return false;
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', {type, x: rect.x, y: rect.y, button: 'left', clickCount: 1});
  }
  return true;
};
console.error('menu clicked:', await realClick('/Menu/'));
await sleep(800);

await realClick("/Resume/"); await sleep(500); await send("Emulation.setCPUThrottlingRate", {rate: 12}); const samples = []; for (let s = 0; s < 8; s++) { await sleep(2500); samples.push(await evaluate(`({fps: Math.round(window.__perf?.fps ?? 0), draws: window.__perf?.draws, saved: localStorage.getItem("edgewrath_quality_v1")})`)); } console.log(JSON.stringify({samples, console: consoleLines}, null, 2)); ws.close(); chrome.kill(); process.exit(0);
const rows = [];
for (let i = 0; i < 4; i++) {
  await sleep(1500);
  rows.push(await evaluate(`(() => { ${helpers} const c = document.querySelector('canvas'); return {label: btn(/Graphics:/)?.textContent.trim(), draws: window.__perf?.draws, tris: window.__perf?.tris, canvasPx: c ? c.width + 'x' + c.height : null, fps: Math.round(window.__perf?.fps ?? 0)}; })()`));
  await realClick("/Graphics:/");
}
console.log(JSON.stringify({gpu, rows, console: consoleLines}, null, 2));
ws.close();
chrome.kill();
