import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellOff,
  CheckCircle2,
  ChevronDown,
  Layers,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildSample11TermPlan,
  evaluateStudyPlan,
  findCurriculumCourse,
  formatPlannedSemesterTitle,
  inferBaseAcademicYear,
  normalizeCourseCode,
  parsePlannedSemesterOrder,
  sortPlannedSemesters,
  type PlannedCourse,
  type PlannedCourseEvaluation,
  type PlannedSemester,
} from '../lib/studyPlan';
import { formatCourseGridName } from '../lib/courseDisplay';
import {
  normalizeVietnamese,
  VLKT_CURRICULUM,
  type CurriculumCourse,
} from '../data/vlktCurriculum';
import type { SemesterRecord } from '../lib/ctuGpa';

interface StudyPlanViewProps {
  plan: PlannedSemester[];
  setPlan: (v: PlannedSemester[]) => void;
  transcriptSemesters: SemesterRecord[];
  isDark: boolean;
}

type PickerFilter = 'smart' | 'required' | 'elective' | 'custom';
type KnowledgePaletteKey = 'DC' | 'CSN' | 'CN' | 'ELECTIVE';

interface CardPalette {
  label: string;
  swatch: string;
  lightBg: string;
  lightText: string;
  lightBorder: string;
  darkBg: string;
  darkText: string;
  darkBorder: string;
}

// Màu phân nhóm kiến thức (tránh vàng/cam) để nhường viền hổ phách cho cảnh báo tiên quyết/song hành
const GROUP_PALETTES: Record<KnowledgePaletteKey, CardPalette> = {
  DC: {
    label: 'Đại cương',
    swatch: '#64748B',
    lightBg: '#F1F5F9',
    lightText: '#1E293B',
    lightBorder: '#CBD5E1',
    darkBg: '#1E293B',
    darkText: '#E2E8F0',
    darkBorder: '#334155',
  },
  CSN: {
    label: 'Cơ sở ngành',
    swatch: '#2563EB',
    lightBg: '#EFF6FF',
    lightText: '#1E3A8A',
    lightBorder: '#BFDBFE',
    darkBg: '#172554',
    darkText: '#BFDBFE',
    darkBorder: '#1E40AF',
  },
  CN: {
    label: 'Chuyên ngành',
    swatch: '#059669',
    lightBg: '#ECFDF5',
    lightText: '#065F46',
    lightBorder: '#A7F3D0',
    darkBg: '#064E3B',
    darkText: '#A7F3D0',
    darkBorder: '#047857',
  },
  ELECTIVE: {
    label: 'Tự chọn / TN',
    swatch: '#7C3AED',
    lightBg: '#F5F3FF',
    lightText: '#4C1D95',
    lightBorder: '#DDD6FE',
    darkBg: '#2E1065',
    darkText: '#DDD6FE',
    darkBorder: '#5B21B6',
  },
};

function getCoursePaletteKey(code: string): KnowledgePaletteKey {
  const meta = code ? findCurriculumCourse(code) : undefined;
  if (!meta) return 'DC';
  if (!meta.isRequired || meta.electiveGroup === 'GRAD') return 'ELECTIVE';
  if (meta.group === 'CSN') return 'CSN';
  if (meta.group === 'CN') return 'CN';
  return 'DC';
}

const LONG_PRESS_MS = 220;
const MOVE_CANCEL_THRESHOLD = 12;

interface DragCardState {
  fromSemId: string;
  course: PlannedCourse;
  hoverSemId: string;
  pointerX: number;
  pointerY: number;
}

interface QuickViewState {
  semId: string;
  semTitle: string;
  courseId: string;
}

interface TermSheetState {
  mode: 'add' | 'edit';
  semId?: string;
  term: 1 | 2 | 3;
  academicYear: string;
  note: string;
}

