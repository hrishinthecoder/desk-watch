// The round task checkbox on a TEST COPY with made-up data (bug report, 2026-12-18): the mark sits in the middle of the
// circle in both row sizes, and a real mouse press near the circle, or one that slides a little, still ticks the task.
//   bash scripts/testing/test-copy.sh start <scratch folder>; node scripts/testing/seed.mjs
//   node scripts/testing/tick-check.mjs <screenshot folder>
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { page, shot, sleep } from './cdp.mjs';

const out = process.argv[2];
if (!out) { console.log('usage: node scripts/testing/tick-check.mjs <screenshot folder>'); process.exit(1); }
mkdirSync(out, { recursive: true });
const p = await page();
let fails = 0;
const ok = (name, pass, got) => { if (!pass) fails++; console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : JSON.stringify(got)); };
const status = (title) => p.ev(`return (await window.deskwatch.tasks()).find((t) => t.title === ${JSON.stringify(title)})?.status`);
const mouse = (type, x, y, buttons) => p.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });

// How far the mark's centre is from the circle's centre, in px. Turning does not move the centre, only translate does.
const offCentre = (sel) => p.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null;
  const c = getComputedStyle(e), a = getComputedStyle(e, '::after'), n = parseFloat, m = new DOMMatrix(a.transform === 'none' ? '' : a.transform);
  const own = a.boxSizing === 'border-box' ? [0, 0] : [n(a.borderLeftWidth) + n(a.borderRightWidth), n(a.borderTopWidth) + n(a.borderBottomWidth)];
  return { size: e.offsetWidth, round: e.offsetWidth === e.offsetHeight,
    x: n(c.borderLeftWidth) + n(a.left) + (n(a.width) + own[0]) / 2 + m.e - e.offsetWidth / 2,
    y: n(c.borderTopWidth) + n(a.top) + (n(a.height) + own[1]) / 2 + m.f - e.offsetHeight / 2 }`);
const centred = (o) => !!o && o.round && Math.abs(o.x) <= 0.75 && o.y <= 0.5 && o.y >= -2; // a tick looks centred a little above the middle

for (const density of ['compact', 'comfortable']) {
  await p.settings({ theme: 'dark', language: 'en', alarmVolume: 0, taskSound: false, density });
  await p.click('Planner'); await p.click('Completed', '.list-item');
  const o = await offCentre('.task-row .tick[aria-checked="true"]');
  ok(`${density}: the mark is in the middle of the circle`, centred(o), o);
  await shot(p, join(out, `tick-${density}.png`));
  await p.click('All', '.list-item');

  // dx, dy: from the circle's centre. slide: px moved while the button is down.
  for (const [what, dx, dy, slide] of [['in the middle', 0, 0, 0], ['just outside the circle (right)', 14, 0, 0], ['just above the circle', 0, -14, 0], ['in the middle, sliding 5 px', 0, 0, 5]]) {
    const t = await p.ev(`document.querySelector('.task-panel [aria-label="Close"]')?.click(); await new Promise((r) => setTimeout(r, 200));
      const r = [...document.querySelectorAll('.task-row')].find((x) => !x.classList.contains('done')); r.scrollIntoView({ block: 'center' });
      const b = r.querySelector('.tick').getBoundingClientRect(); return { title: r.getAttribute('aria-label'), x: b.x + b.width / 2, y: b.y + b.height / 2 }`);
    await mouse('mouseMoved', t.x + dx, t.y + dy, 0);
    await mouse('mousePressed', t.x + dx, t.y + dy, 1);
    for (let i = 1; i <= slide; i++) await mouse('mouseMoved', t.x + dx + i, t.y + dy, 1);
    await mouse('mouseReleased', t.x + dx + slide, t.y + dy, 0);
    await sleep(1200);
    const panel = await p.ev(`return !!document.querySelector('.task-panel')`);
    ok(`${density}: a click ${what} ticks the task and does not open it`, (await status(t.title)) === 'done' && !panel, { task: t.title, status: await status(t.title), panel });
    await p.ev(`const x = (await window.deskwatch.tasks()).find((t) => t.title === ${JSON.stringify(t.title)}); if (x.status === 'done') await window.deskwatch.uncompleteTask(x.id, 'todo', null); return 1`);
    await p.click('Today', '.list-item'); await p.click('All', '.list-item');
  }
}

console.log(fails ? `${fails} FAILED` : 'all pass');
p.close();
process.exit(fails ? 1 : 0);
