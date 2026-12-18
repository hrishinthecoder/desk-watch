// Stage I3 on a TEST COPY with made-up data: time left on the taskbar button and the tray tooltip, the quick note in
// Focus mode, the eye-rest bar and its switch, the exam date per subject, Bangla. Window calls are recorded, not done.
//   bash scripts/testing/test-copy.sh start <scratch folder>; node scripts/testing/seed.mjs
//   node scripts/testing/i3-check.mjs <screenshot folder>
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { main, page, shot, sleep } from './cdp.mjs';
import { RECORD } from './pretend.mjs';

const out = process.argv[2];
if (!out) { console.log('usage: node scripts/testing/i3-check.mjs <screenshot folder>'); process.exit(1); }
mkdirSync(out, { recursive: true });
const p = await page();
let fails = 0;
const ok = (name, pass, got) => { if (!pass) fails++; console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : JSON.stringify(got)); };
await main(RECORD);
const bar = async () => JSON.parse(await main('JSON.stringify({ ...globalThis.__bar, tip: globalThis.__tip })'));
const type = async (sel, text) => {
  await p.ev(`const i = document.querySelector(${JSON.stringify(sel)}); i.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(text)});
    i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); return 1`);
  await sleep(500);
};
const enter = async (sel) => { await p.ev(`document.querySelector(${JSON.stringify(sel)}).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return 1`); await sleep(900); };
const key = (d) => p.ev(`const x = new Date(); x.setDate(x.getDate() + ${d}); return [x.getFullYear(), String(x.getMonth() + 1).padStart(2, '0'), String(x.getDate()).padStart(2, '0')].join('-')`);
const tasks = () => p.ev('return await window.deskwatch.tasks()');
const cameraOff = () => p.ev(`const b = [...document.querySelectorAll('button.mode')].find((x) => x.textContent.startsWith('Camera mode') && x.getAttribute('aria-pressed') === 'true'); b?.click(); return 1`);

await p.settings({ theme: 'dark', language: 'en', alarmVolume: 0, timerMode: 'countdown', countdownMin: 40, breakMin: 5, lastCamera: false, eyeRestMin: 0, dndReminder: false });
for (let i = 0; i < 20 && (await bar()).f === undefined; i++) await sleep(1000); // the page is still loading
ok('no session: no progress on the taskbar, plain tooltip', (await bar()).f === -1 && (await bar()).tip === 'Desk Watch', await bar());

// Exam date
await p.click('Planner'); await p.click('Physics', '.list-item');
await type('.exam-field input', await key(12));
ok('a subject gets an exam date: "Exam in 12 days" at the top and in the list on the left',
  (await p.text('.exam-field b')) === 'Exam in 12 days' && (await p.text('.subject-item .exam')) === 'Exam in 12 days', [await p.text('.exam-field'), await p.text('.subject-item')]);
await shot(p, join(out, 'i3-exam.png'));
await p.click('Maths', '.list-item');
ok('another subject has its own, empty box', (await p.ev(`return document.querySelector('.exam-field input').value`)) === '' && (await p.text('.exam-field b')) === '', null);
await type('.exam-field input', await key(1));
ok('tomorrow says "Exam tomorrow"', (await p.text('.exam-field b')) === 'Exam tomorrow', await p.text('.exam-field b'));
await p.click('Today', '.list-item');
ok('the Today list has no exam box', !(await p.ev(`return !!document.querySelector('.exam-field')`)), null);
await p.click('Study'); await sleep(500);
ok('the Study tab shows the next exam', (await p.text('.next-line'))?.includes('Maths: Exam tomorrow'), await p.text('.next-line'));
await p.click('Planner'); await p.click('Maths', '.list-item'); await type('.exam-field input', '');
ok('clearing the box removes it', (await p.ev(`return String((await window.deskwatch.subjects()).find((s) => s.name === 'Maths').exam)`)) === 'null', null);
ok('a date that is not a date is refused', /bad date/.test(await p.ev(`return await window.deskwatch.setSubjectExam(1, 'x').then(() => 'saved', (e) => String(e))`)), null);

// Taskbar and tray
await p.click('Study'); await sleep(400); await cameraOff();
await p.click('Focus mode'); await sleep(2000);
ok('session running: progress and "40 min left"', (await bar()).mode === 'normal' && (await bar()).f > 0 && (await bar()).tip === 'Desk Watch: 40 min left', await bar());
await p.click('Pause', '.focus-primary'); await sleep(600);
ok('paused: the taskbar shows it as paused', (await bar()).mode === 'paused' && (await bar()).tip === 'Desk Watch: Paused, 40 min left', await bar());
await p.click('Resume', '.focus-primary'); await sleep(600);

