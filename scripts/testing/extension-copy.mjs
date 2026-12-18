// Makes a copy of the browser extension that talks to a TEST COPY of Desk Watch (port 47616) instead of the real one
// (47615). Load it unpacked in a separate browser profile, so your own extension and data are never involved.
//   node scripts/testing/extension-copy.mjs <new folder>
// The extension that ships does not change.
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const out = process.argv[2] && resolve(process.argv[2]);
if (!out) { console.error('usage: node scripts/testing/extension-copy.mjs <new folder>'); process.exit(1); }
if (existsSync(out)) { console.error(`${out} already exists: choose a new folder`); process.exit(1); }
cpSync('extension', out, { recursive: true });
for (const [file, from, to] of [
  ['background.js', '127.0.0.1:47615', '127.0.0.1:47616'],
  ['manifest.json', '127.0.0.1:47615', '127.0.0.1:47616'],
  ['manifest.json', '"name": "Desk Watch blocker"', '"name": "Desk Watch blocker (TEST COPY)"'],
]) {
  const text = readFileSync(join(out, file), 'utf8');
  if (!text.includes(from)) { console.error(`${file}: "${from}" not found, the copy is not usable`); process.exit(1); }
  writeFileSync(join(out, file), text.replaceAll(from, to));
}
console.log(`Test extension (port 47616) in ${out}
1. Start a test copy:  bash scripts/testing/test-copy.sh start <scratch folder>
2. In a separate browser profile: chrome://extensions, Developer mode, Load unpacked, choose the folder above.`);