export function StudyPlanView({
  plan,
  setPlan,
  transcriptSemesters,
  isDark,
}: StudyPlanViewProps) {
  const [showGroups, setShowGroups] = useState(false);
  const [confirmLoadSample, setConfirmLoadSample] = useState(false);

  // Add / Edit Semester modal sheet
  const [termSheet, setTermSheet] = useState<TermSheetState | null>(null);
  const termSheetOpenedAtRef = useRef<number>(0);

  // Quick-view course sheet state (on tap)
  const [quickView, setQuickView] = useState<QuickViewState | null>(null);
  const quickViewOpenedAtRef = useRef<number>(0);

  // Add-course bottom sheet state
  const [pickerSemId, setPickerSemId] = useState<string | null>(null);
  const pickerOpenedAtRef = useRef<number>(0);
  const [pickerFilter, setPickerFilter] = useState<PickerFilter>('smart');
  const [pickerQuery, setPickerQuery] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [customName, setCustomName] = useState('');
  const [customCredits, setCustomCredits] = useState('3');
  const [customConditional, setCustomConditional] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Horizontal drag-and-drop refs & state
  const [dragState, setDragState] = useState<DragCardState | null>(null);
  const dragStateRef = useRef<DragCardState | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const colRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const pressTimerRef = useRef<number | null>(null);
  const autoScrollRafRef = useRef<number | null>(null);
  const pointerOriginRef = useRef<{
    x: number;
    y: number;
    semId: string;
    semTitle: string;
    courseEval: PlannedCourseEvaluation;
    moved: boolean;
  } | null>(null);
  const planRef = useRef(plan);
  planRef.current = plan;

  const baseYear = useMemo(
    () => inferBaseAcademicYear(transcriptSemesters),
    [transcriptSemesters]
  );

  const yearPresets = useMemo(() => {
    const list: string[] = [];
    for (let i = -1; i <= 5; i++) {
      const y = baseYear + i;
      list.push(`${y}-${y + 1}`);
    }
    return list;
  }, [baseYear]);

  const summary = useMemo(
    () => evaluateStudyPlan(plan, transcriptSemesters),
    [plan, transcriptSemesters]
  );

  const plannedCodeSet = useMemo(() => {
    const s = new Set<string>();
    for (const sem of plan) {
      for (const c of sem.courses) {
        const code = normalizeCourseCode(c.code);
        if (code && !code.startsWith('TC')) s.add(code);
      }
    }
    return s;
  }, [plan]);

  const pickerSem = useMemo(
    () => plan.find((s) => s.id === pickerSemId) ?? null,
    [plan, pickerSemId]
  );

  // Live lookup for Quick-View course (so toggling ignoreWarnings updates immediately!)
  const activeQuickView = useMemo(() => {
    if (!quickView) return null;
    const semEval = summary.semesters.find(
      (s) => s.semester.id === quickView.semId
    );
    const courseEval = semEval?.courses.find(
      (c) => c.course.id === quickView.courseId
    );
    if (!semEval || !courseEval) return null;
    return {
      semId: semEval.semester.id,
      semTitle: semEval.semester.title,
      courseEval,
    };
  }, [quickView, summary.semesters]);

  // Course picker: hide completed & already-placed, prioritize missing required courses
  const pickerCourses = useMemo(() => {
    if (pickerFilter === 'custom' || !pickerSem) return [];
    const q = normalizeVietnamese(pickerQuery);

    const filtered = VLKT_CURRICULUM.filter((c) => {
      const code = normalizeCourseCode(c.code);
      const isPe = code.startsWith('TC');
      if (!isPe) {
        if (summary.completedCodes.has(code)) return false;
        if (plannedCodeSet.has(code)) return false;
      }

      if (pickerFilter === 'required' && !c.isRequired) return false;
      if (pickerFilter === 'elective' && c.isRequired) return false;

      if (!q) return true;
      return (
        normalizeVietnamese(c.code).includes(q) ||
        normalizeVietnamese(c.name).includes(q)
      );
    });

    filtered.sort((a, b) => {
      if (a.isRequired !== b.isRequired) return a.isRequired ? -1 : 1;
      return (a.suggestedTerm ?? 99) - (b.suggestedTerm ?? 99);
    });

    return filtered.slice(0, 35);
  }, [pickerFilter, pickerQuery, pickerSem, summary.completedCodes, plannedCodeSet]);

  const completedPct = Math.min(
    100,
    (summary.completedTotalCredits / summary.targetTotalCredits) * 100
  );
  const plannedPct = Math.min(
    100 - completedPct,
    (summary.plannedUniqueCredits / summary.targetTotalCredits) * 100
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2000);
  };

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  const stopAutoScroll = () => {
    if (autoScrollRafRef.current !== null) {
      cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
  };

  const findHoveredSemId = (clientX: number, fallbackId: string): string => {
    let bestId = fallbackId;
    let minDistance = Number.POSITIVE_INFINITY;

    for (const [semId, el] of colRefs.current.entries()) {
      const rect = el.getBoundingClientRect();
      if (clientX >= rect.left && clientX <= rect.right) {
        return semId;
      }
      const center = (rect.left + rect.right) / 2;
      const dist = Math.abs(clientX - center);
      if (dist < minDistance) {
        minDistance = dist;
        bestId = semId;
      }
    }
    return bestId;
  };

  const handleMoveCourseToTerm = (
    fromSemId: string,
    courseId: string,
    toSemId: string
  ) => {
    if (fromSemId === toSemId) return;
    const currentPlan = planRef.current;
    const sourceSem = currentPlan.find((s) => s.id === fromSemId);
    const course = sourceSem?.courses.find((c) => c.id === courseId);
    if (!course) return;

    setPlan(
      currentPlan.map((s) => {
        if (s.id === fromSemId) {
          return { ...s, courses: s.courses.filter((c) => c.id !== courseId) };
        }
        if (s.id === toSemId) {
          return { ...s, courses: [...s.courses, course] };
        }
        return s;
      })
    );
  };

  // Global touch/mouse listeners for drag-and-drop across semester columns
  useEffect(() => {
    const updateAutoScroll = (clientX: number) => {
      stopAutoScroll();
      const board = boardRef.current;
      if (!board) return;
      const rect = board.getBoundingClientRect();
      const edgeZone = 42;
      let speed = 0;

      if (clientX < rect.left + edgeZone) {
        speed = -Math.max(4, ((rect.left + edgeZone - clientX) / edgeZone) * 12);
      } else if (clientX > rect.right - edgeZone) {
        speed = Math.max(4, ((clientX - (rect.right - edgeZone)) / edgeZone) * 12);
      }

      if (speed !== 0) {
        const step = () => {
          const active = dragStateRef.current;
          const b = boardRef.current;
          if (!active || !b) return;
          b.scrollLeft += speed;
          const hovered = findHoveredSemId(active.pointerX, active.hoverSemId);
          if (hovered !== active.hoverSemId) {
            const next = { ...active, hoverSemId: hovered };
            dragStateRef.current = next;
            setDragState(next);
          }
          autoScrollRafRef.current = requestAnimationFrame(step);
        };
        autoScrollRafRef.current = requestAnimationFrame(step);
      }
    };

    const handleGlobalMove = (
      clientX: number,
      clientY: number,
      prevent?: () => void
    ) => {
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
      const hoverSemId = findHoveredSemId(clientX, activeDrag.hoverSemId);
      const nextDrag: DragCardState = {
        ...activeDrag,
        hoverSemId,
        pointerX: clientX,
        pointerY: clientY,
      };
      dragStateRef.current = nextDrag;
      setDragState(nextDrag);
      updateAutoScroll(clientX);
    };

    const handleGlobalEnd = (cancelled: boolean) => {
      clearPressTimer();
      stopAutoScroll();
      const origin = pointerOriginRef.current;
      const activeDrag = dragStateRef.current;
      if (!origin && !activeDrag) return;

      pointerOriginRef.current = null;
      dragStateRef.current = null;
      setDragState(null);

      if (activeDrag) {
        if (!cancelled && activeDrag.hoverSemId !== activeDrag.fromSemId) {
          handleMoveCourseToTerm(
            activeDrag.fromSemId,
            activeDrag.course.id,
            activeDrag.hoverSemId
          );
        }
        return;
      }

      if (!cancelled && origin && !origin.moved) {
        quickViewOpenedAtRef.current = Date.now();
        setQuickView({
          semId: origin.semId,
          semTitle: origin.semTitle,
          courseId: origin.courseEval.course.id,
        });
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

    const onTouchEnd = (e: TouchEvent) => {
      if ((pointerOriginRef.current || dragStateRef.current) && e.cancelable) {
        e.preventDefault();
      }
      handleGlobalEnd(false);
    };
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
      stopAutoScroll();
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchCancel);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setPlan]);

  const startCardPress = (
    clientX: number,
    clientY: number,
    semId: string,
    semTitle: string,
    courseEval: PlannedCourseEvaluation
  ) => {
    clearPressTimer();
    pointerOriginRef.current = {
      x: clientX,
      y: clientY,
      semId,
      semTitle,
      courseEval,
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

      const initialDrag: DragCardState = {
        fromSemId: origin.semId,
        course: origin.courseEval.course,
        hoverSemId: origin.semId,
        pointerX: origin.x,
        pointerY: origin.y,
      };
      dragStateRef.current = initialDrag;
      setDragState(initialDrag);
    }, LONG_PRESS_MS);
  };

  const scrollColumnIntoView = (semId: string) => {
    window.setTimeout(() => {
      const el = colRefs.current.get(semId);
      if (el) {
        el.scrollIntoView({
          behavior: 'smooth',
          inline: 'center',
          block: 'nearest',
        });
      }
    }, 80);
  };

  const handleLoadSample = () => {
    const sample = buildSample11TermPlan(transcriptSemesters);
    setPlan(sample);
    setConfirmLoadSample(false);
  };

  const openAddTermSheet = () => {
    // Gợi ý kỳ tiếp theo sau kỳ cuối cùng hiện tại
    let nextTerm: 1 | 2 | 3 = 1;
    let nextYear = `${baseYear}-${baseYear + 1}`;
    if (summary.semesters.length > 0) {
      const last = summary.semesters[summary.semesters.length - 1].semester;
      const ord = parsePlannedSemesterOrder(last, baseYear);
      if (ord.hasExplicitOrder) {
        if (ord.term === 1) {
          nextTerm = 2;
          nextYear = `${ord.year}-${ord.year + 1}`;
        } else if (ord.term === 2) {
          nextTerm = 3;
          nextYear = `${ord.year}-${ord.year + 1}`;
        } else {
          nextTerm = 1;
          nextYear = `${ord.year + 1}-${ord.year + 2}`;
        }
      }
    }
    termSheetOpenedAtRef.current = Date.now();
    setTermSheet({
      mode: 'add',
      term: nextTerm,
      academicYear: nextYear,
      note: '',
    });
  };

  const openEditTermSheet = (sem: PlannedSemester) => {
    const ord = parsePlannedSemesterOrder(sem, baseYear);
    const parsedYear = ord.hasExplicitOrder
      ? `${ord.year}-${ord.year + 1}`
      : `${baseYear}-${baseYear + 1}`;
    const parsedTerm: 1 | 2 | 3 =
      ord.term === 1 || ord.term === 2 || ord.term === 3 ? ord.term : 1;
    const noteMatch = sem.title.match(/\(([^)]+)\)\s*$/);

    termSheetOpenedAtRef.current = Date.now();
    setTermSheet({
      mode: 'edit',
      semId: sem.id,
      term: parsedTerm,
      academicYear: sem.academicYear || parsedYear,
      note: noteMatch ? noteMatch[1] : '',
    });
  };

  const handleSaveTermSheet = () => {
    if (!termSheet) return;
    const cleanYear = termSheet.academicYear.trim() || `${baseYear}-${baseYear + 1}`;
    const title = formatPlannedSemesterTitle(
      termSheet.term,
      cleanYear,
      termSheet.note
    );

    if (termSheet.mode === 'add') {
      const id = `plan-sem-${Date.now()}`;
      const created: PlannedSemester = {
        id,
        title,
        academicYear: cleanYear,
        term: termSheet.term,
        courses: [],
      };
      setPlan(sortPlannedSemesters([...plan, created], baseYear));
      setTermSheet(null);
      scrollColumnIntoView(id);
    } else if (termSheet.semId) {
      const targetId = termSheet.semId;
      const updated = plan.map((s) =>
        s.id === targetId
          ? {
              ...s,
              title,
              academicYear: cleanYear,
              term: termSheet.term,
            }
          : s
      );
      setPlan(sortPlannedSemesters(updated, baseYear));
      setTermSheet(null);
      scrollColumnIntoView(targetId);
    }
  };

  const handleDeleteTerm = (semId: string) => {
    setPlan(plan.filter((s) => s.id !== semId));
    if (pickerSemId === semId) setPickerSemId(null);
    if (quickView?.semId === semId) setQuickView(null);
    setTermSheet(null);
  };

  const handleToggleIgnoreWarnings = (semId: string, courseId: string) => {
    setPlan(
      plan.map((s) =>
        s.id === semId
          ? {
              ...s,
              courses: s.courses.map((c) =>
                c.id === courseId
                  ? { ...c, ignoreWarnings: !c.ignoreWarnings }
                  : c
              ),
            }
          : s
      )
    );
  };

  const handleAddCurriculumCourse = (semId: string, c: CurriculumCourse) => {
    const item: PlannedCourse = {
      id: `pc-${c.code}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code: c.code,
      name: c.name,
      credits: c.credits,
      isConditional: c.isConditional,
    };
    setPlan(
      plan.map((s) =>
        s.id === semId ? { ...s, courses: [...s.courses, item] } : s
      )
    );
    showToast(`Đã thêm ${c.code}`);
  };

  const handleAddCustomCourse = (semId: string) => {
    const name = customName.trim();
    const credits = Math.max(1, Math.min(15, parseInt(customCredits, 10) || 2));
    if (!name) return;
    const item: PlannedCourse = {
      id: `pc-custom-${Date.now()}`,
      code: customCode.trim().toUpperCase(),
      name,
      credits,
      isConditional: customConditional,
    };
    setPlan(
      plan.map((s) =>
        s.id === semId ? { ...s, courses: [...s.courses, item] } : s
      )
    );
    setCustomCode('');
    setCustomName('');
    setCustomCredits('3');
    setCustomConditional(false);
    showToast(`Đã thêm ${name}`);
  };

  const handleRemoveCourse = (semId: string, courseId: string) => {
    setPlan(
      plan.map((s) =>
        s.id === semId
          ? { ...s, courses: s.courses.filter((c) => c.id !== courseId) }
          : s
      )
    );
  };

  const hoveredTargetTitle = dragState
    ? plan.find((s) => s.id === dragState.hoverSemId)?.title ?? ''
    : '';

  return (
    <div className="pt-2 pb-8 space-y-3">
      {/* COMPACT PINNED PROGRESS BAR */}
      <div className="px-4">
        <section className="rounded-2xl bg-[var(--surface-subtle)] p-3 space-y-2">
          <button
            type="button"
            onClick={() => setShowGroups((prev) => !prev)}
            className="w-full text-left space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-1.5 tabular-nums">
                <span className="text-[19px] font-bold tracking-[-0.02em] text-[var(--ink)] leading-none">
                  {summary.combinedCredits}
                </span>
                <span className="text-[12px] font-medium text-[var(--ink-muted)]">
                  / {summary.targetTotalCredits} TC
                </span>
                <span className="ml-1 text-[11px] font-medium text-[var(--ink-secondary)]">
                  {summary.missingRequiredCourses.length === 0
                    ? '· Đủ môn BB'
                    : `· Thiếu ${summary.missingRequiredCourses.length} môn BB`}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {summary.totalWarnings > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--amber-bg)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--amber-ink)] tabular-nums">
                    <AlertTriangle className="h-3 w-3" />
                    {summary.totalWarnings}
                  </span>
                )}
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--surface-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)] border border-[var(--border-input)]">
                  <span>Chỉ tiêu</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform duration-150 ${
                      showGroups ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </div>
            </div>

            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
              <div
                className="h-full bg-[var(--ink)] transition-all duration-300"
                style={{ width: `${completedPct}%` }}
              />
              <div
                className="h-full bg-[var(--green-ink)] transition-all duration-300"
                style={{ width: `${plannedPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[10.5px] text-[var(--ink-secondary)] tabular-nums">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink)]" />
                  Đã học: {summary.completedTotalCredits} TC
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--green-ink)]" />
                  Dự kiến: {summary.plannedUniqueCredits} TC
                </span>
              </div>
              <span className="text-[10px] text-[var(--ink-muted)]">
                {showGroups ? 'Thu gọn' : 'Chạm xem 7 nhóm'}
              </span>
            </div>
          </button>

          {showGroups && (
            <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
              {summary.groups.map((g) => {
                const total = g.completedCredits + g.plannedCredits;
                return (
                  <div
                    key={g.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-elevated)] px-3 py-1.5 text-[11.5px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {g.satisfied ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--green-ink)]" />
                        ) : (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--ink-faint)] ml-0.5 mr-1" />
                        )}
                        <span className="font-semibold text-[var(--ink)]">
                          {g.label}
                        </span>
                      </div>
                      {g.detail && (
                        <div className="text-[10.5px] text-[var(--ink-secondary)] pl-5 mt-0.5">
                          {g.detail}
                        </div>
                      )}
                    </div>
                    <span
                      className={`shrink-0 font-bold tabular-nums ${
                        g.satisfied
                          ? 'text-[var(--green-ink)]'
                          : 'text-[var(--ink-strong)]'
                      }`}
                    >
                      {total}/{g.targetCredits} TC
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* TOOLBAR */}
      <div className="px-4 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[13.5px] font-bold text-[var(--ink)]">
            Lưới học kỳ ({summary.semesters.length})
          </div>
          <p className="text-[11px] text-[var(--ink-secondary)] truncate">
            {dragState
              ? `Đang kéo "${formatCourseGridName(dragState.course.name)}" → ${hoveredTargetTitle}`
              : 'Chạm tiêu đề để sửa kỳ · Nhấn giữ thẻ để kéo môn'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {plan.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmLoadSample(true)}
              className="rounded-full bg-[var(--surface-pill)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink)]"
            >
              Nạp mẫu
            </button>
          )}
          <button
            type="button"
            onClick={openAddTermSheet}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-bg)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--accent-ink)] active:scale-[0.97]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm kỳ</span>
          </button>
        </div>
      </div>

      {/* Color Legend */}
      {plan.length > 0 && (
        <div className="px-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[var(--ink-muted)]">
          {(['DC', 'CSN', 'CN', 'ELECTIVE'] as const).map((k) => (
            <span key={k} className="inline-flex items-center gap-1">
              <span
                className="h-2 w-2 rounded-xs"
                style={{ backgroundColor: GROUP_PALETTES[k].swatch }}
              />
              {GROUP_PALETTES[k].label}
            </span>
          ))}
          {summary.totalWarnings > 0 && (
            <span className="inline-flex items-center gap-1 text-[var(--amber-ink)] font-medium">
              <span className="h-2 w-2 rounded-xs border border-[var(--amber-ink)]" />
              Tiên quyết
            </span>
          )}
        </div>
      )}

      {/* Confirm overwrite with 11-term sample */}
      {confirmLoadSample && (
        <div className="mx-4 rounded-xl border border-[var(--border-input)] bg-[var(--surface-subtle)] p-3.5 space-y-2.5">
          <p className="text-[12.5px] text-[var(--ink)] leading-relaxed">
            Nạp lại <strong>lộ trình mẫu 11 học kỳ</strong> của CTU theo năm học thực tế
            từ Bảng điểm (tự động bỏ qua các môn đã học)? Kế hoạch hiện tại sẽ được thay
            thế.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmLoadSample(false)}
              className="rounded-xl px-3 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)]"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleLoadSample}
              className="rounded-xl bg-[var(--accent-bg)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--accent-ink)]"
            >
              Nạp mẫu 11 kỳ
            </button>
          </div>
        </div>
      )}

      {/* EMPTY STATE */}
      {plan.length === 0 && (
        <div className="mx-4 rounded-2xl border border-dashed border-[var(--border-input)] px-5 py-7 text-center space-y-3">
          <Layers className="mx-auto h-7 w-7 text-[var(--ink-muted)]" />
          <div>
            <p className="text-[14px] font-bold text-[var(--ink)]">
              Chưa có kế hoạch học tập
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
              Nạp nhanh lộ trình tham khảo 11 học kỳ (tự bỏ các môn đã học ở Bảng điểm)
              rồi tự do kéo-thả môn giữa các kỳ, hoặc tự thêm từng kỳ theo năm học.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-bg)] px-4 py-2 text-[12.5px] font-semibold text-[var(--accent-ink)] active:scale-[0.97]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Nạp mẫu 11 học kỳ</span>
            </button>
            <button
              type="button"
              onClick={openAddTermSheet}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-pill)] px-4 py-2 text-[12.5px] font-semibold text-[var(--ink)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tự xếp từ đầu</span>
            </button>
          </div>
        </div>
      )}

      {/* HORIZONTAL KANBAN BOARD (auto-sorted chronologically) */}
      {summary.semesters.length > 0 && (
        <div
          ref={boardRef}
          className={`flex items-start gap-2.5 overflow-x-auto px-4 pb-3 ${
            dragState ? '' : 'snap-x snap-mandatory'
          }`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {summary.semesters.map((semEval) => {
            const sem = semEval.semester;
            const isAllCompleted =
              semEval.courses.length > 0 &&
              semEval.courses.every((c) => c.alreadyCompleted);
            const isDropTarget =
              dragState !== null &&
              dragState.hoverSemId === sem.id &&
              dragState.fromSemId !== sem.id;

            return (
              <div
                key={sem.id}
                ref={(el) => {
                  if (el) colRefs.current.set(sem.id, el);
                  else colRefs.current.delete(sem.id);
                }}
                className={`w-[45.5%] min-w-[162px] max-w-[208px] shrink-0 snap-start rounded-2xl border p-2.5 flex flex-col gap-2 transition-all ${
                  isDropTarget
                    ? 'border-2 border-dashed border-[var(--green-ink)] bg-[var(--green-bg)]/40'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)]'
                }`}
              >
                {/* Clean Tappable Column Header (tap to rename / change term-year / delete) */}
                <button
                  type="button"
                  onClick={() => openEditTermSheet(sem)}
                  className="w-full text-left rounded-xl px-1 py-0.5 -mx-1 hover:bg-[var(--surface-elevated)]/60 active:scale-[0.99] transition-all"
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="text-[12.5px] font-bold text-[var(--ink)] leading-tight truncate">
                      {sem.title}
                    </span>
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      {isAllCompleted && (
                        <span className="rounded-full bg-[var(--green-bg)] px-1.5 py-0.2 text-[9.5px] font-bold text-[var(--green-ink)]">
                          Đã xong
                        </span>
                      )}
                      {semEval.warningCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--amber-bg)] px-1.5 py-0.2 text-[9.5px] font-bold text-[var(--amber-ink)] tabular-nums">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          {semEval.warningCount}
                        </span>
                      )}
                      <Pencil className="h-3 w-3 text-[var(--ink-muted)] opacity-70" />
                    </div>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-[10.5px] text-[var(--ink-secondary)] tabular-nums">
                    <strong className="font-bold text-[var(--ink-strong)]">
                      {semEval.totalCredits} TC
                    </strong>
                    <span>· Tích lũy → {semEval.creditsAfterTerm}</span>
                  </div>
                </button>

                {/* Course Cards Stack */}
                <div className="space-y-1.5 min-h-[44px]">
                  {semEval.courses.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[var(--border-input)] py-3 text-center text-[10.5px] text-[var(--ink-muted)]">
                      Kéo môn vào đây
                    </div>
                  ) : (
                    semEval.courses.map((courseEval) => {
                      const { course, alreadyCompleted, warnings } = courseEval;
                      const paletteKey = getCoursePaletteKey(course.code);
                      const palette = GROUP_PALETTES[paletteKey];
                      const hasWarning = warnings.length > 0;
                      const isDraggingThis = dragState?.course.id === course.id;

                      return (
                        <div
                          key={course.id}
                          onTouchStart={(e) => {
                            const t = e.touches[0];
                            if (!t) return;
                            e.stopPropagation();
                            startCardPress(
                              t.clientX,
                              t.clientY,
                              sem.id,
                              sem.title,
                              courseEval
                            );
                          }}
                          onMouseDown={(e) => {
                            if (e.button !== 0) return;
                            e.stopPropagation();
                            startCardPress(
                              e.clientX,
                              e.clientY,
                              sem.id,
                              sem.title,
                              courseEval
                            );
                          }}
                          onContextMenu={(e) => e.preventDefault()}
                          style={{
                            backgroundColor: isDark
                              ? palette.darkBg
                              : palette.lightBg,
                            color: isDark ? palette.darkText : palette.lightText,
                            borderColor: hasWarning
                              ? isDark
                                ? 'rgba(245, 158, 11, 0.72)'
                                : '#D97706'
                              : isDark
                                ? palette.darkBorder
                                : palette.lightBorder,
                          }}
                          className={`touch-none relative rounded-xl px-2.5 py-2 cursor-grab select-none transition-opacity ${
                            hasWarning ? 'border-[1.5px]' : 'border'
                          } ${
                            isDraggingThis
                              ? 'opacity-30'
                              : isAllCompleted
                                ? 'opacity-55 active:opacity-80'
                                : 'active:brightness-95'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px] font-bold tabular-nums opacity-85">
                            <span className="truncate">
                              {course.code || 'Ngoài ngành'}
                              {course.isConditional ? ' (*)' : ''}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <span>{course.credits} TC</span>
                              {hasWarning && (
                                <AlertTriangle className="h-3 w-3 text-[var(--amber-ink)]" />
                              )}
                            </div>
                          </div>

                          <div className="mt-0.5 text-[11.5px] font-semibold leading-[1.25] line-clamp-2 break-words">
                            {formatCourseGridName(course.name)}
                          </div>

                          {alreadyCompleted && !isAllCompleted && (
                            <div className="mt-1 inline-block rounded bg-[var(--green-bg)] px-1.5 py-0.2 text-[9.5px] font-bold text-[var(--green-ink)]">
                              Đã học
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* + Add Course Button */}
                <button
                  type="button"
                  onClick={() => {
                    pickerOpenedAtRef.current = Date.now();
                    setPickerSemId(sem.id);
                    setPickerFilter('smart');
                    setPickerQuery('');
                  }}
                  className="mt-auto inline-flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-[var(--border-input)] bg-[var(--surface-elevated)]/70 py-1.5 text-[11.5px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink)] active:scale-[0.98]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm môn</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating pill following finger during drag */}
      {dragState && (() => {
        const palette = GROUP_PALETTES[getCoursePaletteKey(dragState.course.code)];
        return (
          <div
            className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-xl border-2 px-3 py-2 shadow-2xl max-w-[210px]"
            style={{
              left: `${dragState.pointerX}px`,
              top: `${Math.max(52, dragState.pointerY - 18)}px`,
              backgroundColor: isDark ? palette.darkBg : palette.lightBg,
              color: isDark ? palette.darkText : palette.lightText,
              borderColor: palette.swatch,
            }}
          >
            <div className="text-[11.5px] font-bold leading-tight truncate">
              {formatCourseGridName(dragState.course.name)}
            </div>
            <div className="mt-0.5 text-[10px] font-semibold opacity-90 truncate tabular-nums">
              {dragState.course.code ? `${dragState.course.code} · ` : ''}
              {dragState.course.credits} TC → {hoveredTargetTitle}
            </div>
          </div>
        );
      })()}

      {/* ADD / EDIT SEMESTER SHEET (Học kỳ + Năm học → tự xếp theo dòng thời gian) */}
      {termSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => {
            if (Date.now() - termSheetOpenedAtRef.current < 280) return;
            setTermSheet(null);
          }}
        >
          <div
            className="w-full max-w-[440px] rounded-t-3xl sm:rounded-3xl bg-[var(--surface)] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[16px] font-bold text-[var(--ink)]">
                  {termSheet.mode === 'add' ? 'Thêm học kỳ dự kiến' : 'Chỉnh sửa học kỳ'}
                </h3>
                <p className="text-[11.5px] text-[var(--ink-secondary)]">
                  Cột sẽ tự động xếp đúng vị trí theo dòng thời gian.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTermSheet(null)}
                aria-label="Đóng"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Học kỳ selector */}
            <div className="space-y-1.5">
              <div className="text-[12px] font-semibold text-[var(--ink-secondary)]">
                Học kỳ
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 3] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTermSheet({ ...termSheet, term: t })}
                    className={`rounded-xl py-2 text-[13px] font-bold transition-colors ${
                      termSheet.term === t
                        ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                        : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {t === 3 ? 'HK3 (Hè)' : `Học kỳ ${t}`}
                  </button>
                ))}
              </div>
            </div>

            {/* Năm học selector */}
            <div className="space-y-1.5">
              <div className="text-[12px] font-semibold text-[var(--ink-secondary)]">
                Năm học
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {yearPresets.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() =>
                      setTermSheet({ ...termSheet, academicYear: yr })
                    }
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold tabular-nums transition-colors ${
                      termSheet.academicYear === yr
                        ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                        : 'bg-[var(--surface-pill)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {yr.replace('-', '–')}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={termSheet.academicYear}
                onChange={(e) =>
                  setTermSheet({ ...termSheet, academicYear: e.target.value })
                }
                placeholder="Vd: 2025-2026"
                className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13px] font-semibold text-[var(--ink)] tabular-nums placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
              />
            </div>

            {/* Optional Note */}
            <div className="space-y-1.5">
              <div className="text-[12px] font-semibold text-[var(--ink-secondary)]">
                Ghi chú ngắn (tùy chọn)
              </div>
              <input
                type="text"
                value={termSheet.note}
                onChange={(e) =>
                  setTermSheet({ ...termSheet, note: e.target.value })
                }
                placeholder="Vd: Tốt nghiệp, Học cải thiện..."
                className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
              />
            </div>

            {/* Preview */}
            <div className="rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[12px] text-[var(--ink-secondary)]">
              Hiển thị trên cột:{' '}
              <strong className="font-bold text-[var(--ink)]">
                {formatPlannedSemesterTitle(
                  termSheet.term,
                  termSheet.academicYear,
                  termSheet.note
                )}
              </strong>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-2 pt-1">
              {termSheet.mode === 'edit' && termSheet.semId ? (
                <button
                  type="button"
                  onClick={() => handleDeleteTerm(termSheet.semId!)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--red-bg)] px-3.5 py-2 text-[12.5px] font-semibold text-[var(--red-strong)] active:scale-[0.98]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa kỳ</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTermSheet(null)}
                  className="rounded-xl bg-[var(--surface-pill)] px-4 py-2 text-[12.5px] font-semibold text-[var(--ink-secondary)]"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleSaveTermSheet}
                  className="rounded-xl bg-[var(--accent-bg)] px-4 py-2 text-[12.5px] font-semibold text-[var(--accent-ink)] active:scale-[0.98]"
                >
                  {termSheet.mode === 'add' ? 'Thêm kỳ' : 'Lưu thay đổi'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* QUICK-VIEW COURSE SHEET (full name, warnings + dismiss button, 1-row semester chips, delete) */}
      {activeQuickView && (() => {
        const { course, alreadyCompleted, warnings, rawWarnings } =
          activeQuickView.courseEval;
        const paletteKey = getCoursePaletteKey(course.code);
        const palette = GROUP_PALETTES[paletteKey];

        return (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
            onClick={() => {
              if (Date.now() - quickViewOpenedAtRef.current < 280) return;
              setQuickView(null);
            }}
          >
            <div
              className="w-full max-w-[440px] rounded-t-3xl sm:rounded-3xl bg-[var(--surface)] p-5 space-y-4 shadow-2xl max-h-[85dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {course.code && (
                      <span className="rounded-md bg-[var(--surface-pill)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-strong)] tabular-nums">
                        {course.code}
                      </span>
                    )}
                    <span
                      className="rounded-md px-2 py-0.5 text-[10.5px] font-bold"
                      style={{
                        backgroundColor: isDark ? palette.darkBg : palette.lightBg,
                        color: isDark ? palette.darkText : palette.lightText,
                      }}
                    >
                      {palette.label}
                    </span>
                    <span className="text-[11.5px] font-semibold text-[var(--ink-secondary)] tabular-nums">
                      {course.credits} TC
                    </span>
                    {course.isConditional && (
                      <span className="text-[11px] font-semibold text-[var(--amber-ink)]">
                        Điều kiện (*)
                      </span>
                    )}
                    {alreadyCompleted && (
                      <span className="rounded-md bg-[var(--green-bg)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--green-ink)]">
                        Đã học ở Bảng điểm
                      </span>
                    )}
                  </div>
                  <h3 className="text-[16px] font-bold text-[var(--ink)] leading-snug">
                    {course.name}
                  </h3>
                  <div className="text-[12px] text-[var(--ink-secondary)]">
                    Đang xếp ở:{' '}
                    <strong className="text-[var(--ink)]">
                      {activeQuickView.semTitle}
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setQuickView(null)}
                  aria-label="Đóng"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Soft Warnings with Dismiss / Restore Toggle */}
              {warnings.length > 0 && (
                <div className="space-y-2">
                  {warnings.map((w, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 rounded-xl bg-[var(--amber-bg)] px-3 py-2 text-[12px] font-medium text-[var(--amber-ink)] leading-snug"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{w}</span>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleIgnoreWarnings(activeQuickView.semId, course.id)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-pill)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink)] active:scale-[0.98]"
                  >
                    <BellOff className="h-3.5 w-3.5" />
                    <span>Bỏ qua lưu ý cho môn này</span>
                  </button>
                </div>
              )}

              {warnings.length === 0 && rawWarnings.length > 0 && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[11.5px] text-[var(--ink-secondary)]">
                  <span>Đã bỏ qua {rawWarnings.length} lưu ý cho môn này.</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleIgnoreWarnings(activeQuickView.semId, course.id)
                    }
                    className="font-semibold text-[var(--ink)] underline underline-offset-2 shrink-0"
                  >
                    Bật lại
                  </button>
                </div>
              )}

              {/* 1-Row Chronological Semester Chips for 1-Tap Far Jump */}
              {summary.semesters.length > 1 && (
                <div className="space-y-2">
                  <div className="text-[11.5px] font-semibold text-[var(--ink-secondary)]">
                    Chuyển nhanh sang học kỳ khác (chạm 1 lần):
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {summary.semesters.map(({ semester: targetSem }) => {
                      const isCurrent = targetSem.id === activeQuickView.semId;
                      return (
                        <button
                          key={targetSem.id}
                          type="button"
                          disabled={isCurrent}
                          onClick={() => {
                            handleMoveCourseToTerm(
                              activeQuickView.semId,
                              course.id,
                              targetSem.id
                            );
                            setQuickView(null);
                          }}
                          className={`shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-all ${
                            isCurrent
                              ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                              : 'bg-[var(--surface-pill)] text-[var(--ink)] hover:bg-[var(--surface-subtle)] active:scale-[0.97]'
                          }`}
                        >
                          {targetSem.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Footer Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={() => {
                    handleRemoveCourse(activeQuickView.semId, course.id);
                    setQuickView(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--red-bg)] px-3.5 py-2 text-[12.5px] font-semibold text-[var(--red-strong)] active:scale-[0.98]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa khỏi kế hoạch</span>
                </button>

                <button
                  type="button"
                  onClick={() => setQuickView(null)}
                  className="rounded-xl bg-[var(--surface-pill)] px-4 py-2 text-[12.5px] font-semibold text-[var(--ink)]"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ADD COURSE BOTTOM SHEET */}
      {pickerSem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
          onClick={() => {
            if (Date.now() - pickerOpenedAtRef.current < 280) return;
            setPickerSemId(null);
          }}
        >
          <div
            className="w-full max-w-[440px] rounded-t-3xl sm:rounded-3xl bg-[var(--surface)] p-5 space-y-3 shadow-2xl max-h-[82dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="text-[15px] font-bold text-[var(--ink)]">
                  Thêm môn vào {pickerSem.title}
                </h3>
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  Đã ẩn môn hoàn thành ở Bảng điểm · Ưu tiên môn bắt buộc lên đầu
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerSemId(null)}
                aria-label="Đóng"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {toast && (
              <div className="shrink-0 rounded-xl bg-[var(--green-bg)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--green-ink)]">
                {toast}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 shrink-0">
              {(
                [
                  { id: 'smart', label: 'Ưu tiên' },
                  { id: 'required', label: 'Bắt buộc' },
                  { id: 'elective', label: 'Tự chọn' },
                  { id: 'custom', label: 'Ngoài ngành' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPickerFilter(f.id)}
                  className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                    pickerFilter === f.id
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                      : 'bg-[var(--surface-pill)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {pickerFilter === 'custom' ? (
              <div className="space-y-2.5">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Tên học phần ngoài ngành..."
                  className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
                />
                <div className="grid grid-cols-[1fr_76px] gap-2">
                  <input
                    type="text"
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
                    placeholder="Mã HP (tùy chọn)"
                    className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5 text-[13px] uppercase text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={customCredits}
                    onChange={(e) =>
                      setCustomCredits(e.target.value.replace(/[^\d]/g, ''))
                    }
                    placeholder="TC"
                    className="w-full rounded-xl bg-[var(--surface-subtle)] px-2 py-2.5 text-center text-[13px] font-semibold text-[var(--ink)] tabular-nums outline-none"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-1.5 text-[12px] text-[var(--ink-secondary)]">
                    <input
                      type="checkbox"
                      checked={customConditional}
                      onChange={(e) => setCustomConditional(e.target.checked)}
                      className="h-4 w-4 rounded accent-[var(--accent-bg)]"
                    />
                    <span>Học phần điều kiện (*)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleAddCustomCourse(pickerSem.id)}
                    className="rounded-xl bg-[var(--accent-bg)] px-4 py-2 text-[12.5px] font-semibold text-[var(--accent-ink)]"
                  >
                    Thêm vào kỳ
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="relative shrink-0">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--ink-muted)]" />
                  <input
                    type="text"
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder="Tìm mã hoặc tên môn chưa xếp..."
                    className="w-full rounded-xl bg-[var(--surface-subtle)] py-2 pl-9 pr-3 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
                  />
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-hairline)]">
                  {pickerCourses.length === 0 ? (
                    <div className="px-3 py-6 text-center text-[12px] text-[var(--ink-muted)]">
                      Không còn môn phù hợp (các môn đã học ở Bảng điểm hoặc đã xếp
                      sẽ tự ẩn).
                    </div>
                  ) : (
                    pickerCourses.map((c, cIdx) => (
                      <button
                        key={`${c.code}-${cIdx}`}
                        type="button"
                        onClick={() => handleAddCurriculumCourse(pickerSem.id, c)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-[var(--surface-subtle)] active:bg-[var(--surface-pill)]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] font-bold text-[var(--ink-strong)] tabular-nums">
                              {c.code}
                            </span>
                            <span className="text-[10.5px] font-medium text-[var(--ink-muted)]">
                              {c.isRequired ? 'Bắt buộc' : 'Tự chọn'}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[12.5px] font-semibold text-[var(--ink)] leading-snug">
                            {c.name}
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-[var(--surface-pill)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink)] tabular-nums">
                          + {c.credits} TC
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