// Quick note
await p.click('Note', '.focus-bar button');
ok('Note opens a box with the cursor in it, no estimate circles', await p.ev(`return document.activeElement?.matches('.focus-pop .quick-input') && !document.querySelector('.focus-pop .pomo-picker')`), null);
await type('.focus-pop .quick-input', 'Ask about the half-written thing');
await p.click('Note', '.focus-bar button'); await p.click('Note', '.focus-bar button');
ok('closing and opening it keeps a half-written note', (await p.ev(`return document.querySelector('.focus-pop .quick-input').value`)) === 'Ask about the half-written thing', null);
await type('.focus-pop .quick-input', 'Print the lab sheet');
await shot(p, join(out, 'i3-note.png'));
await enter('.focus-pop .quick-input');
const note = (await tasks()).find((t) => t.title === 'Print the lab sheet');
ok('Enter saves it as a task for today and says so', note?.due === (await key(0)) && note.status === 'todo' && (await p.text('.focus-pop .focus-note')) === 'Saved to your to-do list: Print the lab sheet', [note, await p.text('.focus-pop .focus-note')]);
ok('…the box is empty for the next one, and the session still runs', (await p.ev(`return document.querySelector('.focus-pop .quick-input').value`)) === '' && (await bar()).mode === 'normal', await bar());
await type('.focus-pop .quick-input', 'Call the library tomorrow #English'); await enter('.focus-pop .quick-input');
const note2 = (await tasks()).find((t) => t.title === 'Call the library');
ok('"tomorrow" and "#English" work as in the to-do list', note2?.due === (await key(1)) && note2.subject === 'English', note2);
await p.click('Note', '.focus-bar button');
await p.click('Stop', '.focus-quiet'); await sleep(300); await p.click('End session', '.focus-dialog button'); await sleep(1500);
ok('session over: the taskbar is clear again', (await bar()).f === -1 && (await bar()).tip === 'Desk Watch', await bar());

// Eye rest: the switch, then the bar (6 s instead of 20 min here)
await p.click('Settings'); await sleep(500);
const sw = `[...document.querySelectorAll('#set-sessions label.check')].find((l) => l.textContent.trim().startsWith('Eye-rest reminder')).querySelector('input')`;
ok('Settings → Sessions has "Eye-rest reminder", off at first', (await p.ev(`return ${sw}.checked`)) === false, null);
await p.ev(`${sw}.click(); return 1`); await sleep(400);
ok('switching it on saves 20 minutes', (await p.ev('return window.deskwatch.getSettings().eyeRestMin')) === 20, null);
await p.settings({ eyeRestMin: 0.1 });
await p.click('Study'); await sleep(400); await cameraOff();
await p.click('Start', 'button.start');
const wait = async (want, sec) => { for (let i = 0; i < sec * 5; i++) { if (!!(await p.text('.eye-rest')) === want) return true; await sleep(200); } return false; };
ok('the eye-rest bar shows while studying', await wait(true, 12) && (await p.text('.eye-rest'))?.startsWith('Rest your eyes: look at something far away.'), await p.text('.eye-rest'));
const skipped = await p.click('Skip', '.eye-rest button');
ok('Skip hides it, the session goes on', skipped === 'ok' && !(await p.text('.eye-rest')) && (await bar()).mode === 'normal', await p.text('.eye-rest'));
await wait(true, 12); await shot(p, join(out, 'i3-eye-rest.png')); await wait(false, 30);
await p.click('Full screen'); await wait(true, 12); await sleep(300);
ok('it shows in Focus mode too, once', (await p.ev(`return [document.querySelectorAll('.eye-rest').length, !!document.querySelector('.focus .eye-rest')]`)).join() === '1,true', null);
await shot(p, join(out, 'i3-eye-rest-focus.png'));
ok('it goes away by itself after 20 seconds', await wait(false, 24), await p.text('.eye-rest'));
await p.click('Stop', '.focus-quiet'); await sleep(300); await p.click('End session', '.focus-dialog button'); await sleep(1500);

// Bangla and the light theme
await p.settings({ language: 'bn', theme: 'light', eyeRestMin: 0.1 });
await p.click('পরিকল্পনা').catch(() => {}); await p.click('Physics', '.list-item');
ok('Bangla: the exam line', (await p.text('.exam-field b')) === 'পরীক্ষার ১২ দিন বাকি', await p.text('.exam-field'));
await shot(p, join(out, 'i3-exam-bn-light.png'));
await p.ev(`document.querySelector('nav.tabs .pill-tabs > button').click(); return 1`); await sleep(500);
await cameraOff(); await p.ev(`document.querySelector('.dock .focus-start').click(); return 1`); await sleep(2000);
await p.ev(`document.querySelectorAll('.focus-bar button')[3].click(); return 1`); await wait(true, 12); await sleep(300);
const bn = [await p.text('.eye-rest span'), await p.text('.focus-pop .focus-note'), (await bar()).tip];
ok('Bangla: the eye-rest bar, the note panel and the tooltip', bn.every((x) => /[ঀ-৿]/.test(x ?? '')), bn);
await shot(p, join(out, 'i3-focus-bn-light.png'));

console.log(fails ? `${fails} FAILED` : 'all pass');
p.close();
process.exit(fails ? 1 : 0);
