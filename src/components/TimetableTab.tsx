import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  clampStartPeriod,
  CTU_PERIODS,
  DAY_LABELS,
  getTodayVnDay,
  hasScheduleConflict,
  moveTimetableSession,
  TIMETABLE_COLOR_MAP,
  type TimetableSession,
} from '../lib/timetable';
import { TimetableEditSheet } from './TimetableEditSheet';

interface TimetableTabProps {
  sessions: TimetableSession[];
  setSessions: (v: TimetableSession[]) => void;
  isDark: boolean;
}

const ROW_HEIGHT = 52; // px per period (10 periods = 520px)
const LONG_PRESS_MS = 220;
const MOVE_CANCEL_THRESHOLD = 14;

interface DragState {
  session: TimetableSession;
  hoverDay: 2 | 3 | 4 | 5 | 6 | 7 | 8;
  hoverStartPeriod: number;
  hasConflict: boolean;
  pointerX: number;
  pointerY: number;
}

/**
 * Lấy danh sách ngày dương lịch (Thứ 2 -> Chủ nhật) của tuần lệch `weekOffset` so với tuần hiện tại
 */
function getWeekDates(weekOffset: number): {
  datesByDay: Record<2 | 3 | 4 | 5 | 6 | 7 | 8, Date>;
  monthYearLabel: string;
  rangeLabel: string;
} {
  const now = new Date();
  const jsDay = now.getDay(); // 0=CN, 1=T2..6=T7
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + diffToMonday + weekOffset * 7
  );

  const datesByDay = {} as Record<2 | 3 | 4 | 5 | 6 | 7 | 8, Date>;
  const days: (2 | 3 | 4 | 5 | 6 | 7 | 8)[] = [2, 3, 4, 5, 6, 7, 8];
  days.forEach((d, idx) => {
    datesByDay[d] = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + idx
    );
  });

  const sunday = datesByDay[8];
  const pad = (n: number) => String(n).padStart(2, '0');
  const rangeLabel = `${pad(monday.getDate())}/${pad(monday.getMonth() + 1)} – ${pad(
    sunday.getDate()
  )}/${pad(sunday.getMonth() + 1)}`;
  const monthYearLabel = `Tháng ${monday.getMonth() + 1}, ${monday.getFullYear()}`;

  return { datesByDay, monthYearLabel, rangeLabel };
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function TimetableTab({ sessions, setSessions, isDark }: TimetableTabProps) {
  const [showSunday, setShowSunday] = useState(() =>
    sessions.some((s) => s.dayOfWeek === 8)
  );
  const [weekOffset, setWeekOffset] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<TimetableSession | null>(null);
  const [initialSlot, setInitialSlot] = useState<{
    day: 2 | 3 | 4 | 5 | 6 | 7 | 8;
    period: number;
  }>({ day: 2, period: 1 });

  const [dragState, setDragState] = useState<DragState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const gridBodyRef = useRef<HTMLDivElement | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const pointerOriginRef = useRef<{
    x: number;
    y: number;
    session: TimetableSession;
    moved: boolean;
  } | null>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;

  const days: (2 | 3 | 4 | 5 | 6 | 7 | 8)[] = useMemo(
    () =>
      showSunday || sessions.some((s) => s.dayOfWeek === 8)
        ? [2, 3, 4, 5, 6, 7, 8]
        : [2, 3, 4, 5, 6, 7],
    [showSunday, sessions]
  );
  const daysRef = useRef(days);
  daysRef.current = days;

  const todayDate = useMemo(() => new Date(), []);
  const todayDay = getTodayVnDay(todayDate);
  const weekInfo = useMemo(() => getWeekDates(weekOffset), [weekOffset]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  const computeGridTarget = (
    clientX: number,
    clientY: number,
    periodCount: number
  ): { day: 2 | 3 | 4 | 5 | 6 | 7 | 8; startPeriod: number } | null => {
    const el = gridBodyRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const currentDays = daysRef.current;
    const relX = Math.max(0, Math.min(rect.width - 1, clientX - rect.left));
    const relY = Math.max(0, Math.min(rect.height - 1, clientY - rect.top));

    const colIdx = Math.min(
      currentDays.length - 1,
      Math.max(0, Math.floor((relX / rect.width) * currentDays.length))
    );
    // Offset vertically slightly upward by half a row so finger centers naturally on the top slot
    const rawPeriod = Math.floor(relY / ROW_HEIGHT) + 1;
    const clampedStart = clampStartPeriod(rawPeriod, periodCount);

    return { day: currentDays[colIdx], startPeriod: clampedStart };
  };

  // Global non-passive touch/pointer tracking while dragging so Android WebView NEVER cancels the drag!
  useEffect(() => {
    const handleGlobalMove = (clientX: number, clientY: number, prevent?: () => void) => {
      const origin = pointerOriginRef.current;
      const activeDrag = dragStateRef.current;

      if (!activeDrag) {
        if (!origin) return;
        const dx = Math.abs(clientX - origin.x);
        const dy = Math.abs(clientY - origin.y);
        if (dx > MOVE_CANCEL_THRESHOLD || dy > MOVE_CANCEL_THRESHOLD) {
          origin.moved = true;
          clearPressTimer();
        }
        return;
      }

      prevent?.();

      const target = computeGridTarget(
        clientX,
        clientY,
        activeDrag.session.periodCount
      );
      if (!target) return;

      const conflict = hasScheduleConflict(sessionsRef.current, {
        id: activeDrag.session.id,
        dayOfWeek: target.day,
        startPeriod: target.startPeriod,
        periodCount: activeDrag.session.periodCount,
      });

      const nextDrag: DragState = {
        session: activeDrag.session,
        hoverDay: target.day,
        hoverStartPeriod: target.startPeriod,
        hasConflict: Boolean(conflict),
        pointerX: clientX,
        pointerY: clientY,
      };
      dragStateRef.current = nextDrag;
      setDragState(nextDrag);
    };

    const handleGlobalEnd = (cancelled: boolean) => {
      clearPressTimer();
      const origin = pointerOriginRef.current;
      const activeDrag = dragStateRef.current;
      if (!origin && !activeDrag) return;

      pointerOriginRef.current = null;
      dragStateRef.current = null;
      setDragState(null);

      if (activeDrag) {
        if (!cancelled) {
          if (
            activeDrag.hoverDay !== activeDrag.session.dayOfWeek ||
            activeDrag.hoverStartPeriod !== activeDrag.session.startPeriod
          ) {
            const updated = moveTimetableSession(
              sessionsRef.current,
              activeDrag.session.id,
              activeDrag.hoverDay,
              activeDrag.hoverStartPeriod
            );
            if (updated) {
              setSessions(updated);
            } else {
              showToast('Không thể đặt vì trùng tiết với môn khác.');
            }
          }
        }
        return;
      }

      // Quick tap -> open edit sheet
      if (!cancelled && origin && !origin.moved) {
        setEditingSession(origin.session);
        setSheetOpen(true);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pointerOriginRef.current && !dragStateRef.current) return;
      const t = e.touches[0];
      if (!t) return;
      handleGlobalMove(t.clientX, t.clientY, () => {
        if (e.cancelable) e.preventDefault();
      });
    };

    const onTouchEnd = () => handleGlobalEnd(false);
    const onTouchCancel = () => handleGlobalEnd(true);

    const onMouseMove = (e: MouseEvent) => {
      if (!pointerOriginRef.current && !dragStateRef.current) return;
      handleGlobalMove(e.clientX, e.clientY);
    };
    const onMouseUp = () => handleGlobalEnd(false);

    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchCancel);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchCancel);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [setSessions]);

  const startPress = (clientX: number, clientY: number, session: TimetableSession) => {
    clearPressTimer();
    pointerOriginRef.current = {
      x: clientX,
      y: clientY,
      session,
      moved: false,
    };

    pressTimerRef.current = window.setTimeout(() => {
      const origin = pointerOriginRef.current;
      if (!origin || origin.moved) return;

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(20);
        } catch {
          // Ignore vibrate restrictions
        }
      }

      const initialDrag: DragState = {
        session: origin.session,
        hoverDay: origin.session.dayOfWeek,
        hoverStartPeriod: origin.session.startPeriod,
        hasConflict: false,
        pointerX: origin.x,
        pointerY: origin.y,
      };
      dragStateRef.current = initialDrag;
      setDragState(initialDrag);
    }, LONG_PRESS_MS);
  };

  const handleEmptyCellClick = (
    day: 2 | 3 | 4 | 5 | 6 | 7 | 8,
    period: number
  ) => {
    setEditingSession(null);
    setInitialSlot({ day, period });
    setSheetOpen(true);
  };

  const handleSaveSession = (saved: TimetableSession) => {
    const exists = sessions.some((s) => s.id === saved.id);
    if (exists) {
      setSessions(sessions.map((s) => (s.id === saved.id ? saved : s)));
    } else {
      setSessions([...sessions, saved]);
    }
    if (saved.dayOfWeek === 8) setShowSunday(true);
  };

  const handleDeleteSession = (id: string) => {
    setSessions(sessions.filter((s) => s.id !== id));
  };

  return (
    <div className="px-3 pt-4 pb-8 space-y-3">
      {/* Top Toolbar: Week date range + controls */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div>
          <div className="flex items-center gap-1.5">
            <h2 className="text-[15px] font-bold text-[var(--ink)] tabular-nums">
              {weekInfo.monthYearLabel}
            </h2>
            <span className="text-[11.5px] font-medium text-[var(--ink-secondary)] tabular-nums">
              ({weekInfo.rangeLabel})
            </span>
          </div>
          <p className="text-[11.5px] text-[var(--ink-secondary)]">
            {dragState
              ? `Đang kéo "${dragState.session.name}" (${dragState.session.periodCount} tiết) → ${DAY_LABELS[dragState.hoverDay].short} Tiết ${dragState.hoverStartPeriod}`
              : 'Chạm để sửa · Nhấn giữ thẻ để kéo đổi Thứ/Tiết'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingSession(null);
            setInitialSlot({
              day: todayDay === 8 && !showSunday ? 2 : todayDay,
              period: 1,
            });
            setSheetOpen(true);
          }}
          className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-bg)] px-3 py-1.5 text-[12px] font-semibold text-[var(--accent-ink)] active:scale-[0.97] shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm</span>
        </button>
      </div>

      {/* Week navigation & Sunday toggle bar */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-pill)] p-0.5">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            aria-label="Tuần trước"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--surface-elevated)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset(0)}
            className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
              weekOffset === 0
                ? 'bg-[var(--surface-elevated)] text-[var(--ink)] shadow-xs'
                : 'text-[var(--ink-secondary)]'
            }`}
          >
            Tuần này
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            aria-label="Tuần sau"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--surface-elevated)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowSunday((prev) => !prev)}
          className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
            showSunday
              ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
              : 'bg-[var(--surface-pill)] text-[var(--ink-secondary)]'
          }`}
        >
          Hiện CN
        </button>
      </div>

      {toast && (
        <div className="mx-1 rounded-xl bg-[var(--red-bg)] px-3 py-2 text-[12px] font-medium text-[var(--red-ink)]">
          {toast}
        </div>
      )}

      {/* Timetable Grid Container */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)]">
        {/* Day + Date Header Row */}
        <div
          className="grid border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]"
          style={{
            gridTemplateColumns: `36px repeat(${days.length}, minmax(0, 1fr))`,
          }}
        >
          <div className="flex items-center justify-center py-2 text-[10px] font-semibold text-[var(--ink-muted)]">
            Tiết
          </div>
          {days.map((d) => {
            const dateObj = weekInfo.datesByDay[d];
            const isToday = isSameCalendarDay(dateObj, todayDate);
            return (
              <div
                key={d}
                className="flex flex-col items-center justify-center py-1.5 border-l border-[var(--border-subtle)] tabular-nums"
              >
                <span
                  className={`text-[10.5px] font-semibold leading-none ${
                    isToday ? 'text-[var(--ink)]' : 'text-[var(--ink-secondary)]'
                  }`}
                >
                  {DAY_LABELS[d].short}
                </span>
                <span
                  className={`mt-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold leading-none ${
                    isToday
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {dateObj.getDate()}
                </span>
              </div>
            );
          })}
        </div>

        {/* Grid Body */}
        <div
          className="grid"
          style={{
            gridTemplateColumns: `36px minmax(0, 1fr)`,
          }}
        >
          {/* Left Period Axis (1..10) */}
          <div className="bg-[var(--surface-subtle)]">
            {CTU_PERIODS.map((slot) => (
              <div
                key={slot.period}
                style={{ height: `${ROW_HEIGHT}px` }}
                className={`flex flex-col items-center justify-center border-b border-[var(--border-subtle)] tabular-nums ${
                  slot.period === 5 ? 'border-b-[2px] border-b-[var(--border-input)]' : ''
                }`}
              >
                <span className="text-[12px] font-bold text-[var(--ink)] leading-none">
                  {slot.period}
                </span>
                <span className="mt-0.5 text-[9px] text-[var(--ink-muted)] leading-none">
                  {slot.start}
                </span>
              </div>
            ))}
          </div>

          {/* Interactive Day Columns + Floating Course Cards */}
          <div
            ref={gridBodyRef}
            className="relative"
            style={{ height: `${CTU_PERIODS.length * ROW_HEIGHT}px` }}
          >
            {/* Background clickable cells */}
            <div
              className="grid h-full"
              style={{
                gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))`,
              }}
            >
              {days.map((d) => (
                <div
                  key={d}
                  className="border-l border-[var(--border-subtle)]"
                >
                  {CTU_PERIODS.map((slot) => (
                    <button
                      key={slot.period}
                      type="button"
                      aria-label={`Thêm môn ${DAY_LABELS[d].full} tiết ${slot.period}`}
                      onClick={() => handleEmptyCellClick(d, slot.period)}
                      style={{ height: `${ROW_HEIGHT}px` }}
                      className={`block w-full border-b border-[var(--border-subtle)] hover:bg-[var(--surface-subtle)]/60 transition-colors ${
                        slot.period === 5
                          ? 'border-b-[2px] border-b-[var(--border-input)]'
                          : ''
                      }`}
                    />
                  ))}
                </div>
              ))}
            </div>

            {/* Drag Drop Ghost Preview */}
            {dragState && (() => {
              const colIndex = days.indexOf(dragState.hoverDay);
              if (colIndex === -1) return null;
              const colWidthPct = 100 / days.length;
              return (
                <div
                  className={`pointer-events-none absolute z-20 rounded-xl border-2 border-dashed transition-all duration-75 ${
                    dragState.hasConflict
                      ? 'border-[var(--red-strong)] bg-[var(--red-bg)]/75'
                      : 'border-[var(--green-ink)] bg-[var(--green-bg)]/75'
                  }`}
                  style={{
                    left: `calc(${colIndex * colWidthPct}% + 2px)`,
                    width: `calc(${colWidthPct}% - 4px)`,
                    top: `${(dragState.hoverStartPeriod - 1) * ROW_HEIGHT + 2}px`,
                    height: `${dragState.session.periodCount * ROW_HEIGHT - 4}px`,
                  }}
                />
              );
            })()}

            {/* Course Session Cards — touch-none on cards prevents Android WebView scroll-hijack */}
            {sessions.map((session) => {
              const colIndex = days.indexOf(session.dayOfWeek);
              if (colIndex === -1) return null;
              const colWidthPct = 100 / days.length;
              const palette = TIMETABLE_COLOR_MAP[session.color] ?? TIMETABLE_COLOR_MAP.blue;
              const isDraggingThis = dragState?.session.id === session.id;

              return (
                <div
                  key={session.id}
                  onTouchStart={(e) => {
                    const t = e.touches[0];
                    if (!t) return;
                    e.stopPropagation();
                    startPress(t.clientX, t.clientY, session);
                  }}
                  onMouseDown={(e) => {
                    if (e.button !== 0) return;
                    e.stopPropagation();
                    startPress(e.clientX, e.clientY, session);
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  style={{
                    left: `calc(${colIndex * colWidthPct}% + 2px)`,
                    width: `calc(${colWidthPct}% - 4px)`,
                    top: `${(session.startPeriod - 1) * ROW_HEIGHT + 2}px`,
                    height: `${session.periodCount * ROW_HEIGHT - 4}px`,
                    backgroundColor: isDark ? palette.darkBg : palette.lightBg,
                    color: isDark ? palette.darkText : palette.lightText,
                    borderColor: isDark ? palette.darkBorder : palette.lightBorder,
                  }}
                  className={`touch-none absolute z-10 overflow-hidden rounded-lg border px-1.5 py-1 flex flex-col justify-between cursor-grab select-none transition-opacity ${
                    isDraggingThis ? 'opacity-30' : 'active:brightness-95'
                  }`}
                >
                  <div className="min-h-0">
                    <div
                      className={`font-bold leading-[1.2] break-words ${
                        session.periodCount === 1
                          ? 'text-[9.5px] line-clamp-2'
                          : session.periodCount === 2
                            ? 'text-[10px] line-clamp-4'
                            : session.periodCount === 3
                              ? 'text-[10.5px] line-clamp-6'
                              : 'text-[11px]'
                      }`}
                    >
                      {session.shortName?.trim() || session.name}
                    </div>
                  </div>

                  <div className="mt-0.5 flex items-center justify-between gap-0.5">
                    {session.room && (
                      <span className="truncate text-[9.5px] font-semibold opacity-90 tabular-nums">
                        {session.room}
                      </span>
                    )}
                    {session.weekNote && (
                      <span
                        title={session.weekNote}
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: palette.swatch }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Floating pill following finger during drag */}
      {dragState && (() => {
        const palette =
          TIMETABLE_COLOR_MAP[dragState.session.color] ?? TIMETABLE_COLOR_MAP.blue;
        return (
          <div
            className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-xl border px-3 py-2 shadow-2xl"
            style={{
              left: `${dragState.pointerX}px`,
              top: `${Math.max(48, dragState.pointerY - 18)}px`,
              backgroundColor: isDark ? palette.darkBg : palette.lightBg,
              color: isDark ? palette.darkText : palette.lightText,
              borderColor: dragState.hasConflict
                ? 'var(--red-strong)'
                : palette.swatch,
            }}
          >
            <div className="text-[12px] font-bold leading-tight max-w-[180px] truncate">
              {dragState.session.name}
            </div>
            <div className="mt-0.5 text-[10.5px] font-semibold opacity-90 tabular-nums">
              {DAY_LABELS[dragState.hoverDay].short} · Tiết {dragState.hoverStartPeriod}
              {dragState.session.periodCount > 1
                ? `–${dragState.hoverStartPeriod + dragState.session.periodCount - 1}`
                : ''}{' '}
              ({dragState.session.periodCount} tiết)
              {dragState.hasConflict ? ' · Trùng lịch!' : ''}
            </div>
          </div>
        );
      })()}

      {/* Empty Hint */}
      {sessions.length === 0 && (
        <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--surface-subtle)] px-4 py-3 text-[12.5px] text-[var(--ink-secondary)]">
          <CalendarDays className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
          <span>
            Chạm vào bất kỳ ô trống nào trên lưới hoặc bấm <strong>Thêm</strong> để tạo
            thời khóa biểu. Dữ liệu sẽ tự đồng bộ ra Widget màn hình chính.
          </span>
        </div>
      )}

      {/* Edit / Add Sheet */}
      <TimetableEditSheet
        open={sheetOpen}
        editingSession={editingSession}
        initialDay={initialSlot.day}
        initialPeriod={initialSlot.period}
        allSessions={sessions}
        onClose={() => setSheetOpen(false)}
        onSave={handleSaveSession}
        onDelete={handleDeleteSession}
      />
    </div>
  );
}
