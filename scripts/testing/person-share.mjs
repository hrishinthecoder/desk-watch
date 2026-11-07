// How often a person counts as present (the app's own test: face, person box >= 0.5, or a hand) after the beep, for
// head-on-desk clips vs empty-desk clips (numbers only). Also the highest person-box score while no face is seen.
//   node scripts/testing/person-share.mjs <replay json>
import { readFileSync } from 'node:fs';

const all = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const r of all.filter((x) => ['eyes_closed_desk', 'empty_desk'].includes(x.label))) {
  const ev = Number(/-ev(\d+)/.exec(r.name)?.[1] ?? 0);
  const after = r.inputs.filter((i) => i.sec >= ev + 3);
  const seen = after.filter((i) => i.person).length / Math.max(1, after.length);
  const boxes = after.filter((i) => i.pitch === null).map((i) => Math.max(0, ...(i.boxes ?? []).filter((b) => b.label === 'person').map((b) => b.score)));
  const longestAway = after.reduce((a, i) => { a.cur = i.person ? 0 : a.cur + 1; a.max = Math.max(a.max, a.cur); return a; }, { cur: 0, max: 0 }).max;
  console.log(`${r.label.padEnd(17)} ${r.name.slice(-34).padEnd(35)} present ${Math.round(seen * 100)}% of checks, longest not-present run ${longestAway} checks, keys: ${Object.keys(after[0] ?? {}).join(',')}`);
}
