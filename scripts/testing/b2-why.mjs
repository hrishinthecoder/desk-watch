// 0.1.2 Batch 2: compares rule variants on ONE replay result file (numbers only, no video), with the owner's own
// settings and calibration from the scratch copy's database (read-only). For each variant: phone pickups caught
// (fair test = kept-aside clips), false phone / call alarms on clips without a phone, calls caught, sleepy caught,
// false sleepy alarms, and the lowest head angles seen (for the lean-back rule).
//   node scripts/testing/b2-why.mjs <scratch data folder> [replay json]     (run from the project folder: uses vite)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'vite';

const [dir, jsonArg] = process.argv.slice(2);
if (!dir) { console.log('usage: node scripts/testing/b2-why.mjs <scratch data folder> [replay json]'); process.exit(1); }
const resDir = join(dir, 'clips', 'results');
const file = jsonArg ?? join(resDir, readdirSync(resDir).filter((f) => f.endsWith('.json')).sort((a, b) => statSync(join(resDir, a)).mtimeMs - statSync(join(resDir, b)).mtimeMs).at(-1));
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
const { createRules, rulesOnInput } = await vite.ssrLoadModule('/src/state/rules.ts');
const { fromOwn } = await vite.ssrLoadModule('/src/state/config.ts');
const db = new DatabaseSync(join(dir, 'deskwatch.db'), { readOnly: true });
const own = Object.fromEntries(db.prepare("SELECT key, value FROM settings WHERE key NOT LIKE 'main:%'").all().map((r) => [r.key, JSON.parse(r.value)]));
db.close();
const base = fromOwn(own);
const all = JSON.parse(readFileSync(file, 'utf8')).filter((r) => r.inputs?.length);
console.log(`replay: ${file}\n${all.length} clips; calibrated pitch ${base.calibratedPitch ?? 'none'}\n`);

const ev = (r) => Number(/-ev(\d+)/.exec(r.name)?.[1] ?? 0);
const hold = (r) => r.name.startsWith('holdout-');
const PHONEISH = new Set(['PHONE', 'PHONE_CALL']);
function score(cfg) {
  const out = { caught: 0, of: 0, delays: [], hCaught: 0, hOf: 0, falsePhone: [], calls: 0, callsOf: 0, falseCall: [], sleepy: 0, sleepyOf: 0, falseSleepy: [], missedSleepy: [] };
  for (const r of all) {
    const rules = createRules();
    const st = r.inputs.map((i) => [i.sec, rulesOnInput(i, rules, cfg).status.state]);
    const e = ev(r);
    if (['PHONE', 'PHONE_CALL', 'DOWN'].includes(r.expect)) {
      const hit = st.find(([s, x]) => s >= e && (PHONEISH.has(x) || x === 'DOWN'));
      if (hold(r)) { out.hOf++; if (hit) out.hCaught++; } else { out.of++; if (hit) { out.caught++; out.delays.push(hit[0] - e); } }
      if (r.expect === 'PHONE_CALL') { out.callsOf++; if (st.some(([s, x]) => s >= e && x === 'PHONE_CALL')) out.calls++; }
    } else if (r.expect === 'SLEEPY') {
      out.sleepyOf++;
      if (st.some(([s, x]) => s >= e && x === 'SLEEPY')) out.sleepy++; else out.missedSleepy.push(r.label);
    }
    if (r.expect === 'NOT_PHONE' || r.expect === 'SLEEPY' || r.expect === 'EMPTY') {
      if (st.some(([, x]) => x === 'PHONE')) out.falsePhone.push(r.label);
      if (st.some(([, x]) => x === 'PHONE_CALL')) out.falseCall.push(r.label);
    }
    if (r.expect !== 'SLEEPY' && st.some(([, x]) => x === 'SLEEPY')) out.falseSleepy.push(r.label);
  }
  return out;
}
const tally = (xs) => Object.entries(xs.reduce((a, x) => ({ ...a, [x]: (a[x] ?? 0) + 1 }), {})).map(([k, n]) => `${k}${n > 1 ? '×' + n : ''}`).join(', ') || 'none';
const OLD = { callNeedsBox: false, phoneSmoothSec: 0, sleepyGapSec: 0, headDownGapSec: 0, leanPitch: -999 };
const variants = [
  ['0.1.1 rules (before)', OLD],
  ['call needs a phone box', { ...OLD, callNeedsBox: true }],
  ...[0.6, 1, 1.5].map((s) => [`+ phone smoothing ${s} s`, { ...OLD, callNeedsBox: true, phoneSmoothSec: s }]),
  ...[0.4, 0.8, 1.2].map((g) => [`+ eyes gap ${g} s`, { ...OLD, callNeedsBox: true, sleepyGapSec: g }]),
  // Glasses: closed eyes read only up to 0.51-0.62 on the owner's clips, so the "closed" line (sleepyLid) is scanned.
  ...[0.55, 0.5, 0.45, 0.4].flatMap((l) => [0, 0.6].map((g) => [`closed at ${l}, eyes gap ${g} s`, { ...OLD, callNeedsBox: true, sleepyLid: l, sleepyGapSec: g }])),
  // Head on the desk: the face shows for a moment now and then.
  ...[2, 4, 6, 8, 10].map((g) => [`+ head-down gap ${g} s`, { ...OLD, callNeedsBox: true, headDownGapSec: g }]),
  ['new defaults', {}],
];
for (const [name, v] of variants) {
  const o = score({ ...base, ...v });
  const d = [...o.delays].sort((a, b) => a - b);
  console.log(`${name}\n  pickups (tuning) ${o.caught}/${o.of}${d.length ? `, typical ${d[d.length >> 1].toFixed(1)} s` : ''}; kept-aside ${o.hCaught}/${o.hOf}; calls ${o.calls}/${o.callsOf}` +
    `\n  false phone: ${tally(o.falsePhone)}\n  false call: ${tally(o.falseCall)}\n  sleepy ${o.sleepy}/${o.sleepyOf} (missed: ${tally(o.missedSleepy)}); false sleepy: ${tally(o.falseSleepy)}`);
}

// Seconds to the alarm per clip, before vs new defaults (only clips that differ).
for (const r of all.filter((x) => ['PHONE', 'PHONE_CALL', 'DOWN'].includes(x.expect) && !hold(x))) {
  const first = (cfg) => { const rules = createRules(); const hit = r.inputs.map((i) => [i.sec, rulesOnInput(i, rules, cfg).status.state]).find(([s, x]) => s >= ev(r) && (PHONEISH.has(x) || x === 'DOWN')); return hit ? `${(hit[0] - ev(r)).toFixed(1)} s ${hit[1]}` : 'never'; };
  const a = first({ ...base, ...OLD }), b = first(base);
  if (a !== b) console.log(`  ${r.label} ${r.name.slice(-30)}: before ${a}, now ${b}`);
}

// Lean back: the lowest head angles (minus = up) per label, so the rule's angle sits below anything normal.
const low = {};
for (const r of all) {
  const ps = r.inputs.map((i) => i.pitch).filter((p) => p !== null).sort((a, b) => a - b);
  if (ps.length) low[r.label] = Math.min(low[r.label] ?? 99, ps[Math.floor(ps.length * 0.05)]);
}
console.log('\nhead angle, 5th lowest percentile per label (minus = tilted up):\n  ' + Object.entries(low).sort((a, b) => a[1] - b[1]).map(([k, v]) => `${k} ${v.toFixed(0)}°`).join(', '));
await vite.close();
