// Touch-lock check for the one-hand controls: plays a round on a phone-sized touch screen and tries every way a drag can end badly
// (cancel, second finger, rotation, the upgrade cards opening mid-drag, losing focus), then checks a fresh drag still moves the hero.
// Usage: node dev/bench/touch-lock.mjs <outDir> <url>   (env: CLASS, CDP_PORT, CARD_WAIT=seconds to wait for the first level-up)
// Needs `(window as any).__touchDbg = {pointerId, touch}; // DBG` in OneHandTouchControls while testing.
import {spawn} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [OUT, URL] = process.argv.slice(2);
const PORT = Number(process.env.CDP_PORT ?? 9531);
// Refuse a port another run's Chrome still holds, so this never drives someone else's page.
try { await fetch(`http://127.0.0.1:${PORT}/json/version`); console.error(`CDP port ${PORT} is already in use; set CDP_PORT`); process.exit(1); } catch {}
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(OUT, 'p-'))}`, '--window-size=1280,900', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', 'about:blank'], {stdio: 'ignore'});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 50 && !t; i++) { await sleep(200); try { t = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch {} }
const ws = new WebSocket(t.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, {once: true}));
let id = 0; const pend = new Map(); const errs = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description?.slice(0, 300)); });
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({id: n, method, params})); });
const ev = async (expression) => (await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true})).result?.result?.value;
const shot = async (name) => { const r = await send('Page.captureScreenshot', {format: 'jpeg', quality: 80}); writeFileSync(join(OUT, name), Buffer.from(r.result.data, 'base64')); };
const W = 390, H = 844;
const phone = (w, h) => send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 2, mobile: true});
// touch(type, [[x, y, id], ...]) sends one CDP touch event with the fingers still on the screen.
const touch = (type, pts) => send('Input.dispatchTouchEvent', {type, touchPoints: pts.map(([x, y, i]) => ({x, y, id: i, radiusX: 4, radiusY: 4, force: 1}))});
const state = () => ev(`(() => { const d = window.__touchDbg; const c = d?.touch.current; const txt = document.body.innerText; return {ptr: d?.pointerId.current ?? null, active: c?.stickActive, x: c && +c.stickX.toFixed(2), y: c && +c.stickY.toFixed(2), card: /Choose an upgrade/i.test(txt), layer: !!document.querySelector('[data-testid=mobile-joystick]')}; })()`);
const tap = async (x, y, i = 90) => { await touch('touchStart', [[x, y, i]]); await sleep(60); await touch('touchEnd', []); await sleep(120); };

// A fresh drag from the middle of the screen: does it take control and move the stick?
const results = [];
const probe = async (name) => {
  const cx = W / 2, cy = H * 0.6;
  await touch('touchStart', [[cx, cy, 50]]); await sleep(50);
  for (let k = 1; k <= 6; k++) { await touch('touchMove', [[cx + k * 12, cy, 50]]); await sleep(30); }
  const during = await state();
  await touch('touchEnd', []); await sleep(80);
  const after = await state();
  const ok = during.active === true && during.x > 0.5 && after.active === false;
  results.push({name, ok, during, after});
  console.error(name, ok ? 'OK' : 'LOCKED', JSON.stringify({during, after}));
  return ok;
};

await send('Page.enable'); await send('Runtime.enable');
await phone(W, H);
await send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5});
await send('Emulation.setEmitTouchEventsForMouse', {enabled: true, configuration: 'mobile'});
await send('Page.navigate', {url: URL}); await sleep(6000);
const btnAt = (re) => ev(`(() => { const b = [...document.querySelectorAll('button')].find((b) => ${re}.test(b.textContent)); const r = b?.getBoundingClientRect(); return r ? {x: r.x + r.width/2, y: r.y + r.height/2} : null; })()`);
if (process.env.CLASS) { const p = await btnAt(new RegExp(process.env.CLASS, 'i').toString()); if (p) await tap(p.x, p.y); await sleep(600); }
// Press START (again, if the menu wasn't ready to take it) and wait out the round intro until the touch layer is up.
let waited = 0;
for (; waited < 120 && !(await state()).layer; waited++) {
  if (waited % 6 === 0) { const p = await btnAt('/START/i'); if (p) await tap(p.x, p.y); }
  await sleep(500);
}
console.error('touch layer up after', waited / 2, 's');
await sleep(2500);
await probe('baseline');

// 1. The browser cancels the touch (system gesture, notification shade).
await touch('touchStart', [[150, 500, 1]]); await touch('touchMove', [[190, 500, 1]]); await sleep(60);
await touch('touchCancel', []); await sleep(100);
await probe('after touchcancel');

// 2. A second finger lands while the first drags; the first lifts, then the second.
await touch('touchStart', [[150, 500, 2]]); await touch('touchMove', [[190, 500, 2]]); await sleep(50);
await touch('touchStart', [[190, 500, 2], [300, 300, 3]]); await sleep(50);
await touch('touchMove', [[190, 500, 2], [320, 300, 3]]); await sleep(50);
await touch('touchEnd', [[320, 300, 3]]); await sleep(50);
await touch('touchEnd', []); await sleep(100);
await probe('after second finger');

// 3. A touch that starts on the pause orb's row (top HUD) and slides into the arena.
await touch('touchStart', [[W / 2, 30, 4]]); for (let k = 1; k <= 8; k++) { await touch('touchMove', [[W / 2, 30 + k * 40, 4]]); await sleep(20); }
await touch('touchEnd', []); await sleep(150);
// The orb may have opened the menu; close it again by pressing Escape-equivalent resume.
if (await ev(`/Resume/i.test(document.body.innerText)`)) { const p = await btnAt('/Resume/i'); if (p) await tap(p.x, p.y); await sleep(500); }
await probe('after touch from the HUD');

// 4. The phone rotates mid-drag (viewport resize), then the finger lifts.
await touch('touchStart', [[150, 500, 5]]); await touch('touchMove', [[190, 520, 5]]); await sleep(50);
await phone(H, W); await sleep(400);
await touch('touchMove', [[200, 300, 5]]); await touch('touchEnd', []); await sleep(200);
await phone(W, H); await sleep(500);
await probe('after rotation mid-drag');

// 5. The page loses focus mid-drag and the finger's end never arrives (app switcher, notification).
await touch('touchStart', [[150, 500, 6]]); await touch('touchMove', [[190, 500, 6]]); await sleep(50);
await ev(`window.dispatchEvent(new Event('blur')), true`); await sleep(100);
await send('Emulation.setTouchEmulationEnabled', {enabled: false}); await send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5}); await sleep(200);
await probe('after blur mid-drag');

// 6. The upgrade cards open while the finger is still dragging (the common case: a level-up mid-run).
const wait = Number(process.env.CARD_WAIT ?? 90);
let gotCard = false;
await touch('touchStart', [[W / 2, H * 0.6, 7]]);
for (let s = 0; s < wait * 10 && !gotCard; s++) {
  const a = s * 0.12;
  await touch('touchMove', [[W / 2 + Math.cos(a) * 60, H * 0.6 + Math.sin(a) * 60, 7]]);
  await sleep(100);
  if (s % 5 === 0) gotCard = (await state()).card;
}
console.error('card opened mid-drag:', gotCard, JSON.stringify(await state()));
await shot('tl-card.jpg');
await touch('touchEnd', []); await sleep(300);
if (gotCard) {
  const p = await ev(`(() => { const b = [...document.querySelectorAll('button')].find(b => /Common|Rare|Epic/i.test(b.textContent)); const r = b?.getBoundingClientRect(); return r ? {x: r.x + r.width/2, y: r.y + r.height/2} : null; })()`);
  if (p) await tap(p.x, p.y);
  await sleep(800);
}
console.error('after card:', JSON.stringify(await state()));
await probe('after upgrade cards mid-drag');
await sleep(1500);
await probe('again, 1.5 s later');
// The double-tap special still counts.
// The game reads and clears taps.special every frame, so count the writes instead.
await ev(`(() => { const t = window.__touchDbg.touch.current.taps; let v = t.special ?? 0; window.__specialTaps = 0; Object.defineProperty(t, 'special', {configurable: true, get: () => v, set: (n) => { if (n > v) window.__specialTaps++; v = n; }}); return true; })()`);
await tap(W / 2, H * 0.6, 60); await sleep(80); await tap(W / 2 + 4, H * 0.6, 61); await sleep(150);
const specialTaps = await ev(`window.__specialTaps`);
results.push({name: 'double-tap special', ok: specialTaps === 1}); console.error('double-tap specials:', specialTaps);
await shot('tl-end.jpg');

console.log(JSON.stringify({results: results.map(({name, ok}) => ({name, ok})), errs: [...new Set(errs)]}, null, 1));
ws.close(); chrome.kill();
