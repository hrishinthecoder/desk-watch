// The path the docs give for the browser extension (2026-10-23): Settings → Advanced → Browser connection holds
// "Open extension folder" and the pairing code, in English and Bangla. On a TEST COPY.
//   bash scripts/testing/test-copy.sh start <scratch folder>; node scripts/testing/seed.mjs
//   node scripts/testing/ext-path-check.mjs
import { page, sleep } from './cdp.mjs';

const p = await page();
let fails = 0;
const ok = (name, pass, got) => { if (!pass) fails++; console.log(pass ? 'PASS' : 'FAIL', name, pass ? '' : JSON.stringify(got)); };
const section = () => p.ev(`const d = document.getElementById('set-advanced'); if (d && !d.open) d.open = true;
  const h = [...document.querySelectorAll('#set-advanced h3')].find((x) => /Browser connection|ব্রাউজার সংযোগ/.test(x.textContent));
  return h ? h.parentElement.innerText : null`);
for (const [lang, tab, folder, code] of [['en', 'Settings', /Open extension folder/, /Pairing code \(fallback\):/], ['bn', 'সেটিংস', /এক্সটেনশন/, null]]) {
  await p.settings({ language: lang });
  await p.click(tab); await sleep(500);
  const text = await section();
  ok(`${lang}: Settings → Advanced has a Browser connection section`, !!text, text);
  ok(`${lang}: …with the Open extension folder button`, folder.test(text ?? ''), text);
  if (code) ok(`${lang}: …and the pairing code`, code.test(text ?? ''), text);
}
await p.settings({ language: 'en' });
p.close();
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
