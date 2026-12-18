// Detection must come back after Windows resets the graphics chip (bug report, 2026-12-18: the person box stayed, phones
// were never seen again until a restart). Ends the TEST COPY'S OWN graphics process, which loses the graphics the same
// way, and checks that all three models are loaded again. With a test camera that shows a phone (a .y4m made from a
// clip, next to the data folder, see test-copy.sh) it also checks that the phone is seen again.
//   bash scripts/testing/test-copy.sh start <scratch folder>; node scripts/testing/seed.mjs
//   node scripts/testing/gpu-check.mjs
import { main, page, sleep } from './cdp.mjs';

const p = await page();
let fails = 0;
const ok = (name, pass, got) => { if (!pass) fails++; console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : JSON.stringify(got)); };
await p.settings({ theme: 'dark', language: 'en', alarmVolume: 0, showDebug: true, detectOverlay: true, powerMode: 'full' });
await p.click('Debug');
const score = async () => Number((await p.ev(`return [...document.querySelectorAll('.det-overlay div')].find((d) => d.textContent.startsWith('Phone score'))?.querySelector('dd').textContent ?? ''`)).match(/^[\d.]+/)?.[0] ?? -1);
const best = async (sec) => { let m = -1; for (let i = 0; i < sec * 4; i++) { m = Math.max(m, await score()); await sleep(250); } return m; };
for (let i = 0; i < 60 && (await score()) < 0; i++) await sleep(500); // models loading

const before = await best(6);
ok('detection runs', before >= 0, before);
await p.ev(`window.__made = 0; const W = window.Worker; window.Worker = class extends W { constructor(...a) { super(...a); window.__made++; } }; return 1`);

for (const round of ['first', 'second']) {
  await p.ev('window.__made = 0; return 1');
  const r = await main(`(() => { const { app } = require('electron'); const g = app.getAppMetrics().find((m) => m.type === 'GPU');
    if (!g || app.getPath('userData') === require('node:path').join(app.getPath('appData'), 'Desk Watch')) return 'no'; process.kill(g.pid); return 'ended'; })()`);
  ok(`${round} graphics loss: this copy's graphics process was ended`, r === 'ended', r);
  let made = 0;
  for (let i = 0; i < 30 && made < 3; i++) { await sleep(500); made = await p.ev('return window.__made'); }
  ok(`${round} graphics loss: all three models are loaded again`, made === 3, made);
  await sleep(6000);
  const after = await best(6);
  if (before >= 0.45) ok(`${round} graphics loss: the phone is seen again`, after >= 0.45, { before, after });
  else console.log('SKIP the phone is seen again (no phone in this test camera)');
}
console.log(fails ? `${fails} FAILED` : 'all pass');
p.close();
process.exit(fails ? 1 : 0);
