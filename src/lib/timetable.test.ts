import { describe, it, expect } from 'vitest';
import {
  clampStartPeriod,
  formatPeriodTimeRange,
  getExamDaysRemaining,
  getStudyWeekNumber,
  hasScheduleConflict,
  moveTimetableSession,
  type TimetableSession,
} from './timetable';

const SAMPLE_SESSIONS: TimetableSession[] = [
  {
    id: 's1',
    code: 'TN088E',
    name: 'Cơ học lượng tử ứng dụng',
    dayOfWeek: 2,
    startPeriod: 1,
    periodCount: 3,
    room: '204/C1',
    weekNote: 'Tuần 1-8: 204/C1 · Tuần 9-15: 302/C1',
    lecturer: 'Thầy A',
    color: 'blue',
  },
  {
    id: 's2',
    code: 'TN261',
    name: 'Điện từ học',
    dayOfWeek: 4,
    startPeriod: 6,
    periodCount: 3,
    room: '105/B1',
    weekNote: '',
    lecturer: 'Cô B',
    color: 'emerald',
  },
];

describe('CTU Timetable logic', () => {
  it('formats CTU period time ranges accurately across 1–10 (including period 4 at 09:50)', () => {
    expect(formatPeriodTimeRange(1, 3)).toBe('07:00–09:40');
    expect(formatPeriodTimeRange(4, 2)).toBe('09:50–11:30');
    expect(formatPeriodTimeRange(6, 3)).toBe('13:30–16:10');
    expect(formatPeriodTimeRange(8, 3)).toBe('15:20–17:50');
  });

  it('calculates study week number (1..15) from semester start date', () => {
    expect(getStudyWeekNumber(new Date(2027, 0, 4), '2027-01-04')).toBe(1);
    expect(getStudyWeekNumber(new Date(2027, 0, 18), '2027-01-04')).toBe(3);
    expect(getStudyWeekNumber(new Date(2026, 11, 28), '2027-01-04')).toBe(0);
    expect(getStudyWeekNumber(new Date(2027, 0, 4), '')).toBeNull();
  });

  it('computes exam countdown days accurately', () => {
    const today = new Date(2026, 11, 8, 18, 0);
    expect(getExamDaysRemaining('2026-12-08', today)).toBe(0);
    expect(getExamDaysRemaining('2026-12-11', today)).toBe(3);
    expect(getExamDaysRemaining('2026-12-07', today)).toBe(-1);
  });

  it('clamps start period so duration never exceeds period 10', () => {
    expect(clampStartPeriod(9, 3)).toBe(8); // 8, 9, 10
    expect(clampStartPeriod(0, 2)).toBe(1);
    expect(clampStartPeriod(10, 1)).toBe(10);
  });

  it('preserves periodCount when moving a session to a free slot', () => {
    const moved = moveTimetableSession(SAMPLE_SESSIONS, 's1', 3, 7);
    expect(moved).not.toBeNull();
    const s1 = moved?.find((s) => s.id === 's1');
    expect(s1?.dayOfWeek).toBe(3);
    expect(s1?.startPeriod).toBe(7);
    expect(s1?.periodCount).toBe(3); // preserved!
  });

  it('rejects moving a session onto an occupied slot', () => {
    const conflict = hasScheduleConflict(SAMPLE_SESSIONS, {
      id: 's1',
      dayOfWeek: 4,
      startPeriod: 5,
      periodCount: 3, // 5, 6, 7 overlaps with s2 (6, 7, 8)
    });
    expect(conflict?.id).toBe('s2');
    expect(moveTimetableSession(SAMPLE_SESSIONS, 's1', 4, 5)).toBeNull();
  });
});
