// 0.1.2 Batch 1 checks on a TEST COPY with made-up data (estimate hint, delete on the row + Undo, find box, compact
// rows, task-done sound, Data & privacy, mini timer hides while the main window has focus + the off switch, Bangla).
//   bash scripts/testing/test-copy.sh start <scratch folder>; node scripts/testing/seed.mjs
//   node scripts/testing/b1-check.mjs <screenshot folder>
// Sounds are counted, never played (oscillator start/stop replaced). Full screen is recorded, not entered.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { main, page, shot, sleep } from './cdp.mjs';

const out = process.argv[2];
if (!out) { console.log('usage: node scripts/testing/b1-check.mjs <screenshot folder>'); process.exit(1); }
mkdirSync(out, { recursive: true });
const p = await page();
let fails = 0;
const ok = (name, pass, got) => { if (!pass) fails++; console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : JSON.stringify(got)); };
const rows = () => p.ev(`return [...document.querySelectorAll('.task-row')].map((r) => r.getAttribute('aria-label'))`);
const tasks = () => p.ev('return await window.deskwatch.tasks()');
// By size, not title (a loaded page can change its window's title): the mini timer is 268 × 56.
const MINI = `require('electron').BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && w.getSize()[0] < 400)`;
const WIN = `require('electron').BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && w.getSize()[0] >= 400)`;
const typeInto = async (sel, text) => {
  await p.ev(`const i = document.querySelector(${JSON.stringify(sel)}); i.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(text)});
    i.dispatchEvent(new Event('input', { bubbles: true })); return 1`);
  await sleep(400);
};

// Count tones instead of playing them.
await p.ev(`window.__osc = 0; const P = AudioContext.prototype, c = P.createOscillator;
  P.createOscillator = function () { window.__osc++; const o = c.call(this); o.start = () => {}; o.stop = () => {}; return o; }; return 1`);
await main(`(() => { const { ipcMain } = require('electron'); globalThis.__fw = [];
  ipcMain.removeAllListeners('focus:window'); ipcMain.on('focus:window', (_e, on) => globalThis.__fw.push(on)); return 1; })()`);
await p.settings({ theme: 'dark', lastCamera: false, lastScreen: false, alarmVolume: 0.5, timerMode: 'countdown', language: 'en', miniTimer: true, taskSound: true, density: 'compact' });
await p.ev(`window.__osc = 0; const P = AudioContext.prototype, c = P.createOscillator;
  P.createOscillator = function () { window.__osc++; const o = c.call(this); o.start = () => {}; o.stop = () => {}; return o; }; return 1`);

await p.click('Planner');
await p.click('All tasks', '.list-item');
await sleep(600);

// 5: estimate explained
ok('estimate: "1 circle = 1 Pomodoro (25 min of focus)" next to the circles', (await p.text('.quick-add .estimate-hint')) === '1 circle = 1 Pomodoro (25 min of focus)', await p.text('.quick-add .estimate-hint'));
ok('each circle has a tooltip with the minutes', (await p.ev(`return document.querySelector('.quick-add .pomo-picker button:nth-child(3)').title`)) === '3 pomodoros = 1 h 15 min', await p.ev(`return document.querySelector('.quick-add .pomo-picker button:nth-child(3)').title`));

// 7: compact rows by default
ok('task rows are compact by default', await p.ev(`return !!document.querySelector('.planner.compact-rows')`), null);
const hCompact = await p.ev(`return document.querySelector('.task-row').getBoundingClientRect().height`);
await shot(p, join(out, 'b1-list-compact.png'));

// 5: delete on the row, with Undo
const before = await rows();
const victim = before[1];
await p.ev(`[...document.querySelectorAll('.task-row')].find((r) => r.getAttribute('aria-label') === ${JSON.stringify(victim)}).querySelector('.row-delete').click(); return 1`);
await sleep(400);
ok('the row\'s delete button removes the task from the list and shows "Deleted" with Undo',
  !(await rows()).includes(victim) && (await p.text('.toast'))?.startsWith(`Deleted: ${victim}`) && (await p.text('.toast button')) === 'Undo', [await rows(), await p.text('.toast')]);
await p.click('Undo', '.toast button');
await sleep(400);
ok('Undo brings it back (still in the database)', (await rows()).includes(victim) && (await tasks()).some((t) => t.title === victim), await rows());

// 9: find box
await typeInto('.find-box input', 'lab');
const found = await rows();
ok('find box: "lab" shows only matching tasks, from every list', found.length >= 1 && found.every((r) => r.toLowerCase().includes('lab')) && /found in all lists/.test(await p.text('.find-box small')), [found, await p.text('.find-box small')]);
await shot(p, join(out, 'b1-find.png'));
await typeInto('.find-box input', 'zzqq');
ok('find box: no match says so (not "Nothing due")', (await p.text('.empty h3')) === 'No tasks match “zzqq”', await p.text('.empty h3'));
await shot(p, join(out, 'b1-find-none.png'));
await p.click('Clear search', '.empty button'); await sleep(400);
ok('Clear search: the list is back and the box has the cursor', (await rows()).length === before.length && await p.ev(`const i = document.querySelector('.find-box input'); return i.value === '' && document.activeElement === i`), await rows());
await typeInto('.find-box input', 'lab');
await typeInto('.find-box input', '');
ok('clearing the box shows the list again', (await rows()).length === before.length, await rows());

