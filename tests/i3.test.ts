// Stage I3: taskbar time left, eye-rest reminder, exam date per subject.
import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { exportAll, importAll, listSubjects, MIGRATIONS, openDb, saveSubject, setSubjectExam } from '../electron/db';
import { createEyeRest, REST_MS } from '../src/state/eyerest';
import { taskbarOf } from '../src/state/taskbar';
import { examLine, nextExam } from '../src/state/todo';

const MIN = 60_000;
describe('taskbar', () => {
  const s = { phase: 'running', practice: false, paused: false, alarm: '', focusedMs: 10 * MIN, goalMs: 25 * MIN, breakLeftMs: 0 };
  it('shows the share done and the minutes left', () => {
    expect(taskbarOf(s, null)).toEqual({ frac: 0.4, mode: 'normal', tip: 'Desk Watch: 15 min left' });
    expect(taskbarOf({ ...s, focusedMs: 0 }, null)).toMatchObject({ frac: 0.01, tip: 'Desk Watch: 25 min left' });
    expect(taskbarOf({ ...s, focusedMs: 24.5 * MIN }, null)?.tip).toBe('Desk Watch: 1 min left');
  });
  it('says when it is paused, on a break or ringing', () => {
    expect(taskbarOf({ ...s, phase: 'break', paused: true, breakLeftMs: Infinity }, null)).toMatchObject({ mode: 'paused', tip: 'Desk Watch: Paused, 15 min left' });
    expect(taskbarOf({ ...s, phase: 'break', breakLeftMs: 3 * MIN }, null)).toMatchObject({ mode: 'paused', tip: 'Desk Watch: Break, 3 min left' });
    expect(taskbarOf({ ...s, alarm: 'Phone' }, null)).toMatchObject({ mode: 'error', tip: 'Desk Watch: Phone' });
  });
  it('nothing without a session or in practice, but Focus mode\'s break between pomodoros counts', () => {
    expect(taskbarOf({ ...s, phase: 'setup' }, null)).toBe(null);
    expect(taskbarOf({ ...s, practice: true }, null)).toBe(null);
    expect(taskbarOf({ ...s, phase: 'done' }, { leftMs: 4.2 * MIN, over: false })).toEqual({ frac: 1, mode: 'paused', tip: 'Desk Watch: Break, 5 min left' });
    expect(taskbarOf({ ...s, phase: 'done' }, { leftMs: -1, over: true })?.tip).toBe('Desk Watch: Break is over');
  });
});

describe('eye rest', () => {
  const FAR = 60 * MIN;
  it('starts after 20 minutes, lasts 20 seconds, then counts again', () => {
    const e = createEyeRest();
    expect(e.step(0, 20, true, FAR).event).toBe(null);
    expect(e.step(20 * MIN - 1, 20, true, FAR).event).toBe(null);
    expect(e.step(20 * MIN, 20, true, FAR)).toEqual({ leftMs: REST_MS, mayLookAway: true, event: 'start' });
    expect(e.step(20 * MIN + 5000, 20, true, FAR)).toEqual({ leftMs: 15_000, mayLookAway: true, event: null });
    const end = 20 * MIN + REST_MS;
    expect(e.step(end, 20, true, FAR)).toEqual({ leftMs: 0, mayLookAway: true, event: 'end' });
    expect(e.step(end + 9000, 20, true, FAR)).toEqual({ leftMs: 0, mayLookAway: true, event: null }); // time to look back
    expect(e.step(end + 10_000, 20, true, FAR).mayLookAway).toBe(false);
    expect(e.step(end + 20 * MIN, 20, true, FAR).event).toBe('start');
  });
  it('off = never; a break or being away starts the count again', () => {
    const e = createEyeRest();
    e.step(0, 0, true, FAR);
    expect(e.step(90 * MIN, 0, true, FAR)).toEqual({ leftMs: 0, mayLookAway: false, event: null });
    e.step(100 * MIN, 20, true, FAR);
    e.step(119 * MIN, 20, false, FAR); // break
    expect(e.step(121 * MIN, 20, true, FAR).event).toBe(null);
    expect(e.step(141 * MIN, 20, true, FAR).event).toBe('start');
  });
  it('a break in the middle of a rest ends it without the end sound', () => {
    const e = createEyeRest();
    e.step(0, 20, true, FAR); e.step(20 * MIN, 20, true, FAR);
    expect(e.step(20 * MIN + 1000, 20, false, FAR)).toEqual({ leftMs: 0, mayLookAway: false, event: null });
  });
  it('not in the last 2 minutes; Skip stops it and counts again', () => {
    const e = createEyeRest();
    e.step(0, 20, true, FAR);
    expect(e.step(23.5 * MIN, 20, true, 1.5 * MIN).event).toBe(null);
    expect(e.step(24 * MIN, 20, true, FAR).event).toBe('start');
    e.skip(24 * MIN + 2000);
    expect(e.step(24 * MIN + 3000, 20, true, FAR)).toEqual({ leftMs: 0, mayLookAway: false, event: null });
    expect(e.step(44 * MIN + 2000, 20, true, FAR).event).toBe('start');
  });
});

describe('exam date', () => {
  it('in words, also over a month end and a clock change', () => {
    expect(examLine('2026-12-18', '2026-12-18')).toBe('Exam today');
    expect(examLine('2026-12-19', '2026-12-18')).toBe('Exam tomorrow');
    expect(examLine('2027-01-07', '2026-12-18')).toBe('Exam in 20 days');
    expect(examLine('2026-04-01', '2026-03-01')).toBe('Exam in 31 days');
    expect(examLine('2026-12-17', '2026-12-18')).toBe(null);
    expect(examLine(null, '2026-12-18')).toBe(null);
  });
  it('the next exam is the soonest one that has not passed', () => {
    const s = (id: number, exam: string | null) => ({ id, name: `s${id}`, sort: id, exam });
    expect(nextExam([s(1, null), s(2, '2026-12-01'), s(3, '2027-02-01'), s(4, '2026-12-30')], '2026-12-18')?.id).toBe(4);
    expect(nextExam([s(1, null), s(2, '2026-12-01')], '2026-12-18')).toBe(null);
  });
  it('migration 8: subjects stay, a backup first; the date survives export and import; an older file has none', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'dw-i3-')), 'x.db');
    const v7 = openDb(file, MIGRATIONS.slice(0, 7));
    v7.prepare("INSERT INTO subjects (name, sort) VALUES ('Physics', 1)").run();
    v7.close();
    const db = openDb(file);
    expect(existsSync(`${file}.bak-v7`)).toBe(true);
    expect(listSubjects(db)).toEqual([{ id: 1, name: 'Physics', sort: 1, exam: null }]);
    setSubjectExam(db, 1, '2027-02-14');
    expect(saveSubject(db, 'Physics 2', 1)).toBe(null); // a new name keeps the date
    const again = openDb(':memory:');
    importAll(again, exportAll(db));
    expect(listSubjects(again)).toEqual([{ id: 1, name: 'Physics 2', sort: 1, exam: '2027-02-14' }]);
    setSubjectExam(db, 1, null);
    expect(listSubjects(db)[0].exam).toBe(null);
    importAll(again, { app: 'desk-watch', schema: 7, tables: { subjects: [{ id: 2, name: 'Old', sort: 1 }] } });
    expect(listSubjects(again)).toEqual([{ id: 2, name: 'Old', sort: 1, exam: null }]);
    db.close();
  });
});
