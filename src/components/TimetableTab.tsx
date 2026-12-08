import { useRef, useState } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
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
const LONG_PRESS_MS = 300;
const MOVE_CANCEL_THRESHOLD = 8;

interface DragState {
  session: TimetableSession;
  hoverDay: 2 | 3 | 4 | 5 | 6 | 7 | 8;
  hoverStartPeriod: number;
  hasConflict: boolean;
}

export function TimetableTab({ sessions, setSessions, isDark }: TimetableTabProps) {
  const [showSunday, setShowSunday] = useState(() =>
    sessions.some((s) => s.dayOfWeek === 8)
  );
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
    pointerId: number;
    targetEl: HTMLElement;
    moved: boolean;
  } | null>(null);
  const dragStateRef = useRef<DragState | null>(null);

  const days: (2 | 3 | 4 | 5 | 6 | 7 | 8)[] =
    showSunday || sessions.some((s) => s.dayOfWeek === 8)
      ? [2, 3, 4, 5, 6, 7, 8]
      : [2, 3, 4, 5, 6, 7];

  const todayDay = getTodayVnDay();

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

    const relX = Math.max(0, Math.min(rect.width - 1, clientX - rect.left));
    const relY = Math.max(0, Math.min(rect.height - 1, clientY - rect.top));

    const colIdx = Math.min(
      days.length - 1,
      Math.max(0, Math.floor((relX / rect.width) * days.length))
    );
    const rawPeriod = Math.floor(relY / ROW_HEIGHT) + 1;
    const clampedStart = clampStartPeriod(rawPeriod, periodCount);

    return { day: days[colIdx], startPeriod: clampedStart };
  };

  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    session: TimetableSession
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();

    clearPressTimer();
    const targetEl = e.currentTarget;
    pointerOriginRef.current = {
      x: e.clientX,
      y: e.clientY,
      session,
      pointerId: e.pointerId,
      targetEl,
      moved: false,
    };

    pressTimerRef.current = window.setTimeout(() => {
      const origin = pointerOriginRef.current;
      if (!origin || origin.moved) return;

      try {
        origin.targetEl.setPointerCapture(origin.pointerId);
      } catch {
        // Ignore if capture unsupported
      }
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(18);
        } catch {
          // Ignore vibrate restrictions
        }
      }

      const initialDrag: DragState = {
        session: origin.session,
        hoverDay: origin.session.dayOfWeek,
        hoverStartPeriod: origin.session.startPeriod,
        hasConflict: false,
      };
      dragStateRef.current = initialDrag;
      setDragState(initialDrag);
    }, LONG_PRESS_MS);
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = pointerOriginRef.current;
    if (!origin) return;

    const activeDrag = dragStateRef.current;
    if (!activeDrag) {
      const dx = Math.abs(e.clientX - origin.x);
      const dy = Math.abs(e.clientY - origin.y);
      if (dx > MOVE_CANCEL_THRESHOLD || dy > MOVE_CANCEL_THRESHOLD) {
        origin.moved = true;
        clearPressTimer();
      }
      return;
    }

    e.preventDefault();
    const target = computeGridTarget(
      e.clientX,
      e.clientY,
      activeDrag.session.periodCount
    );
    if (!target) return;

    if (
      target.day !== activeDrag.hoverDay ||
      target.startPeriod !== activeDrag.hoverStartPeriod
    ) {
      const conflict = hasScheduleConflict(sessions, {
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
      };
      dragStateRef.current = nextDrag;
      setDragState(nextDrag);
    }
  };

  const finishPointer = (cancelled: boolean) => {
    clearPressTimer();
    const origin = pointerOriginRef.current;
    const activeDrag = dragStateRef.current;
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
            sessions,
            activeDrag.session.id,
            activeDrag.hoverDay,
            activeDrag.hoverStartPeriod
          );
          if (updated) {
            setSessions(updated);
          } else {
            showToast('Không thể chuyển vì trùng tiết với môn khác.');
          }
        }
      }
      return;
    }

    // Quick tap (no drag, no scroll movement) -> open edit sheet
    if (!cancelled && origin && !origin.moved) {
      setEditingSession(origin.session);
      setSheetOpen(true);
    }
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
      {/* Top Toolbar */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div>
          <h2 className="text-[15px] font-bold text-[var(--ink)]">
            Thời khóa biểu
          </h2>
          <p className="text-[11.5px] text-[var(--ink-secondary)]">
            Chạm để sửa · Nhấn giữ để kéo đổi tiết
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowSunday((prev) => !prev)}
            className={`rounded-full px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors ${
              showSunday
                ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                : 'bg-[var(--surface-pill)] text-[var(--ink-secondary)]'
            }`}
          >
            CN
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingSession(null);
              setInitialSlot({ day: todayDay === 8 && !showSunday ? 2 : todayDay, period: 1 });
              setSheetOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-bg)] px-3 py-1.5 text-[12px] font-semibold text-[var(--accent-ink)] active:scale-[0.97]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm buổi</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="mx-1 rounded-xl bg-[var(--red-bg)] px-3 py-2 text-[12px] font-medium text-[var(--red-ink)]">
          {toast}
        </div>
      )}

      {/* Timetable Grid Container */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)]">
        {/* Day Header Row */}
        <div
          className="grid border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]"
          style={{
            gridTemplateColumns: `36px repeat(${days.length}, minmax(0, 1fr))`,
          }}
        >
          <div className="flex items-center justify-center py-2 text-[10.5px] font-semibold text-[var(--ink-muted)]">
            Tiết
          </div>
          {days.map((d) => {
            const isToday = d === todayDay;
            return (
              <div
                key={d}
                className="flex items-center justify-center py-2 border-l border-[var(--border-subtle)]"
              >
                <span
                  className={`rounded-full px-2 py-0.5 text-[12px] font-bold tabular-nums ${
                    isToday
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                      : 'text-[var(--ink-strong)]'
                  }`}
                >
                  {DAY_LABELS[d].short}
                </span>
              </div>
            );
          })}
        </div>

        {/* Grid Body */}
        <div
          className={`grid ${dragState ? 'touch-none select-none' : ''}`}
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
                      ? 'border-[var(--red-strong)] bg-[var(--red-bg)]/70'
                      : 'border-[var(--green-ink)] bg-[var(--green-bg)]/70'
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

            {/* Course Session Cards */}
            {sessions.map((session) => {
              const colIndex = days.indexOf(session.dayOfWeek);
              if (colIndex === -1) return null;
              const colWidthPct = 100 / days.length;
              const palette = TIMETABLE_COLOR_MAP[session.color] ?? TIMETABLE_COLOR_MAP.blue;
              const isDraggingThis = dragState?.session.id === session.id;

              return (
                <div
                  key={session.id}
                  onPointerDown={(e) => handleCardPointerDown(e, session)}
                  onPointerMove={handleCardPointerMove}
                  onPointerUp={() => finishPointer(false)}
                  onPointerCancel={() => finishPointer(true)}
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
                  className={`absolute z-10 overflow-hidden rounded-lg border px-1.5 py-1 flex flex-col justify-between cursor-pointer select-none transition-shadow ${
                    isDraggingThis
                      ? 'z-30 opacity-60 scale-[1.03] shadow-xl ring-2 ring-[var(--ink)]'
                      : 'active:brightness-95'
                  }`}
                >
                  <div className="min-h-0">
                    <div
                      className={`font-bold leading-[1.2] break-words ${
                        session.periodCount === 1
                          ? 'text-[10px] line-clamp-1'
                          : session.periodCount === 2
                            ? 'text-[10.5px] line-clamp-2'
                            : 'text-[11px] line-clamp-3'
                      }`}
                    >
                      {session.name}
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

      {/* Empty Hint */}
      {sessions.length === 0 && (
        <div className="flex items-center gap-2.5 rounded-2xl bg-[var(--surface-subtle)] px-4 py-3 text-[12.5px] text-[var(--ink-secondary)]">
          <CalendarDays className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
          <span>
            Chạm vào bất kỳ ô trống nào trên lưới hoặc bấm <strong>Thêm buổi</strong>{' '}
            để tạo thời khóa biểu. Dữ liệu sẽ tự đồng bộ ra Widget màn hình chính.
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
