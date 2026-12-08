import { useEffect, useRef } from 'react';
import { CalendarClock, MapPin, NotebookText, Pencil, User, X } from 'lucide-react';
import {
  DAY_LABELS,
  formatPeriodTimeRange,
  TIMETABLE_COLOR_MAP,
  type TimetableSession,
} from '../lib/timetable';

interface TimetableDetailSheetProps {
  session: TimetableSession | null;
  currentStudyWeek: number | null;
  onClose: () => void;
  onEdit: (session: TimetableSession) => void;
}

export function TimetableDetailSheet({
  session,
  currentStudyWeek,
  onClose,
  onEdit,
}: TimetableDetailSheetProps) {
  const openedAtRef = useRef<number>(0);

  useEffect(() => {
    if (!session) return;
    openedAtRef.current = Date.now();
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
  }, [session, onClose]);

  if (!session) return null;

  const handleBackdropClick = () => {
    // Chống ghost-click từ Android WebView ngay sau touchend
    if (Date.now() - openedAtRef.current < 280) return;
    onClose();
  };

  const palette = TIMETABLE_COLOR_MAP[session.color] ?? TIMETABLE_COLOR_MAP.blue;
  const endPeriod = session.startPeriod + session.periodCount - 1;
  const periodLabel =
    session.periodCount === 1
      ? `Tiết ${session.startPeriod}`
      : `Tiết ${session.startPeriod}–${endPeriod}`;
  const timeRange = formatPeriodTimeRange(session.startPeriod, session.periodCount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 transition-opacity duration-200 sm:items-center"
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết buổi học"
    >
      <div
        className="safe-bottom w-full max-w-[440px] rounded-t-2xl bg-[var(--surface)] px-5 pt-4 pb-5 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-input)] sm:hidden" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: palette.swatch }}
              />
              {session.code && (
                <span className="rounded bg-[var(--surface-pill)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--ink-strong)] tabular-nums">
                  {session.code}
                </span>
              )}
              {currentStudyWeek !== null && currentStudyWeek >= 1 && (
                <span className="rounded bg-[var(--surface-pill)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)] tabular-nums">
                  Tuần {currentStudyWeek}
                </span>
              )}
            </div>
            <h2 className="mt-1.5 text-[16.5px] font-bold tracking-[-0.015em] text-[var(--ink)] leading-snug">
              {session.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)] active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Info rows */}
        <div className="mt-4 space-y-3 text-[13.5px]">
          <div className="flex items-center gap-3 text-[var(--ink)] tabular-nums">
            <CalendarClock className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
            <span>
              <strong className="font-semibold">
                {DAY_LABELS[session.dayOfWeek].full}
              </strong>{' '}
              · {periodLabel} ({timeRange})
            </span>
          </div>

          {session.room && (
            <div className="flex items-center gap-3 text-[var(--ink)]">
              <MapPin className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
              <span>
                Phòng: <strong className="font-semibold">{session.room}</strong>
              </span>
            </div>
          )}

          {session.lecturer && (
            <div className="flex items-center gap-3 text-[var(--ink)]">
              <User className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
              <span>Giảng viên: {session.lecturer}</span>
            </div>
          )}

          {session.weekNote && (
            <div className="rounded-xl bg-[var(--amber-bg)] px-3.5 py-3 text-[13px] text-[var(--amber-ink)]">
              <div className="flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.02em] mb-1">
                <NotebookText className="h-3.5 w-3.5" />
                <span>Ghi chú tuần / đổi phòng</span>
              </div>
              <p className="leading-relaxed">{session.weekNote}</p>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-5 grid grid-cols-[auto_1fr] gap-2 pt-3 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[var(--surface-pill)] px-4 py-2.5 text-[13px] font-semibold text-[var(--ink-secondary)] active:scale-[0.98]"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit(session);
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-bg)] px-4 py-2.5 text-[13px] font-semibold text-[var(--accent-ink)] active:scale-[0.98]"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Chỉnh sửa buổi học</span>
          </button>
        </div>
      </div>
    </div>
  );
}
