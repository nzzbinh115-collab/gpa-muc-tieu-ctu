export type TimetableColorId =
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'cyan'
  | 'orange'
  | 'slate';

export interface TimetableSession {
  id: string;
  code: string;
  name: string;
  shortName?: string; // Tên viết tắt tùy chọn để hiển thị gọn trên lưới TKB
  dayOfWeek: 2 | 3 | 4 | 5 | 6 | 7 | 8; // 2=T2 ... 7=T7, 8=CN
  startPeriod: number; // 1..10
  periodCount: number; // 1..(11 - startPeriod)
  room: string;
  weekNote: string; // Ghi chú đổi phòng theo cụm tuần (vd: Tuần 1-8: 204/C1, 9-15: TN)
  lecturer: string;
  color: TimetableColorId;
}

export interface PeriodTimeSlot {
  period: number;
  start: string;
  end: string;
  session: 'morning' | 'afternoon';
}

/**
 * Khung giờ chuẩn Đại học Cần Thơ: Sáng Tiết 1–5, Chiều Tiết 6–10
 */
export const CTU_PERIODS: readonly PeriodTimeSlot[] = [
  { period: 1, start: '07:00', end: '07:50', session: 'morning' },
  { period: 2, start: '07:50', end: '08:40', session: 'morning' },
  { period: 3, start: '08:50', end: '09:40', session: 'morning' },
  { period: 4, start: '09:40', end: '10:30', session: 'morning' },
  { period: 5, start: '10:40', end: '11:30', session: 'morning' },
  { period: 6, start: '13:30', end: '14:20', session: 'afternoon' },
  { period: 7, start: '14:20', end: '15:10', session: 'afternoon' },
  { period: 8, start: '15:20', end: '16:10', session: 'afternoon' },
  { period: 9, start: '16:10', end: '17:00', session: 'afternoon' },
  { period: 10, start: '17:00', end: '17:50', session: 'afternoon' },
] as const;

export const MAX_PERIOD = 10;

export const DAY_LABELS: Record<2 | 3 | 4 | 5 | 6 | 7 | 8, { short: string; full: string }> = {
  2: { short: 'T2', full: 'Thứ 2' },
  3: { short: 'T3', full: 'Thứ 3' },
  4: { short: 'T4', full: 'Thứ 4' },
  5: { short: 'T5', full: 'Thứ 5' },
  6: { short: 'T6', full: 'Thứ 6' },
  7: { short: 'T7', full: 'Thứ 7' },
  8: { short: 'CN', full: 'Chủ nhật' },
};

export interface TimetableColorStyle {
  id: TimetableColorId;
  label: string;
  swatch: string;
  lightBg: string;
  lightText: string;
  lightBorder: string;
  darkBg: string;
  darkText: string;
  darkBorder: string;
}

export const TIMETABLE_COLORS: readonly TimetableColorStyle[] = [
  {
    id: 'blue',
    label: 'Xanh dương',
    swatch: '#3B82F6',
    lightBg: '#EFF6FF',
    lightText: '#1D4ED8',
    lightBorder: '#BFDBFE',
    darkBg: '#172554',
    darkText: '#93C5FD',
    darkBorder: '#1E40AF',
  },
  {
    id: 'emerald',
    label: 'Xanh lá',
    swatch: '#10B981',
    lightBg: '#ECFDF5',
    lightText: '#047857',
    lightBorder: '#A7F3D0',
    darkBg: '#064E3B',
    darkText: '#6EE7B7',
    darkBorder: '#065F46',
  },
  {
    id: 'amber',
    label: 'Vàng',
    swatch: '#F59E0B',
    lightBg: '#FFFBEB',
    lightText: '#B45309',
    lightBorder: '#FDE68A',
    darkBg: '#451A03',
    darkText: '#FCD34D',
    darkBorder: '#78350F',
  },
  {
    id: 'rose',
    label: 'Hồng đỏ',
    swatch: '#F43F5E',
    lightBg: '#FFF1F2',
    lightText: '#BE123C',
    lightBorder: '#FECDD3',
    darkBg: '#4C0519',
    darkText: '#FDA4AF',
    darkBorder: '#881337',
  },
  {
    id: 'violet',
    label: 'Tím',
    swatch: '#8B5CF6',
    lightBg: '#F5F3FF',
    lightText: '#6D28D9',
    lightBorder: '#DDD6FE',
    darkBg: '#2E1065',
    darkText: '#C4B5FD',
    darkBorder: '#5B21B6',
  },
  {
    id: 'cyan',
    label: 'Xanh ngọc',
    swatch: '#06B6D4',
    lightBg: '#ECFEFF',
    lightText: '#0E7490',
    lightBorder: '#A5F3FC',
    darkBg: '#083344',
    darkText: '#67E8F9',
    darkBorder: '#155E75',
  },
  {
    id: 'orange',
    label: 'Cam',
    swatch: '#F97316',
    lightBg: '#FFF7ED',
    lightText: '#C2410C',
    lightBorder: '#FED7AA',
    darkBg: '#431407',
    darkText: '#FDBA74',
    darkBorder: '#9A3412',
  },
  {
    id: 'slate',
    label: 'Xám',
    swatch: '#64748B',
    lightBg: '#F1F5F9',
    lightText: '#334155',
    lightBorder: '#CBD5E1',
    darkBg: '#1E293B',
    darkText: '#CBD5E1',
    darkBorder: '#475569',
  },
] as const;

