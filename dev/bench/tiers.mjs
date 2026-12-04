// Screenshots and perf numbers per graphics tier, mid-round.
// Usage: node dev/bench/tiers.mjs <outDir> <url> <label> [tiers...]   (env: CDP_PORT)
import {spawn} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [OUT, URL, LABEL, ...T] = process.argv.slice(2);
const tiers = T.length ? T : ['potato', 'balanced', 'high'];
// DevTools port; set CDP_PORT when several test runs share the machine.
const PORT = Number(process.env.CDP_PORT ?? 9335);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(OUT, 'p-'))}`, '--window-size=1280,800', '--force-device-scale-factor=2', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', 'about:blank'], {stdio: 'ignore'});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 50 && !t; i++) { await sleep(200); try { t = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch {} }
const ws = new WebSocket(t.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, {once: true}));
let id = 0; const pend = new Map(); const errs = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description?.slice(0, 200)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200)); });
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({id: n, method, params})); });
const ev = async (expression) => (await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true})).result?.result?.value;
const H = `const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent));`;
const click = async (p) => { const r = await ev(`(() => { ${H} const r = btn(${p})?.getBoundingClientRect(); return r ? {x: r.x + r.width/2, y: r.y + r.height/2} : null; })()`); if (!r) return false; for (const type of ['mouseMoved','mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent', {type, x: r.x, y: r.y, button: 'left', clickCount: 1}); return true; };
await send('Page.enable'); await send('Runtime.enable');
const base = new globalThis.URL(URL).origin;
const results = [];
for (const tier of tiers) {
  await send('Page.navigate', {url: base + '/?perf=1'}); await sleep(800);
  await ev(`localStorage.setItem('edgewrath_quality_v1', '${tier}'); true`);
  await send('Page.navigate', {url: URL}); await sleep(5000);
  await click('/START/i'); await sleep(2600);
  // Hold a direction briefly so the hero is mid-action rather than idle.
  await send('Input.dispatchKeyEvent', {type: 'keyDown', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65});
  await sleep(500);
  await send('Input.dispatchKeyEvent', {type: 'keyUp', key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65});
  await sleep(1500);
  const perf = await ev(`({draws: window.__perf?.draws, fps: Math.round(window.__perf?.fps ?? 0), p95: Math.round(window.__perf?.p95 ?? 0)})`);
  await ev(`(() => { const o = [...document.querySelectorAll('div')].find((d) => /draws/i.test(d.textContent) && d.children.length < 3 && getComputedStyle(d).position === 'fixed'); if (o) o.style.display = 'none'; return true; })()`);
  const r = await send('Page.captureScreenshot', {format: 'jpeg', quality: 88});
  writeFileSync(join(OUT, `${LABEL}-${tier}.jpg`), Buffer.from(r.result.data, 'base64'));
  results.push({tier, ...perf});
}
console.log(JSON.stringify({results, errs: [...new Set(errs)]}, null, 1));
ws.close(); chrome.kill();
