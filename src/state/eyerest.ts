// Eye-rest reminder (Stage I3, off by default): after 20 minutes at the screen, "look at something far away" for 20
// seconds. Only a bar and soft sounds, never an alarm. Pure, unit-tested in tests/i3.test.ts.
export const REST_EVERY_MIN = 20;
export const REST_MS = 20_000;
// Looking away is allowed during the rest and this long after it, so doing what the bar says never rings that alarm.
const BACK_MS = 10_000;
const NEAR_END_MS = 2 * 60_000; // no rest just before the goal: you are about to stop anyway

export type EyeRest = { leftMs: number; mayLookAway: boolean; event: 'start' | 'end' | null };
const NONE: EyeRest = { leftMs: 0, mayLookAway: false, event: null };

export function createEyeRest() {
  let from: number | null = null; // at the screen since
  let rest: number | null = null; // the rest started at
  let ended = false;
  return {
    // active: studying now. A break, a pause, the end or being away rests your eyes too, so the count starts again.
    step(t: number, everyMin: number, active: boolean, goalLeftMs: number): EyeRest {
      if (!active || everyMin <= 0) { from = rest = null; return NONE; }
      from ??= t;
      if (rest !== null) {
        const leftMs = rest + REST_MS - t;
        if (leftMs > 0) return { leftMs, mayLookAway: true, event: null };
        if (!ended) { ended = true; from = t; return { leftMs: 0, mayLookAway: true, event: 'end' }; }
        if (leftMs > -BACK_MS) return { leftMs: 0, mayLookAway: true, event: null };
        rest = null;
      }
      if (t - from < everyMin * 60_000 || goalLeftMs < NEAR_END_MS) return NONE;
      rest = t; ended = false;
      return { leftMs: REST_MS, mayLookAway: true, event: 'start' };
    },
    skip(t: number) { rest = null; from = t; },
  };
}