export const TIMETABLE_COLOR_MAP: Record<TimetableColorId, TimetableColorStyle> =
  TIMETABLE_COLORS.reduce(
    (acc, c) => {
      acc[c.id] = c;
      return acc;
    },
    {} as Record<TimetableColorId, TimetableColorStyle>
  );

export function formatPeriodTimeRange(startPeriod: number, periodCount: number): string {
  const endPeriod = Math.min(MAX_PERIOD, startPeriod + periodCount - 1);
  const startSlot = CTU_PERIODS[startPeriod - 1];
  const endSlot = CTU_PERIODS[endPeriod - 1];
  if (!startSlot || !endSlot) return '';
  return `${startSlot.start}–${endSlot.end}`;
}

export function clampStartPeriod(startPeriod: number, periodCount: number): number {
  const maxStart = Math.max(1, MAX_PERIOD - Math.max(1, periodCount) + 1);
  return Math.max(1, Math.min(maxStart, Math.round(startPeriod)));
}

/**
 * Kiểm tra buổi học mới/đang kéo có trùng tiết với buổi học khác không
 */
export function hasScheduleConflict(
  sessions: TimetableSession[],
  candidate: {
    id?: string;
    dayOfWeek: number;
    startPeriod: number;
    periodCount: number;
  }
): TimetableSession | null {
  const candStart = candidate.startPeriod;
  const candEnd = candidate.startPeriod + candidate.periodCount - 1;

  for (const s of sessions) {
    if (candidate.id && s.id === candidate.id) continue;
    if (s.dayOfWeek !== candidate.dayOfWeek) continue;
    const sStart = s.startPeriod;
    const sEnd = s.startPeriod + s.periodCount - 1;
    if (candStart <= sEnd && candEnd >= sStart) {
      return s;
    }
  }
  return null;
}

/**
 * Di chuyển buổi học sang Thứ / Tiết mới nhưng GIỮ NGUYÊN số tiết (periodCount).
 * Trả về danh sách mới nếu hợp lệ (không trùng), hoặc null nếu bị trùng lịch.
 */
export function moveTimetableSession(
  sessions: TimetableSession[],
  sessionId: string,
  targetDay: 2 | 3 | 4 | 5 | 6 | 7 | 8,
  rawTargetStartPeriod: number
): TimetableSession[] | null {
  const target = sessions.find((s) => s.id === sessionId);
  if (!target) return null;

  const clampedStart = clampStartPeriod(rawTargetStartPeriod, target.periodCount);
  const conflict = hasScheduleConflict(sessions, {
    id: target.id,
    dayOfWeek: targetDay,
    startPeriod: clampedStart,
    periodCount: target.periodCount,
  });

  if (conflict) return null;

  return sessions.map((s) =>
    s.id === sessionId
      ? { ...s, dayOfWeek: targetDay, startPeriod: clampedStart }
      : s
  );
}

/**
 * Chuyển JS Date.getDay() (0=CN, 1=T2..6=T7) sang hệ Thứ VN (2=T2..7=T7, 8=CN)
 */
export function getTodayVnDay(date = new Date()): 2 | 3 | 4 | 5 | 6 | 7 | 8 {
  const d = date.getDay();
  return d === 0 ? 8 : ((d + 1) as 2 | 3 | 4 | 5 | 6 | 7);
}
