// Raw numbers of the sleepy clips after the beep (numbers only): each eye's "closed" reading (eyeBlink) as
// percentiles, and the runs of "face seen" / "no face" / "hands seen", to see why the sleepy rules miss them.
//   node scripts/testing/sleepy-raw.mjs <replay json>
import { readFileSync } from 'node:fs';

const all = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2) : '-'; };
for (const r of all.filter((x) => ['eyes_closed_up', 'eyes_closed_desk', 'slow_blinks', 'reading_eyes_down', 'blinking', 'reading'].includes(x.label))) {
  const ev = Number(/-ev(\d+)/.exec(r.name)?.[1] ?? 0);
  const after = r.inputs.filter((i) => i.sec >= ev + 1);
  const L = after.filter((i) => i.shapes).map((i) => i.shapes.eyeBlinkLeft), R = after.filter((i) => i.shapes).map((i) => i.shapes.eyeBlinkRight);
  const mn = after.filter((i) => i.shapes).map((i) => Math.min(i.shapes.eyeBlinkLeft, i.shapes.eyeBlinkRight));
  const runs = []; let cur = null;
  for (const i of after) { const k = i.pitch === null ? (i.hands.length ? 'H' : '-') : 'F'; if (cur && cur[0] === k) cur[1]++; else { cur = [k, 1]; runs.push(cur); } }
  console.log(`${r.label.padEnd(18)} ${r.name.slice(-32).padEnd(33)} left p50 ${pct(L, 0.5)} p90 ${pct(L, 0.9)} | right p50 ${pct(R, 0.5)} p90 ${pct(R, 0.9)} | both p50 ${pct(mn, 0.5)} p90 ${pct(mn, 0.9)}`);
  if (r.label.startsWith('eyes_closed')) console.log('   runs (F face, - no face, H hands, checks):', runs.map(([k, n]) => k + n).join(' '));
}
