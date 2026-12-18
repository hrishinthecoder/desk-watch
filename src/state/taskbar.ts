// What the taskbar button (progress) and the tray icon (tooltip) show while a session runs (Stage I3), so the time left
// is visible with the window minimised and the mini timer closed. Pure, unit-tested in tests/i3.test.ts.
import { alarmText } from '../session/accounting';
import { t } from '../../electron/i18n';

export type Taskbar = { frac: number; mode: 'normal' | 'paused' | 'error'; tip: string } | null; // null = nothing runs
type Session = { phase: string; practice: boolean; paused: boolean; alarm: string; focusedMs: number; goalMs: number; breakLeftMs: number };
const minutes = (ms: number) => Math.max(1, Math.ceil(ms / 60_000));

// brk: Focus mode's break between two pomodoros (no session runs then).
export function taskbarOf(s: Session, brk: { leftMs: number; over: boolean } | null): Taskbar {
  const bar = (frac: number, mode: 'normal' | 'paused' | 'error', text: string) =>
    ({ frac: Math.min(1, Math.max(0.01, Math.round(frac * 100) / 100)), mode, tip: `Desk Watch: ${text}` });
  const on = (s.phase === 'running' || s.phase === 'break') && !s.practice;
  if (!on) return brk ? bar(1, 'paused', brk.over ? t('Break is over') : t('Break, {min} min left', { min: minutes(brk.leftMs) })) : null;
  const done = s.focusedMs / Math.max(1, s.goalMs), min = minutes(s.goalMs - s.focusedMs);
  if (s.alarm) return bar(done, 'error', alarmText(s.alarm));
  if (s.paused) return bar(done, 'paused', t('Paused, {min} min left', { min }));
  if (s.phase === 'break') return bar(done, 'paused', t('Break, {min} min left', { min: minutes(s.breakLeftMs) }));
  return bar(done, 'normal', t('{min} min left', { min }));
}
