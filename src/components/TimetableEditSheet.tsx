import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Search, Trash2, X } from 'lucide-react';
import {
  DAY_LABELS,
  formatPeriodTimeRange,
  hasScheduleConflict,
  MAX_PERIOD,
  TIMETABLE_COLORS,
  type TimetableColorId,
  type TimetableSession,
} from '../lib/timetable';
import { searchCurriculum, type CurriculumCourse } from '../data/vlktCurriculum';

interface TimetableEditSheetProps {
  open: boolean;
  editingSession: TimetableSession | null;
  initialDay: 2 | 3 | 4 | 5 | 6 | 7 | 8;
  initialPeriod: number;
  allSessions: TimetableSession[];
  onClose: () => void;
  onSave: (session: TimetableSession) => void;
  onDelete?: (id: string) => void;
}

const ALL_DAYS: (2 | 3 | 4 | 5 | 6 | 7 | 8)[] = [2, 3, 4, 5, 6, 7, 8];

export function TimetableEditSheet({
  open,
  editingSession,
  initialDay,
  initialPeriod,
  allSessions,
  onClose,
  onSave,
  onDelete,
}: TimetableEditSheetProps) {
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [code, setCode] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState<2 | 3 | 4 | 5 | 6 | 7 | 8>(2);
  const [startPeriod, setStartPeriod] = useState(1);
  const [periodCount, setPeriodCount] = useState(3);
  const [room, setRoom] = useState('');
  const [weekNote, setWeekNote] = useState('');
  const [lecturer, setLecturer] = useState('');
  const [color, setColor] = useState<TimetableColorId>('blue');
  const [searchFocused, setSearchFocused] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingSession) {
      setName(editingSession.name);
      setShortName(editingSession.shortName ?? '');
      setCode(editingSession.code);
      setDayOfWeek(editingSession.dayOfWeek);
      setStartPeriod(editingSession.startPeriod);
      setPeriodCount(editingSession.periodCount);
      setRoom(editingSession.room);
      setWeekNote(editingSession.weekNote);
      setLecturer(editingSession.lecturer);
      setColor(editingSession.color);
    } else {
      setName('');
      setShortName('');
      setCode('');
      setDayOfWeek(initialDay);
      setStartPeriod(initialPeriod);
      const defaultDur = Math.min(3, MAX_PERIOD - initialPeriod + 1);
      setPeriodCount(Math.max(1, defaultDur));
      setRoom('');
      setWeekNote('');
      setLecturer('');
      const usedColors = allSessions.length;
      setColor(TIMETABLE_COLORS[usedColors % TIMETABLE_COLORS.length].id);
    }
    setError('');
    setSearchFocused(false);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, editingSession, initialDay, initialPeriod, allSessions.length, onClose]);

  const suggestions = useMemo(() => {
    const q = name.trim() || code.trim();
    return searchCurriculum(q, 6);
  }, [name, code]);

  if (!open) return null;

  const maxDuration = MAX_PERIOD - startPeriod + 1;
  const safePeriodCount = Math.min(periodCount, maxDuration);

  const conflict = hasScheduleConflict(allSessions, {
    id: editingSession?.id,
    dayOfWeek,
    startPeriod,
    periodCount: safePeriodCount,
  });

  const handlePickSuggestion = (course: CurriculumCourse) => {
    setCode(course.code);
    setName(course.name);
    setSearchFocused(false);
    setError('');
  };

  const handleSave = () => {
    if (!name.trim()) {
      setError('Vui lòng nhập tên môn học.');
      return;
    }
    if (conflict) {
      setError(
        `Trùng lịch với "${conflict.name}" (Tiết ${conflict.startPeriod}–${
          conflict.startPeriod + conflict.periodCount - 1
        }).`
      );
      return;
    }

    onSave({
      id: editingSession?.id ?? `tkb-${Date.now()}`,
      code: code.trim().toUpperCase(),
      name: name.trim(),
      ...(shortName.trim() ? { shortName: shortName.trim() } : {}),
      dayOfWeek,
      startPeriod,
      periodCount: safePeriodCount,
      room: room.trim(),
      weekNote: weekNote.trim(),
      lecturer: lecturer.trim(),
      color,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 transition-opacity duration-200 sm:items-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={editingSession ? 'Chỉnh sửa buổi học' : 'Thêm buổi học'}
    >
      <div
        className="safe-bottom w-full max-w-[440px] max-h-[88dvh] flex flex-col rounded-t-2xl bg-[var(--surface)] px-5 pt-4 pb-5 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-input)] sm:hidden shrink-0" />

        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)] shrink-0">
          <div>
            <h2 className="text-[16.5px] font-bold tracking-[-0.02em] text-[var(--ink)]">
              {editingSession ? 'Chỉnh sửa buổi học' : 'Thêm buổi học'}
            </h2>
            <p className="text-[12px] text-[var(--ink-secondary)] tabular-nums mt-0.5">
              {DAY_LABELS[dayOfWeek].full} · Tiết {startPeriod}
              {safePeriodCount > 1 ? `–${startPeriod + safePeriodCount - 1}` : ''} (
              {formatPeriodTimeRange(startPeriod, safePeriodCount)})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)] active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto space-y-3.5 pr-0.5">
          {/* Course Name + Autocomplete */}
          <div className="relative">
            <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Tên môn học (gõ để tìm trong CTĐT hoặc nhập tự do)
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={name}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                onChange={(e) => {
                  setName(e.target.value);
                  setSearchFocused(true);
                  setError('');
                }}
                placeholder="Vd: Cơ học lượng tử ứng dụng, TN088E..."
                className="w-full rounded-xl bg-[var(--surface-subtle)] py-2.5 pl-8 pr-3 text-[13.5px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
              />
            </div>

            {searchFocused && suggestions.length > 0 && (
              <div className="mt-1.5 max-h-44 overflow-y-auto rounded-xl border border-[var(--border-input)] bg-[var(--surface-elevated)] shadow-lg divide-y divide-[var(--border-subtle)]">
                {suggestions.map((c, idx) => (
                  <button
                    key={`${c.code}-${idx}`}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handlePickSuggestion(c);
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[var(--surface-subtle)]"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-bold text-[var(--ink-strong)] tabular-nums">
                        {c.code}
                      </span>
                      <div className="truncate text-[13px] font-medium text-[var(--ink)]">
                        {c.name}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11.5px] text-[var(--ink-secondary)] tabular-nums">
                      {c.credits} TC
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Optional Short Display Name */}
          <div>
            <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Tên ngắn hiển thị trên lưới (tùy chọn)
            </label>
            <input
              type="text"
              value={shortName}
              onChange={(e) => setShortName(e.target.value)}
              placeholder="Để trống sẽ hiện tên đầy đủ (vd: LS Đảng)"
              className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
            />
          </div>

          {/* Code & Room */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                Mã học phần
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="TN088E"
                className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13.5px] font-medium text-[var(--ink)] uppercase placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                Phòng học
              </label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Vd: 204/C1"
                className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13.5px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
              />
            </div>
          </div>

          {/* Week / Room change note */}
          <div>
            <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Ghi chú tuần / đổi phòng (tùy chọn)
            </label>
            <input
              type="text"
              value={weekNote}
              onChange={(e) => setWeekNote(e.target.value)}
              placeholder="Vd: Tuần 1–8: 204/C1 · Tuần 9–15: Phòng TN"
              className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
            />
          </div>

          {/* Day selector */}
          <div>
            <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Thứ trong tuần
            </label>
            <div className="grid grid-cols-7 gap-1">
              {ALL_DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDayOfWeek(d);
                    setError('');
                  }}
                  className={`rounded-xl py-2 text-[12.5px] font-semibold transition-colors ${
                    dayOfWeek === d
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                      : 'bg-[var(--surface-subtle)] text-[var(--ink-strong)]'
                  }`}
                >
                  {DAY_LABELS[d].short}
                </button>
              ))}
            </div>
          </div>

          {/* Start Period & Duration */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                Tiết bắt đầu (1–10)
              </label>
              <select
                value={startPeriod}
                onChange={(e) => {
                  const nextStart = Number(e.target.value);
                  setStartPeriod(nextStart);
                  setPeriodCount((prev) =>
                    Math.min(prev, MAX_PERIOD - nextStart + 1)
                  );
                  setError('');
                }}
                className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13.5px] font-semibold text-[var(--ink)] tabular-nums outline-none"
              >
                {Array.from({ length: MAX_PERIOD }, (_, i) => i + 1).map((p) => (
                  <option key={p} value={p}>
                    Tiết {p} ({p <= 5 ? 'Sáng' : 'Chiều'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                Số tiết của buổi
              </label>
              <select
                value={safePeriodCount}
                onChange={(e) => {
                  setPeriodCount(Number(e.target.value));
                  setError('');
                }}
                className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13.5px] font-semibold text-[var(--ink)] tabular-nums outline-none"
              >
                {Array.from(
                  { length: Math.min(5, maxDuration) },
                  (_, i) => i + 1
                ).map((cnt) => (
                  <option key={cnt} value={cnt}>
                    {cnt} tiết
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Lecturer */}
          <div>
            <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
              Giảng viên (tùy chọn)
            </label>
            <input
              type="text"
              value={lecturer}
              onChange={(e) => setLecturer(e.target.value)}
              placeholder="Vd: Thầy Nguyễn Văn A"
              className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
            />
          </div>

          {/* Color picker */}
          <div>
            <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1.5">
              Màu hiển thị
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {TIMETABLE_COLORS.map((c) => {
                const selected = color === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    onClick={() => setColor(c.id)}
                    className={`h-7 w-7 rounded-full transition-transform ${
                      selected
                        ? 'scale-110 ring-2 ring-offset-2 ring-[var(--ink)] ring-offset-[var(--surface)]'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.swatch }}
                  />
                );
              })}
            </div>
          </div>

          {(error || conflict) && (
            <div className="flex items-start gap-2 rounded-xl bg-[var(--red-bg)] px-3 py-2 text-[12px] text-[var(--red-ink)]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                {error ||
                  `Trùng lịch với "${conflict?.name}" (Tiết ${conflict?.startPeriod}–${
                    (conflict?.startPeriod ?? 1) + (conflict?.periodCount ?? 1) - 1
                  }).`}
              </span>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-hairline)] shrink-0">
          {editingSession && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete(editingSession.id);
                onClose();
              }}
              className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-[12.5px] font-medium text-[var(--red-strong)] hover:bg-[var(--red-bg)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa buổi</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-3.5 py-2 text-[13px] font-medium text-[var(--ink-secondary)]"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-xl bg-[var(--accent-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--accent-ink)] active:scale-[0.98]"
            >
              {editingSession ? 'Lưu thay đổi' : 'Thêm buổi'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
