// Help → Send feedback on a TEST COPY: the menu item asks Windows to open exactly the feedback form. The browser is never
// really opened: shell.openExternal is replaced in the main process and the address recorded.
//   bash scripts/testing/test-copy.sh start <scratch folder>; node scripts/testing/seed.mjs
//   node scripts/testing/feedback-check.mjs <screenshot folder>
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { main, page, shot, sleep } from './cdp.mjs';

const out = process.argv[2];
if (!out) { console.log('usage: node scripts/testing/feedback-check.mjs <screenshot folder>'); process.exit(1); }
mkdirSync(out, { recursive: true });
const p = await page();
let fails = 0;
const ok = (name, pass, got) => { if (!pass) fails++; console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : JSON.stringify(got)); };
const replaced = await main(`(() => { const { shell } = require('electron'); globalThis.__opened = []; const f = async (u) => { globalThis.__opened.push(u); }; shell.openExternal = f; return shell.openExternal === f; })()`);
ok('opening links is replaced for this check', replaced === true, replaced);
if (replaced !== true) { p.close(); process.exit(1); } // never open the owner's browser

for (const [language, text] of [['en', 'Send feedback'], ['bn', 'মতামত পাঠান']]) {
  await p.settings({ theme: 'dark', language, alarmVolume: 0 });
  await p.ev(`document.querySelector('.tabs .help').click(); return 1`); await sleep(400);
  if (!(await p.text('.help-menu'))) { await p.ev(`document.querySelector('.tabs .help button').click(); return 1`); await sleep(400); }
  const menu = await p.text('.help-menu');
  ok(`${language}: the Help menu has "${text}"`, !!menu?.includes(text), menu);
  await shot(p, join(out, `feedback-${language}.png`));
  await p.click(text, '.help-menu button'); await sleep(400);
  const opened = await main('JSON.stringify(globalThis.__opened.splice(0))');
  ok(`${language}: it opens the feedback form, once, and the menu closes`, opened === '["https://forms.gle/HahLMNuUL9vcB3sU9"]' && !(await p.text('.help-menu')), opened);
}
console.log(fails ? `${fails} FAILED` : 'all pass');
p.close();
process.exit(fails ? 1 : 0);
