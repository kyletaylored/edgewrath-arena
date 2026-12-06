// Screenshots every menu screen: loading, title, How to Play, Standings, HUD, upgrade cards, pause, shop tabs (power-ups, armor, hands, moves), game over, victory.
// Usage: node dev/bench/menus.mjs <outDir> <url> [prefix]   (env: MOBILE=1 for 375px, VIEWPORT=800x360 for other phone sizes, DESK=1920x1080 for other desktop sizes, SHOP_LEVEL=3 for the shop after that stage, CDP_PORT, NO_PREVIEW=1 to skip ui-preview.html)
// Game over, victory and the shop are reached by dispatching App's gameState through the React fiber tree (dev build only).
import {spawn} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [OUT, URL, PREFIX = process.env.MOBILE ? 'm' : 'd'] = process.argv.slice(2);
const PORT = Number(process.env.CDP_PORT ?? 9339);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(OUT, 'p-'))}`, '--window-size=1280,800', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', 'about:blank'], {stdio: 'ignore'});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 50 && !t; i++) { await sleep(200); try { t = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch {} }
const ws = new WebSocket(t.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, {once: true}));
let id = 0; const pend = new Map(); const errs = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description?.slice(0, 300)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); });
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({id: n, method, params})); });
const ev = async (expression) => (await send('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true})).result?.result?.value;
const shot = async (name) => { const r = await send('Page.captureScreenshot', {format: 'png'}); writeFileSync(join(OUT, `${PREFIX}-${name}.png`), Buffer.from(r.result.data, 'base64')); console.error('shot', name); };
const H = `const btn = (re) => [...document.querySelectorAll('button')].reverse().find((b) => re.test(b.textContent) && b.offsetParent);`;
const click = async (p) => { const r = await ev(`(() => { ${H} const b = btn(${p}); if (!b) return null; b.scrollIntoView({block: 'center'}); const r = b.getBoundingClientRect(); return {x: r.x + r.width/2, y: r.y + r.height/2}; })()`); if (!r) { console.error('no button', p); return false; } for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', {type, x: r.x, y: r.y, button: 'left', clickCount: 1}); await sleep(400); return true; };
const key = async (k, code, vk, type) => send('Input.dispatchKeyEvent', {type, key: k, code, windowsVirtualKeyCode: vk});
// Finds App's useState hook whose value has all the given keys and dispatches an updater to it.
const setAppState = (keys, patch) => ev(`(() => {
  const root = document.getElementById('root'); const k = Object.keys(root).find((x) => x.startsWith('__reactContainer'));
  const stack = [root[k]]; let app = null;
  while (stack.length) { const f = stack.pop(); if (f.type && f.type.name === 'App') { app = f; break; } if (f.child) stack.push(f.child); if (f.sibling) stack.push(f.sibling); }
  for (let h = app?.memoizedState; h; h = h.next) { const s = h.memoizedState; if (s && typeof s === 'object' && ${JSON.stringify(keys)}.every((x) => x in s) && h.queue?.dispatch) { h.queue.dispatch((prev) => ({...prev, ...${JSON.stringify(patch)}})); return true; } }
  return false; })()`);

await send('Page.enable'); await send('Runtime.enable');
if (process.env.VIEWPORT) { const [w, h] = process.env.VIEWPORT.split('x').map(Number); await send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 2, mobile: true}); }
else if (process.env.MOBILE) await send('Emulation.setDeviceMetricsOverride', {width: 375, height: 812, deviceScaleFactor: 2, mobile: true});
else { const [w, h] = (process.env.DESK ?? '1280x800').split('x').map(Number); await send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 1, mobile: false}); }
await send('Page.navigate', {url: URL});
const t0 = Date.now();
const hasSplash = `!!document.querySelector('[data-testid=loading-screen]')`;
// Shoot the splash as soon as it mounts (or at 1.5s on builds without one); it removes itself once fonts, physics and the first frame are ready.
while (Date.now() - t0 < 1500 && !(await ev(hasSplash))) await sleep(30);
console.error('splash mounted after', Date.now() - t0, 'ms');
await sleep(120); await shot('00-loading');
while (Date.now() - t0 < 15000 && (await ev(hasSplash))) await sleep(50);
console.error('splash gone after', Date.now() - t0, 'ms');
await sleep(3000);
await shot('01-title');
await click('/How to Play/i'); await shot('02-howto'); await click('/^\\s*Close\\s*$/i');
await click('/Standings/i'); await shot('03-standings'); await click('/^\\s*Close\\s*$/i');
await click('/START/i'); await sleep(2500); await shot('04-hud');
// Kite in a circle until the first upgrade card appears.
const dirs = [['w'], ['w', 'd'], ['d'], ['s', 'd'], ['s'], ['s', 'a'], ['a'], ['w', 'a']];
let card = false;
for (let s = 0; s < 80 && !card; s++) {
  const ks = dirs[s % 8];
  for (const k of ks) await key(k, 'Key' + k.toUpperCase(), k.toUpperCase().charCodeAt(0), 'keyDown');
  await sleep(500);
  for (const k of ks) await key(k, 'Key' + k.toUpperCase(), k.toUpperCase().charCodeAt(0), 'keyUp');
  card = await ev(`/Choose an upgrade/i.test(document.body.innerText)`);
}
if (card) { await sleep(400); await shot('05-cards'); await key('1', 'Digit1', 49, 'keyDown'); await key('1', 'Digit1', 49, 'keyUp'); await sleep(500); }
else console.error('no upgrade card appeared');
await shot('06-hud-later');
await click('/Menu/i'); await shot('07-pause'); await click('/Resume/i');
await setAppState(['classId', 'gold'], {gold: 260, shopLevels: {might: 2, vigor: 5, reach: 1, greed: 3}});
await setAppState(['status', 'level', 'score'], {status: 'LEVEL_COMPLETE', score: 1840, ...(process.env.SHOP_LEVEL ? {level: Number(process.env.SHOP_LEVEL)} : {})});
await sleep(800); await click('/Dismiss Leaderboard/i'); await shot('08-shop-stats');
// The power-up grid scrolls inside the panel on phones.
await ev(`document.querySelector('.ew-panel .overflow-y-auto')?.scrollTo(0, 1e5)`); await sleep(300); await shot('08b-shop-stats-end');
await click('/^\\s*Gear\\s*$/i'); await shot('08c-shop-armor');
await click('/Dual Hands/i'); await shot('09-shop-weapons');
await click('/^\\s*Moves\\s*$/i'); await shot('10-shop-moves');
await setAppState(['status', 'level', 'score'], {status: 'GAME_OVER', level: 3, score: 2650});
await sleep(1200); await click('/Dismiss Leaderboard/i'); await shot('11-gameover');
await setAppState(['status', 'level', 'score'], {status: 'VICTORY', level: 10, score: 21400});
await sleep(1200); await click('/Dismiss Leaderboard/i'); await shot('12-victory');
// One card of each rarity, from the local-only preview page (skipped on builds without it).
const preview = new globalThis.URL('ui-preview.html', URL).href;
if ((await fetch(preview).catch(() => null))?.ok && !process.env.NO_PREVIEW) {
  await send('Page.navigate', {url: preview}); await sleep(2500); await shot('13-card-rarities');
  await send('Page.navigate', {url: preview + '?hurry'}); await sleep(1500); await shot('14-timer-hurry');
}
console.log(JSON.stringify({errs: [...new Set(errs)]}));
ws.close(); chrome.kill();
