// The alarm chain with a pretend camera (pretend.mjs) on a TEST COPY: phone, call, asleep, away and looking away each
// bring the right alarm, stop it, and are saved; also in Focus mode and after × on the mini timer; and looking away
// during an eye rest does not ring. NOT a test of detection: the model results are made up.
//   bash scripts/testing/test-copy.sh start <scratch folder>; node scripts/testing/seed.mjs
//   node scripts/testing/pretend-check.mjs <screenshot folder>
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { main, page, shot, sleep } from './cdp.mjs';
import { pretendCamera, RECORD } from './pretend.mjs';

const out = process.argv[2];
if (!out) { console.log('usage: node scripts/testing/pretend-check.mjs <screenshot folder>'); process.exit(1); }
mkdirSync(out, { recursive: true });
const p = await page();
let fails = 0;
const ok = (name, pass, got) => { if (!pass) fails++; console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : JSON.stringify(got)); };
await main(RECORD);
const calls = async () => JSON.parse(await main('JSON.stringify(globalThis.__calls)'));
// The alarm on screen (its label), or '' when none rings.
const alarm = () => p.ev(`return document.querySelector('.alarm-screen .alarm-kind')?.textContent ?? ''`);
// Waits until the alarm is `want` ('' = none); returns the seconds it took, or null when it never came.
const until = async (want, sec) => { const t0 = Date.now(); while (Date.now() - t0 < sec * 1000) { if ((await alarm()) === want) return (Date.now() - t0) / 1000; await sleep(200); } return null; };

// Short waits so the check stays short; the eye rest comes after 24 s.
await p.settings({ theme: 'dark', language: 'en', alarmVolume: 0, timerMode: 'countdown', miniTimer: true, awaySec: 4, sleepySec: 3, lookAwaySec: 4, eyeRestMin: 0, dndReminder: false });
const started = Date.now();
const cam = await pretendCamera(p);
await p.click('Study'); await sleep(500);
await p.ev(`const b = [...document.querySelectorAll('button.mode')].find((x) => x.textContent.startsWith('Camera mode') && x.getAttribute('aria-pressed') === 'false'); b?.click(); return 1`);
await p.click('Start', 'button.start'); await sleep(2500);
ok('the camera check passes with a face: the session starts without "Start anyway"', (await p.text('.study-grid .state-word b')) === 'Reading', await p.text('.study-grid .state-word'));

for (const [state, label] of [['phone', 'Phone'], ['call', 'Phone call'], ['asleep', 'Wake up'], ['away', 'Away'], ['lookingAway', 'Looking away']]) {
  await cam(state);
  const s = await until(label, 12);
  ok(`${state}: the "${label}" alarm rings${s === null ? '' : ` (${s.toFixed(1)} s)`}`, s !== null, await alarm());
  if (state === 'asleep') ok('…with "Take a 5 min break instead"', await p.ev(`return [...document.querySelectorAll('.alarm-screen button')].some((b) => /^Take a \\d+ min break instead$/.test(b.textContent))`), null);
  await cam('working');
  ok('…and it stops by itself when you are back', (await until('', 12)) !== null, await alarm());
}
await cam('handAtEar'); await sleep(5000);
ok('a hand on the ear without a phone rings nothing', (await alarm()) === '', await alarm());
await cam('working'); await sleep(1500);
const saved = await p.ev(`const r = await window.deskwatch.range(${started}, Date.now() + 1); return { pickups: r.events.filter((e) => e.type === 'phone_pickup').length, left: r.events.filter((e) => e.type === 'left_desk').length, kinds: [...new Set(r.segments.map((s) => s.activity))] }`);
ok('saved: 2 phone pickups, left the desk once, and every kind in the timeline', saved.pickups === 2 && saved.left === 1 && ['PHONE', 'PHONE_CALL', 'SLEEPY', 'AWAY', 'LOOKING_AWAY'].every((k) => saved.kinds.includes(k)), saved);

// Focus mode: the phone alarm shows inside it and never moves the window.
await p.click('Full screen'); await sleep(1500);
await main('globalThis.__calls = []; 1');
await cam('phone');
ok('Focus mode: the phone alarm shows inside Focus mode', (await until('Phone', 10)) !== null && await p.ev(`return !!document.querySelector('.focus.alarm-screen')`), await alarm());
// The picture is taken outside the counted part: shot() itself restores a minimised test window (2026-12-18).
const during = await calls();
await shot(p, join(out, 'pretend-phone-focus.png'));
await main('globalThis.__calls = []; 1');
await cam('working'); await until('', 10); await sleep(500);
const moved = [...during, ...(await calls())].filter((c) => !/flashFrame|setTitleBarOverlay/.test(c));
ok('…the window is not moved, and Focus mode is still there afterwards', moved.length === 0 && await p.ev(`return !!document.querySelector('.focus') && !document.querySelector('.alarm-screen')`), moved);

// Mini timer, ×, then the phone: the alarm must bring Focus mode back.
await p.click('Exit', '.focus-exit'); await sleep(400);
await p.click('Keep going', '.focus-dialog button'); await sleep(2500);
await main(`(() => { require('electron').ipcMain.emit('mini:action', {}, 'close'); globalThis.__calls = []; return 1; })()`);
await cam('phone');
const s = await until('Phone', 10);
const back = await calls();
ok('after × on the mini timer: the phone alarm brings full-screen Focus mode back, once', s !== null && back.filter((c) => c === 'setFullScreen(true)').length === 1 && !back.includes('setFullScreen(false)'), [await alarm(), back]);
await cam('working'); await until('', 10);
await p.ev('window.confirm = () => true; return 1');
await p.click('Stop', '.focus-quiet'); await sleep(400);
await p.click('End session', '.focus-dialog button'); await sleep(2000);

// Eye rest: looking away is what it asks for, so the looking-away alarm waits (alarm after 4 s here, rest 20 s).
await p.settings({ eyeRestMin: 0.5 }); // 30 s: shorter than the 10 s of grace would chain one rest to the next
const cam2 = await pretendCamera(p);
await p.click('Study'); await sleep(400);
await p.click('Start', 'button.start');
let shownAt = 0; for (let i = 0; i < 400 && !shownAt; i++) { if (await p.text('.eye-rest')) shownAt = Date.now(); await sleep(150); }
ok('the eye-rest bar shows', shownAt > 0, null);
await cam2('lookingAway'); await sleep(14_000);
ok('looking away for 14 s during the eye rest rings nothing (the alarm time is 4 s here)', (await alarm()) === '' && !!(await p.text('.eye-rest')), [await alarm(), await p.text('.eye-rest')]);
const late = await until('Looking away', 25);
ok('still looking away 10 s after the rest: now it rings', late !== null && Date.now() - shownAt > 28_000, [late, Date.now() - shownAt]);
await cam2('working'); await until('', 10);
await p.ev('window.confirm = () => true; return 1');
await p.click('End session'); await sleep(1200);

console.log(fails ? `${fails} FAILED` : 'all pass');
p.close();
process.exit(fails ? 1 : 0);
