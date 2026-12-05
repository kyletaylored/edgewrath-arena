// Headless playtest: starts a round, optionally kites in a circle, picks upgrade cards, logs HUD state each second.
// Usage: node dev/bench/playtest.mjs <outDir> <url> <seconds> [move]   (env: CLASS=Barbarian, MOBILE=1, CDP_PORT)
import {spawn} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [OUT, URL, SECS = '40', MOVE = ''] = process.argv.slice(2);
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
await click('/START/i'); await sleep(1000);
const log = []; let cards = 0;
for (let s = 0; s < Number(SECS); s++) {
  // Circle-strafe a little if asked, so the hero kites like a player would.
  if (MOVE) {
    // Kite in a wide circle, the way players run from a horde.
    const dirs = [['w'], ['w', 'd'], ['d'], ['s', 'd'], ['s'], ['s', 'a'], ['a'], ['w', 'a']];
    // SEG=n holds each direction for n seconds, for wide loops around the arena.
    const seg = Number(process.env.SEG ?? 0.5);
    for (let h = 0; h < 2; h++) {
      const ks = dirs[Math.floor((s + h * 0.5) / seg) % 8];
      for (const k of ks) await key(k, 'Key' + k.toUpperCase(), k.toUpperCase().charCodeAt(0), 'keyDown');
      await sleep(500);
      for (const k of ks) await key(k, 'Key' + k.toUpperCase(), k.toUpperCase().charCodeAt(0), 'keyUp');
    }
  } else await sleep(1000);
  const st = await ev(`(() => { const txt = document.body.innerText; const lv = document.querySelector('[data-testid=hud-level]')?.textContent; const surv = txt.match(/Survive (\\d+:\\d+)/)?.[1]; const foes = document.querySelector('[data-testid=hud-foes]')?.textContent; const hp = document.querySelector('[data-hero-hp]')?.dataset.hp; const pts = txt.match(/(\\d+) pts/)?.[1]; const card = /Choose an upgrade/i.test(txt); const over = /(Defeat|Game Over|Victory|Stage Clear|Complete)/i.exec(txt)?.[0]; return {lv, surv, foes, hp, pts, card, over, fps: Math.round(window.__perf?.fps ?? 0), draws: window.__perf?.draws}; })()`);
  // EXTRA=<js expression> is evaluated every second and logged as `extra`.
  if (process.env.EXTRA) st.extra = await ev(process.env.EXTRA);
  log.push({s, ...st});
  if (st.card) {
    cards++;
    if (cards === 1) await shot('pt-card.jpg');
    const names = await ev(`[...document.querySelectorAll('button')].filter(b => /Common|Rare|Epic/i.test(b.textContent)).map(b => b.innerText.replace(/\\n/g,' | '))`);
    log[log.length - 1].offer = names;
    await key('1', 'Digit1', 49, 'keyDown'); await key('1', 'Digit1', 49, 'keyUp');
  }
  if (s === 12) await shot('pt-mid.jpg');
  if (st.over) { await shot('pt-end.jpg'); break; }
}
await shot('pt-last.jpg');
console.log(JSON.stringify({log, cards, errs: [...new Set(errs)]}, null, 0).replace(/},{/g, '},\n{'));
ws.close(); chrome.kill();
