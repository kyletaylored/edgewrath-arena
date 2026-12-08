// Plays one stage start to finish with a simple bot and reports how it went, for balance checks.
// Usage: node dev/bench/stage-run.mjs <outDir> <url> <stage>   (env: CLASS=Wizard, SEG=2.5, CAP=260 seconds, GEAR=auto, WEAPONS=left,right (stage 2 and up), CDP_PORT, EXTRA='<js expression>' added to the summary, STILL=1 to stand still, SHOT_BOSS=1 to screenshot the champion's arrival)
// The bot kites in wide loops (SEG seconds per direction), fires the special whenever it's ready, and takes the
// first upgrade card. It starts each stage fresh: level 1, starting weapons, no gold or gear from earlier stages,
// so it's weaker than a player who has been shopping, and much less clever about dodging.
// Prints one JSON summary line: outcome (cleared / defeated / timeout), seconds, HP low point, hero level reached,
// when the champion appeared and how long it lasted, and the gold earned during the stage (gold, read from App's loadout).
import {spawn} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
const [OUT, URL, STAGE = '2'] = process.argv.slice(2);
const PORT = Number(process.env.CDP_PORT ?? 9337);
const CAP = Number(process.env.CAP ?? 260);
const SEG = Number(process.env.SEG ?? 2.5);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(OUT, 'p-'))}`, '--window-size=1280,800', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', 'about:blank'], {stdio: 'ignore'});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let t; for (let i = 0; i < 150 && !t; i++) { await sleep(200); try { t = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); } catch {} }
const ws = new WebSocket(t.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, {once: true}));
let id = 0; const pend = new Map(); const errs = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description?.slice(0, 300)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300)); });
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pend.set(n, r); ws.send(JSON.stringify({id: n, method, params})); });
const ev = async (expression) => (await send('Runtime.evaluate', {expression, returnByValue: true})).result?.result?.value;
const click = async (re) => { const p = await ev(`(() => { const b = [...document.querySelectorAll('button')].reverse().find((b) => ${re}.test(b.textContent) && b.offsetParent); const r = b?.getBoundingClientRect(); return r ? {x: r.x + r.width / 2, y: r.y + r.height / 2} : null; })()`); if (!p) return false; for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', {type, x: p.x, y: p.y, button: 'left', clickCount: 1}); await sleep(400); return true; };
const key = (k, code, vk, type) => send('Input.dispatchKeyEvent', {type, key: k, code, windowsVirtualKeyCode: vk});
// Held for a few frames so the game's per-frame input check sees it.
const tap = async (k, code, vk) => { await key(k, code, vk, 'keyDown'); await sleep(90); await key(k, code, vk, 'keyUp'); };
const setAppState = (keys, patch) => ev(`(() => {
  const root = document.getElementById('root'); const k = Object.keys(root).find((x) => x.startsWith('__reactContainer'));
  const stack = [root[k]]; let app = null;
  while (stack.length) { const f = stack.pop(); if (f.type && f.type.name === 'App') { app = f; break; } if (f.child) stack.push(f.child); if (f.sibling) stack.push(f.sibling); }
  for (let h = app?.memoizedState; h; h = h.next) { const s = h.memoizedState; if (s && typeof s === 'object' && ${JSON.stringify(keys)}.every((x) => x in s) && h.queue?.dispatch) { h.queue.dispatch((prev) => ({...prev, ...${JSON.stringify(patch)}})); return true; } }
  return false; })()`);
// Reads one field of App's useState hook whose value has all the given keys.
const getAppState = (keys, field) => ev(`(() => {
  const root = document.getElementById('root'); const k = Object.keys(root).find((x) => x.startsWith('__reactContainer'));
  const stack = [root[k]]; let app = null;
  while (stack.length) { const f = stack.pop(); if (f.type && f.type.name === 'App') { app = f; break; } if (f.child) stack.push(f.child); if (f.sibling) stack.push(f.sibling); }
  for (let h = app?.memoizedState; h; h = h.next) { const s = h.memoizedState; if (s && typeof s === 'object' && ${JSON.stringify(keys)}.every((x) => x in s)) return s[${JSON.stringify(field)}]; }
  return null; })()`);

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
// LOAD_MS: how long to let the page load (raise it when several runs share the machine).
await send('Page.navigate', {url: URL}); await sleep(Number(process.env.LOAD_MS ?? 7000));
if (process.env.CLASS) await click(`/^\\s*${process.env.CLASS}\\s*$/i`);
const stage = Number(STAGE);
const st0 = {};
if (stage > 1) {
  // Start a run, jump to the shop after the previous stage, then take NEXT into the stage we want.
  await click('/START/i'); await sleep(1500);
  await setAppState(['status', 'level', 'score'], {status: 'LEVEL_COMPLETE', level: stage - 1});
  // GEAR=auto gives the class gear a player could plausibly have bought by now: one more piece per stage (classGear.ts).
  if (process.env.GEAR === 'auto') {
    const SETS = {
      barbarian: ['barb_hotrod_boots', 'barb_stomp_kilt', 'barb_rage_bucket', 'barb_champ_singlet'],
      wizard: ['wiz_comet_slippers', 'wiz_galaxy_tails', 'wiz_planet_hat', 'wiz_puffer_robe'],
      bard: ['bard_disco_platforms', 'bard_bell_bottoms', 'bard_glam_mohawk', 'bard_sequin_jacket'],
      paladin: ['pal_winged_sabatons', 'pal_parade_skirt', 'pal_halo_crown', 'pal_parade_cape'],
      rogue: ['rogue_sneaky_sneakers', 'rogue_cargo_pants', 'rogue_frog_hood', 'rogue_bush_cloak'],
      monk: ['monk_cloud_sandals', 'monk_pumpkin_pants', 'monk_sunrise_band', 'monk_tangerine_gi'],
    };
    const ownedArmor = SETS[(process.env.CLASS ?? 'wizard').toLowerCase()].slice(0, Math.min(4, stage - 1));
    st0.gear = ownedArmor;
    await setAppState(['classId', 'ownedArmor'], {ownedArmor});
  }
  // WEAPONS=left,right starts the stage holding those weapons (e.g. WEAPONS=quake_maul,quake_maul).
  if (process.env.WEAPONS) {
    const [leftWeapon, rightWeapon] = process.env.WEAPONS.split(',');
    st0.weapons = process.env.WEAPONS;
    await setAppState(['classId', 'ownedArmor'], {leftWeapon, rightWeapon});
  }
  await sleep(1200); await click('/Dismiss Leaderboard/i'); await click('/NEXT: STAGE/i');
} else await click('/START/i');
await sleep(1500);
const gold0 = (await getAppState(['classId', 'gold'], 'gold')) ?? 0;

const dirs = [['w'], ['w', 'd'], ['d'], ['s', 'd'], ['s'], ['s', 'a'], ['a'], ['w', 'a']];
const st = {...st0, stage, cls: process.env.CLASS ?? 'Wizard', outcome: 'timeout', seconds: CAP, hpMin: 1e9, hpMax: 0, level: 1, cards: 0, specials: 0, bossName: null, bossMaxHp: 0, bossIn: null, bossOut: null, bossHpAtEnd: null, foesMax: 0};
const log = [];
for (let s = 0; s < CAP; s++) {
  // STILL=1 stands in one spot, to see whether a class can hold its ground without moving.
  const ks = process.env.STILL ? [] : dirs[Math.floor(s / SEG) % 8];
  for (const k of ks) await key(k, 'Key' + k.toUpperCase(), k.toUpperCase().charCodeAt(0), 'keyDown');
  await sleep(950);
  for (const k of ks) await key(k, 'Key' + k.toUpperCase(), k.toUpperCase().charCodeAt(0), 'keyUp');
  const h = await ev(`(() => {
    const txt = document.body.innerText;
    const hp = document.querySelector('[data-hero-hp]')?.dataset.hp ?? null;
    const top = document.querySelector('[data-testid=hud-level]')?.parentElement?.innerText ?? '';
    const boss = top.match(/^\\s*\\d+\\s*\\n([^\\n]+)\\n(\\d+)\\/(\\d+)/);
    const stageNo = Number(document.querySelector('[data-testid=hud-stage]')?.textContent?.match(/(\\d+)/)?.[1] ?? txt.match(/Stage (\\d+)\\/10/)?.[1] ?? 0);
    return {stageNo, hp, lv: document.querySelector('[data-testid=hud-level]')?.textContent, foes: document.querySelector('[data-testid=hud-foes]')?.textContent,
      surv: txt.match(/Survive (\\d+:\\d+)/)?.[1] ?? null, boss: boss ? {name: boss[1], hp: +boss[2], max: +boss[3]} : null,
      ready: [...document.querySelectorAll('span')].some((x) => x.textContent === 'Ready!'), card: /Choose an upgrade/i.test(txt),
      cleared: /CLEARED|VICTORY|Victory|Champion of the Arena|ARENA CHAMPION/i.test(txt), defeated: /DEFEATED/.test(txt)};
  })()`);
  if (!h) continue;
  if (h.stageNo) st.stageSeen = h.stageNo;
  if (h.hp) { const [a, b] = h.hp.split('/').map(Number); st.hpMin = Math.min(st.hpMin, a); st.hpMax = b; st.hpEnd = a; }
  if (h.lv) st.level = Math.max(st.level, Number(h.lv));
  if (h.foes) st.foesMax = Math.max(st.foesMax, Number(h.foes));
  if (h.boss) { if (st.bossIn === null) { st.bossIn = s; if (process.env.SHOT_BOSS) { await sleep(1500); const r = await send('Page.captureScreenshot', {format: 'jpeg', quality: 85}); writeFileSync(join(OUT, `boss-${stage}.jpg`), Buffer.from(r.result.data, 'base64')); } st.bossName = h.boss.name; st.bossMaxHp = h.boss.max; } st.bossHpAtEnd = h.boss.hp; }
  else if (st.bossIn !== null && st.bossOut === null) st.bossOut = s;
  log.push({s, hp: h.hp, foes: h.foes, surv: h.surv, boss: h.boss?.hp ?? null});
  if (h.card) { st.cards++; await tap('1', 'Digit1', 49); }
  if (h.ready || st.cls.toLowerCase() === 'barbarian') { st.specials += h.ready ? 1 : 0; await tap(' ', 'Space', 32); }
  if (h.cleared) { st.outcome = 'cleared'; st.seconds = s; await sleep(500); break; }
  if (h.defeated) { st.outcome = 'defeated'; st.seconds = s; break; }
}
st.gold = ((await getAppState(['classId', 'gold'], 'gold')) ?? 0) - gold0;
if (st.bossIn !== null && st.bossOut !== null) st.bossSeconds = st.bossOut - st.bossIn;
// EXTRA='<js expression>' adds its value to the summary (for example a temporary window.__dbg hook).
if (process.env.EXTRA) st.extra = await ev(process.env.EXTRA);
// The jump to a stage finds App by its component name, so a minified build silently stays on stage 1.
if (st.stageSeen !== stage) st.outcome = `wrong stage (saw ${st.stageSeen})`;
writeFileSync(join(OUT, `stage-${stage}-${st.cls}${process.env.GEAR ? '-gear' : ''}${process.env.WEAPONS ? '-' + process.env.WEAPONS.replace(',', '+') : ''}.json`), JSON.stringify({summary: st, log, errs: [...new Set(errs)]}, null, 1));
console.log(JSON.stringify({...st, errs: [...new Set(errs)].length}));
ws.close(); chrome.kill();