// 8: task-done sound
await p.ev('window.__osc = 0; return 1');
const open = (await tasks()).find((t) => t.status !== 'done' && before.includes(t.title));
await p.ev(`[...document.querySelectorAll('.task-row')].find((r) => r.getAttribute('aria-label') === ${JSON.stringify(open.title)}).querySelector('.tick').click(); return 1`);
await sleep(1200);
ok('ticking a task done plays the chime (3 notes)', (await p.ev('return window.__osc')) === 3, await p.ev('return window.__osc'));
await p.click('Undo', '.toast button'); await sleep(500);

// Settings
await p.click('Settings');
await sleep(600);
ok('Settings has "Data & privacy" (section and side list)', (await p.text('#set-data h3')) === 'Data & privacy' && (await p.ev(`return [...document.querySelectorAll('.settings-nav button')].some((b) => b.textContent === 'Data & privacy')`)), await p.text('#set-data h3'));
ok('it says camera images never leave the computer', (await p.text('#set-data .privacy-line'))?.startsWith('Camera images never leave this computer and are never saved.'), await p.text('#set-data .privacy-line'));
const path = await p.text('#set-data code');
const userData = await main(`require('electron').app.getPath('userData')`);
ok('it shows the full path of the data file (this copy\'s folder)', path === join(userData, 'deskwatch.db'), [path, userData]);
ok('what is stored is listed; Open folder, exports and Delete all are there',
  (await p.text('#set-data'))?.includes('What is stored:') && await p.ev(`const b = [...document.querySelectorAll('#set-data .row button')].map((x) => x.textContent); return ['Open folder', 'Export sessions (CSV)', 'Export everything (JSON)', 'Delete all my data'].every((x) => b.includes(x))`), null);
await p.ev(`document.getElementById('set-data').scrollIntoView(); return 1`); await sleep(300);
await shot(p, join(out, 'b1-data-privacy.png'));
ok('Sessions: Mini timer and Sound when a task is done switches, both on', await p.ev(`const l = [...document.querySelectorAll('#set-sessions label.check')]; const on = (t) => l.find((x) => x.textContent.startsWith(t))?.querySelector('input').checked; return on('Mini timer') === true && on('Sound when a task is done') === true`), null);

await p.settings({ density: 'comfortable', taskSound: false });
await p.ev(`window.__osc = 0; const P = AudioContext.prototype, c = P.createOscillator;
  P.createOscillator = function () { window.__osc++; const o = c.call(this); o.start = () => {}; o.stop = () => {}; return o; }; return 1`);
await p.click('Planner'); await p.click('All tasks', '.list-item'); await sleep(600);
const hComf = await p.ev(`return document.querySelector('.task-row').getBoundingClientRect().height`);
ok('Comfortable: rows taller than Compact', !(await p.ev(`return !!document.querySelector('.planner.compact-rows')`)) && hComf > hCompact, [hCompact, hComf]);
await p.ev(`document.querySelector('.task-row:not(.done) .tick').click(); return 1`);
await sleep(1200);
ok('sound switched off: ticking a task plays nothing', (await p.ev('return window.__osc')) === 0, await p.ev('return window.__osc'));
await p.click('Undo', '.toast button'); await sleep(500);

// 4: mini timer
const startFocus = async () => {
  await p.click('Study'); await sleep(500);
  // The test camera shows nobody, so the camera check would fail: run this session without Camera mode.
  await p.ev(`const b = [...document.querySelectorAll('button.mode')].find((x) => x.textContent.startsWith('Camera mode') && x.getAttribute('aria-pressed') === 'true'); b?.click(); return 1`);
  await sleep(300);
  await p.click('Focus mode'); await sleep(1500);
  await p.click('Exit', '.focus-exit'); await sleep(400);
};
await startFocus();
ok('mini timer on: the button says "Keep going in a small window"', (await p.ev(`return [...document.querySelectorAll('.focus-dialog button')].map((b) => b.textContent)`))?.includes('Keep going in a small window'), await p.ev(`return [...document.querySelectorAll('.focus-dialog button')].map((b) => b.textContent)`));
await p.click('Keep going', '.focus-dialog button');
await sleep(2500);
ok('…the mini timer shows when the main window is not in use', (await main(`String(!!${MINI} && ${MINI}.isVisible())`)) === 'true',
  await main(`JSON.stringify({ mini: !!${MINI}, visible: ${MINI}?.isVisible(), winMin: ${WIN}.isMinimized(), winFocused: ${WIN}.isFocused(), winVisible: ${WIN}.isVisible() })`));
