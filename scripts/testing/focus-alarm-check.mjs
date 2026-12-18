// Focus mode + an alarm (0.1.2, owner: "when I touch my phone the app leaves Focus mode, the screen went wild").
// On a TEST COPY: the window calls (full screen, restore, show, focus, minimise, title bar) are RECORDED, not done, so
// nothing covers the owner's screen. The alarm is a real one: the test camera shows nobody, so after "Start anyway"
// the Away alarm rings (awaySec lowered to 8 s). The phone alarm goes through the same code (useSession → attention,
// Focus's AlarmScreen); only the owner can test it with a real phone.
//   bash scripts/testing/test-copy.sh start <scratch folder>; node scripts/testing/seed.mjs
//   node scripts/testing/focus-alarm-check.mjs <screenshot folder>
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { main, page, shot, sleep } from './cdp.mjs';

const out = process.argv[2];
if (!out) { console.log('usage: node scripts/testing/focus-alarm-check.mjs <screenshot folder>'); process.exit(1); }
mkdirSync(out, { recursive: true });
const p = await page();
let fails = 0;
const ok = (name, pass, got) => { if (!pass) fails++; console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : JSON.stringify(got)); };

// Record every window change of the main window instead of doing it.
await main(`(() => {
  const { BrowserWindow } = require('electron');
  const w = BrowserWindow.getAllWindows().find((x) => x.getSize()[0] >= 400);
  globalThis.__calls = [];
  for (const m of ['setFullScreen', 'restore', 'show', 'focus', 'minimize', 'setTitleBarOverlay', 'setAlwaysOnTop', 'flashFrame', 'hide'])
    w[m] = (...a) => { globalThis.__calls.push(m + '(' + a.map((x) => typeof x === 'object' ? 'obj' : String(x)).join(',') + ')'); };
  return 1; })()`);
const calls = async () => main('JSON.stringify(globalThis.__calls)').then(JSON.parse);
const clear = () => main('globalThis.__calls = []; 1');
const focusShown = () => p.ev(`return !!document.querySelector('.focus')`);
const focusAlarm = () => p.ev(`return !!document.querySelector('.focus.alarm-screen')`);
const tab = () => p.ev(`return document.querySelector('nav.tabs .pill-tabs > button.on')?.textContent ?? null`);

await p.settings({ theme: 'dark', alarmVolume: 0, awaySec: 8, timerMode: 'countdown', miniTimer: true, language: 'en' });

// A: full-screen Focus mode, then the alarm.
await p.click('Study'); await sleep(500);
await p.ev(`const b = [...document.querySelectorAll('button.mode')].find((x) => x.textContent.startsWith('Camera mode') && x.getAttribute('aria-pressed') === 'false'); b?.click(); return 1`);
await clear();
await p.click('Focus mode'); await sleep(4500); // the camera check fails after 3 s (nobody in the test video)
await p.click('Start anyway');
await sleep(1500);
const enter = await calls();
ok('Focus mode opens full screen once', enter.filter((c) => c === 'setFullScreen(true)').length === 1 && !enter.includes('setFullScreen(false)'), enter);
await clear();
await sleep(10000); // the Away alarm rings (8 s)
ok('the alarm shows inside Focus mode (Focus mode alarm screen)', await focusAlarm(), [await focusShown(), await focusAlarm()]);
await shot(p, join(out, 'focus-alarm.png'));
await sleep(4000); // a few alarm repeats
const during = await calls();
ok('during the alarm the window does not leave full screen, restore or minimise', !during.some((c) => /setFullScreen\(false\)|restore|minimize|hide/.test(c)), during);
ok('…and the alarm does not move the window at all (it is already full screen and on top)', !during.some((c) => c === 'show()' || c === 'focus()' || c.startsWith('setAlwaysOnTop')), during);
// Once is right (the alarm's own colour, main.ts paintOverlay); the old bug repainted it at every alarm repeat.
ok('…and the title bar is repainted at most once, not at every alarm repeat', during.filter((c) => c.startsWith('setTitleBarOverlay')).length <= 1, during);
ok('the session keeps running', (await p.ev(`return [...document.querySelectorAll('.focus button')].some((b) => b.textContent === 'Pause')`)), null);
await p.click('Pause', '.focus.alarm-screen button'); await sleep(1200);
ok('Pause on the alarm: back to Focus mode (paused), still full screen, tab unchanged',
  (await focusShown()) && !(await focusAlarm()) && (await calls()).every((c) => c !== 'setFullScreen(false)'), [await focusShown(), await focusAlarm(), await calls()]);