await main(`(() => { const w = ${WIN}; w.restore(); w.show(); w.focus(); w.emit('focus'); return 1; })()`); await sleep(800);
ok('main window in use (focused): the mini timer hides', (await main(`String(${MINI}.isVisible())`)) === 'false', await main(`String(${MINI}.isVisible())`));
await main(`(() => { ${WIN}.emit('blur'); return 1; })()`); await sleep(800);
ok('main window left (blur): the mini timer comes back', (await main(`String(${MINI}.isVisible())`)) === 'true', await main(`String(${MINI}.isVisible())`));
// × on the mini timer: a real click in its own page; it stays hidden, the session goes on, an alarm leaves the window alone.
const inMini = (js) => main(`${MINI}.webContents.executeJavaScript(${JSON.stringify(js)})`);
const fits = await inMini(`(() => { const r = document.querySelector('.mini-close').getBoundingClientRect(); return String(r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth); })()`);
ok('mini timer: × is inside the small window', fits === 'true', fits);
const clock = () => inMini(`document.querySelector('.mini-time b').textContent`);
const t0 = await clock();
await inMini(`document.querySelector('.mini-close').click(); 1`); await sleep(600);
ok('× hides the mini timer', (await main(`String(${MINI}.isVisible())`)) === 'false', null);
await main(`(() => { ${WIN}.emit('focus'); ${WIN}.emit('blur'); ${WIN}.emit('minimize'); return 1; })()`); await sleep(1200);
ok('…and it stays hidden when you switch windows', (await main(`String(${MINI}.isVisible())`)) === 'false', null);
ok('…while the session keeps running', (await clock()) !== t0, [t0, await clock()]);
const endSession = () => p.ev(`window.confirm = () => true; [...document.querySelectorAll('button')].find((b) => b.textContent === 'End session')?.click(); return 1`);
await endSession(); await sleep(1500);

await p.settings({ miniTimer: true }); // reloads the page: away from the session report, back to Study's start screen
await startFocus();
await p.click('Keep going', '.focus-dialog button'); await sleep(2500);
ok('leaving Focus mode again shows the mini timer again', (await main(`String(!!${MINI} && ${MINI}.isVisible())`)) === 'true', null);
await main(`(() => { const w = ${WIN}; w.restore(); w.show(); return 1; })()`); await sleep(500);
await endSession(); await sleep(1500);

await p.settings({ miniTimer: false });
await startFocus();
ok('mini timer off: the button says "Keep going in the app window"', (await p.ev(`return [...document.querySelectorAll('.focus-dialog button')].map((b) => b.textContent)`))?.includes('Keep going in the app window'), await p.ev(`return [...document.querySelectorAll('.focus-dialog button')].map((b) => b.textContent)`));
await p.click('Keep going', '.focus-dialog button');
await sleep(2500);
ok('…no mini timer, the app window stays (not minimised), session still running',
  (await main(`String(!!${MINI})`)) === 'false' && (await main(`String(${WIN}.isMinimized())`)) === 'false' && (await p.ev(`return !!document.querySelector('.study-grid')`)), [await main(`String(!!${MINI})`), await main(`String(${WIN}.isMinimized())`)]);
await endSession(); await sleep(1500);

// Detection overlay (0.1.2 Batch 2): Study → Show camera → Show detection numbers. (settings() reloads the page, so
// the Study tab is back at its start screen, which has the Show camera button; after a session it shows the report.)
await p.settings({ detectOverlay: false });
await p.click('Study'); await sleep(400);
await p.click('Show camera'); await sleep(800);
await p.click('Show detection numbers'); await sleep(1500);
const overlay = await p.ev(`return [...document.querySelectorAll('.det-overlay dt')].map((d) => d.textContent)`);
ok('detection overlay: state, phone score, phone at ear, hands, face, person, eyes closed, head down',
  ['State', 'Phone score', 'Phone at ear', 'Hands', 'Face', 'Person', 'Eyes closed', 'Head down, no face'].every((k) => overlay.includes(k))
  && (await p.text('.det-overlay'))?.includes('not seen'), [overlay, await p.text('.det-overlay')]);
await p.click('Hide detection numbers'); await sleep(400);
ok('…and it hides again (setting off)', !(await p.ev(`return !!document.querySelector('.det-overlay')`)), null);
await p.click('Hide camera').catch(() => {});

// Bangla
await p.settings({ language: 'bn' });
await p.click('সেটিংস'); await sleep(600);
ok('Bangla: Data & privacy and the privacy sentence are in Bangla', (await p.text('#set-data h3')) === 'ডেটা ও গোপনীয়তা' && (await p.text('#set-data .privacy-line'))?.startsWith('ক্যামেরার ছবি'), await p.text('#set-data h3'));
await p.ev(`document.getElementById('set-data').scrollIntoView(); return 1`); await sleep(300);
await shot(p, join(out, 'b1-data-privacy-bn.png'));
await p.settings({ language: 'en' });

console.log(fails ? `${fails} FAILED` : 'all pass');
p.close();
process.exit(fails ? 1 : 0);