await shot(p, join(out, 'focus-after-alarm.png'));
await p.click('Resume', '.focus-primary'); await sleep(300);

// B: the mini timer, then the alarm brings Focus mode back.
// The test copy has been "away" all along, so the alarm is back at once after Resume (correct).
await sleep(1500);
await p.click('Stop', '.focus.alarm-screen button'); await sleep(400);
ok('during an alarm, "End the session?" has no "Keep going in a small window" (it would bounce straight back)',
  !(await p.ev(`return [...document.querySelectorAll('.focus-dialog button')].some((b) => b.textContent.startsWith('Keep going'))`)), null);
await p.click('Cancel', '.focus-dialog button'); await sleep(300);
// Paused (no alarm) → the mini timer → Resume from the mini timer → the alarm brings full-screen Focus mode back.
await p.click('Pause', '.focus.alarm-screen button'); await sleep(800);
await p.click('Exit', '.focus-exit'); await sleep(400);
await p.click('Keep going', '.focus-dialog button'); await sleep(2500);
ok('paused → mini timer (left full screen once)', (await calls()).includes('setFullScreen(false)') && !(await focusShown()), await calls());
// × first (0.1.3): a hidden mini timer must not change how the alarm comes back. Switching away from the main window
// (its "blur") normally shows the mini timer: before × it must, after × it must not.
const WINS = `const all = require('electron').BrowserWindow.getAllWindows(); const mini = all.find((x) => x.webContents.getURL().includes('?mini')); const win = all.find((x) => x !== mini);`;
const miniVisible = () => main(`(() => { ${WINS} win.emit('blur'); return mini ? mini.isVisible() : 'no mini timer'; })()`);
const shownBefore = await miniVisible();
ok('the mini timer is on screen before ×', shownBefore === true, shownBefore);
await main(`(() => { require('electron').ipcMain.emit('mini:action', {}, 'close'); return 1; })()`); await sleep(300);
const shownAfter = await miniVisible();
ok('× hides it, and switching windows does not bring it back', shownAfter === false, shownAfter);
await clear();
await main(`(() => { require('electron').ipcMain.emit('mini:action', {}, 'toggle'); return 1; })()`); await sleep(4000);
const back = await calls();
ok('after ×, the alarm still brings full-screen Focus mode back', (await focusAlarm()) && back.includes('setFullScreen(true)'), [await focusAlarm(), back]);
ok('…with one window change: restored at most once, never back out of full screen', back.filter((c) => c === 'restore()').length <= 1 && !back.includes('setFullScreen(false)') && !back.includes('minimize()'), back);
ok('…and only Focus mode moves the window (shown once, not also by the alarm)', back.filter((c) => c === 'show()').length === 1 && back.filter((c) => c === 'setFullScreen(true)').length === 1, back);
ok('the tab under Focus mode did not change', (await tab())?.startsWith('Study'), await tab());

await p.ev(`window.confirm = () => true; return 1`);
await p.click('Stop', '.focus.alarm-screen button'); await sleep(500);
await p.click('End session', '.focus-dialog button'); await sleep(1500);
console.log('calls at the end:', JSON.stringify(await calls()));
console.log(fails ? `${fails} FAILED` : 'all pass');
p.close();
process.exit(fails ? 1 : 0);
