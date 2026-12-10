import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildSample11TermPlan,
  evaluateStudyPlan,
  normalizeCourseCode,
  type PlannedCourse,
  type PlannedSemester,
} from '../lib/studyPlan';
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
}

type PickerFilter = 'required' | 'elective' | 'all' | 'custom';

export function StudyPlanView({
  plan,
  setPlan,
  transcriptSemesters,
}: StudyPlanViewProps) {
  const [showGroups, setShowGroups] = useState(false);
  const [addingTerm, setAddingTerm] = useState(false);
  const [newTermTitle, setNewTermTitle] = useState('');
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [pickerSemId, setPickerSemId] = useState<string | null>(null);
  const [pickerFilter, setPickerFilter] = useState<PickerFilter>('required');
  const [pickerQuery, setPickerQuery] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [customName, setCustomName] = useState('');
  const [customCredits, setCustomCredits] = useState('3');
  const [customConditional, setCustomConditional] = useState(false);
  const [confirmLoadSample, setConfirmLoadSample] = useState(false);

  const summary = useMemo(
    () => evaluateStudyPlan(plan, transcriptSemesters),
    [plan, transcriptSemesters]
  );

  // Set of all codes already in plan (to dim/hide already-placed courses in picker)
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

  const pickerCourses = useMemo(() => {
    if (pickerFilter === 'custom') return [];
    const q = normalizeVietnamese(pickerQuery);

    return VLKT_CURRICULUM.filter((c) => {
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
    }).slice(0, 25);
  }, [pickerFilter, pickerQuery, summary.completedCodes, plannedCodeSet]);

  const completedPct = Math.min(
    100,
    (summary.completedTotalCredits / summary.targetTotalCredits) * 100
  );
  const plannedPct = Math.min(
    100 - completedPct,
    (summary.plannedUniqueCredits / summary.targetTotalCredits) * 100
  );

  const handleLoadSample = () => {
    const sample = buildSample11TermPlan(transcriptSemesters);
    setPlan(sample);
    setConfirmLoadSample(false);
    setCollapsedIds({});
  };

  const handleAddTerm = () => {
    const title =
      newTermTitle.trim() || `Học kỳ dự kiến ${plan.length + 1}`;
    const created: PlannedSemester = {
      id: `plan-sem-${Date.now()}`,
      title,
      courses: [],
    };
    setPlan([...plan, created]);
    setNewTermTitle('');
    setAddingTerm(false);
    setPickerSemId(created.id);
    setPickerFilter('required');
    setPickerQuery('');
  };

  const handleDeleteTerm = (semId: string) => {
    setPlan(plan.filter((s) => s.id !== semId));
    if (pickerSemId === semId) setPickerSemId(null);
  };

  const handleMoveTermOrder = (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= plan.length) return;
    const next = [...plan];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    setPlan(next);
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

  const handleMoveCourseToTerm = (
    fromSemId: string,
    courseId: string,
    toSemId: string
  ) => {
    if (fromSemId === toSemId) return;
    const sourceSem = plan.find((s) => s.id === fromSemId);
    const course = sourceSem?.courses.find((c) => c.id === courseId);
    if (!course) return;

    setPlan(
      plan.map((s) => {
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

  return (
    <div className="px-5 pt-2 pb-8 space-y-4">
      {/* OVERALL PROGRESS CARD */}
      <section className="rounded-2xl bg-[var(--surface-subtle)] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[12px] font-medium text-[var(--ink-secondary)]">
              Tiến độ chương trình (VLKT · 141 TC)
            </div>
            <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[24px] font-bold tracking-[-0.02em] text-[var(--ink)] leading-none">
                {summary.combinedCredits}
              </span>
              <span className="text-[13.5px] text-[var(--ink-muted)]">
                / {summary.targetTotalCredits} TC
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowGroups((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-elevated)] px-3 py-1.5 text-[11.5px] font-semibold text-[var(--ink)] border border-[var(--border-input)]"
          >
            <span>Chỉ tiêu nhóm</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                showGroups ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {/* Dual-segment progress bar */}
        <div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
            <div
              className="h-full bg-[var(--ink)] transition-all duration-300"
              style={{ width: `${completedPct}%` }}
            />
            <div
              className="h-full bg-[var(--green-ink)] transition-all duration-300"
              style={{ width: `${plannedPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--ink-secondary)] tabular-nums">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[var(--ink)]" />
                Đã học: {summary.completedTotalCredits} TC
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[var(--green-ink)]" />
                Đã xếp: {summary.plannedUniqueCredits} TC
              </span>
            </div>
            {summary.totalWarnings > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--amber-ink)]">
                <AlertTriangle className="h-3 w-3" />
                {summary.totalWarnings} lưu ý
              </span>
            )}
          </div>
        </div>

        {/* Collapsible Requirement Groups Breakdown */}
        {showGroups && (
          <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
            {summary.groups.map((g) => {
              const total = g.completedCredits + g.plannedCredits;
              return (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-[12px]"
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
                      <div className="text-[11px] text-[var(--ink-secondary)] pl-5 mt-0.5">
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

      {/* TOOLBAR */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[14.5px] font-bold text-[var(--ink)]">
          Các học kỳ dự kiến ({plan.length})
        </h2>
        <div className="flex items-center gap-1.5">
          {plan.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmLoadSample(true)}
              className="rounded-full bg-[var(--surface-pill)] px-2.5 py-1.5 text-[11.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)]"
            >
              Nạp mẫu
            </button>
          )}
          <button
            type="button"
            onClick={() => setAddingTerm((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-bg)] px-3 py-1.5 text-[12px] font-semibold text-[var(--accent-ink)] active:scale-[0.97]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm kỳ</span>
          </button>
        </div>
      </div>

      {/* Confirm overwrite with 11-term sample */}
      {confirmLoadSample && (
        <div className="rounded-xl border border-[var(--border-input)] bg-[var(--surface-subtle)] p-3.5 space-y-2.5">
          <p className="text-[12.5px] text-[var(--ink)] leading-relaxed">
            Nạp lại <strong>lộ trình mẫu 11 học kỳ</strong> của CTU (tự động bỏ qua các
            môn bạn đã hoàn thành ở Bảng điểm)? Kế hoạch dự kiến hiện tại sẽ được thay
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

      {/* Inline Add Term Form */}
      {addingTerm && (
        <div className="rounded-xl border border-[var(--border-input)] bg-[var(--surface)] p-3 flex items-center gap-2">
          <input
            type="text"
            value={newTermTitle}
            onChange={(e) => setNewTermTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAddTerm();
            }}
            placeholder={`Vd: HK1 · 2026–2027`}
            className="flex-1 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
          />
          <button
            type="button"
            onClick={handleAddTerm}
            className="rounded-xl bg-[var(--accent-bg)] px-3.5 py-2 text-[12.5px] font-semibold text-[var(--accent-ink)] shrink-0"
          >
            Tạo
          </button>
          <button
            type="button"
            onClick={() => setAddingTerm(false)}
            aria-label="Hủy"
            className="text-[var(--ink-muted)] p-1"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* EMPTY STATE */}
      {plan.length === 0 && !addingTerm && (
        <div className="rounded-2xl border border-dashed border-[var(--border-input)] px-5 py-7 text-center space-y-3">
          <Layers className="mx-auto h-7 w-7 text-[var(--ink-muted)]" />
          <div>
            <p className="text-[14px] font-bold text-[var(--ink)]">
              Chưa có kế hoạch học tập
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
              Bạn có thể nạp nhanh lộ trình tham khảo 11 học kỳ (tự bỏ các môn đã học ở
              Bảng điểm) rồi tự do dời môn, hoặc tự thêm từng học kỳ theo ý mình.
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
              onClick={() => setAddingTerm(true)}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-pill)] px-4 py-2 text-[12.5px] font-semibold text-[var(--ink)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tự xếp từ đầu</span>
            </button>
          </div>
        </div>
      )}

      {/* PLANNED SEMESTER CARDS */}
      <div className="space-y-3">
        {summary.semesters.map((semEval, idx) => {
          const sem = semEval.semester;
          const isCollapsed = !!collapsedIds[sem.id];
          const isPickerOpen = pickerSemId === sem.id;

          return (
            <div
              key={sem.id}
              className="rounded-2xl bg-[var(--surface-subtle)] p-3.5 space-y-2.5"
            >
              {/* Semester Header */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedIds((prev) => ({
                      ...prev,
                      [sem.id]: !prev[sem.id],
                    }))
                  }
                  className="flex flex-1 items-center gap-2 text-left min-w-0"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--surface-elevated)] text-[var(--ink-secondary)]">
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${
                        isCollapsed ? '-rotate-90' : ''
                      }`}
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[14px] font-bold text-[var(--ink)] truncate">
                        {sem.title}
                      </span>
                      {semEval.warningCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--amber-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--amber-ink)] tabular-nums">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          {semEval.warningCount}
                        </span>
                      )}
                    </div>
                    <div className="text-[11.5px] text-[var(--ink-secondary)] tabular-nums">
                      <strong className="font-semibold text-[var(--ink-strong)]">
                        {semEval.totalCredits} TC
                      </strong>{' '}
                      · {sem.courses.length} môn · Tích lũy →{' '}
                      <strong className="font-semibold text-[var(--ink-strong)]">
                        {semEval.creditsAfterTerm} TC
                      </strong>
                    </div>
                  </div>
                </button>

                {/* Reorder & Delete Term */}
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveTermOrder(idx, -1)}
                    aria-label="Đưa học kỳ lên"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] disabled:opacity-25"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === summary.semesters.length - 1}
                    onClick={() => handleMoveTermOrder(idx, 1)}
                    aria-label="Đưa học kỳ xuống"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)] disabled:opacity-25"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {!isCollapsed && (
                <div className="space-y-2">
                  {/* Planned Courses List */}
                  {semEval.courses.length > 0 && (
                    <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl bg-[var(--surface-elevated)]">
                      {semEval.courses.map(({ course, alreadyCompleted, warnings }) => (
                        <div key={course.id} className="px-3 py-2.5 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {course.code && (
                                  <span className="rounded bg-[var(--surface-pill)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--ink-strong)] tabular-nums">
                                    {course.code}
                                  </span>
                                )}
                                <span className="text-[11px] font-semibold text-[var(--ink-secondary)] tabular-nums">
                                  {course.credits} TC
                                </span>
                                {course.isConditional && (
                                  <span className="text-[10.5px] font-semibold text-[var(--amber-ink)]">
                                    (*)
                                  </span>
                                )}
                                {alreadyCompleted && (
                                  <span className="rounded bg-[var(--green-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--green-ink)]">
                                    Đã học
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 text-[13px] font-semibold text-[var(--ink)] leading-snug">
                                {course.name}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {plan.length > 1 && (
                                <select
                                  aria-label="Chuyển sang học kỳ khác"
                                  value={sem.id}
                                  onChange={(e) =>
                                    handleMoveCourseToTerm(
                                      sem.id,
                                      course.id,
                                      e.target.value
                                    )
                                  }
                                  className="max-w-[92px] truncate rounded-lg bg-[var(--surface-pill)] px-1.5 py-1 text-[11px] font-medium text-[var(--ink-secondary)] outline-none"
                                >
                                  {plan.map((targetSem) => (
                                    <option key={targetSem.id} value={targetSem.id}>
                                      {targetSem.id === sem.id
                                        ? 'Chuyển...'
                                        : `→ ${targetSem.title}`}
                                    </option>
                                  ))}
                                </select>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveCourse(sem.id, course.id)}
                                aria-label="Xóa môn khỏi kỳ"
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--red-bg)] hover:text-[var(--red-strong)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Soft warnings citing sample plan */}
                          {warnings.length > 0 && (
                            <div className="space-y-1">
                              {warnings.map((w, wIdx) => (
                                <div
                                  key={wIdx}
                                  className="flex items-start gap-1.5 rounded-lg bg-[var(--amber-bg)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--amber-ink)] leading-snug"
                                >
                                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                  <span>{w}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Inline Course Picker */}
                  {isPickerOpen ? (
                    <div className="rounded-xl border border-[var(--border-input)] bg-[var(--surface)] p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[12.5px] font-bold text-[var(--ink)]">
                          Thêm môn vào {sem.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPickerSemId(null)}
                          aria-label="Đóng"
                          className="text-[var(--ink-muted)] hover:text-[var(--ink)]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: 'required', label: 'Bắt buộc' },
                            { id: 'elective', label: 'Tự chọn' },
                            { id: 'all', label: 'Tất cả' },
                            { id: 'custom', label: 'Ngoài ngành' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setPickerFilter(f.id)}
                            className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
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
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={customName}
                            onChange={(e) => setCustomName(e.target.value)}
                            placeholder="Tên học phần ngoài ngành..."
                            className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
                          />
                          <div className="grid grid-cols-[1fr_76px] gap-2">
                            <input
                              type="text"
                              value={customCode}
                              onChange={(e) =>
                                setCustomCode(e.target.value.toUpperCase())
                              }
                              placeholder="Mã HP (tùy chọn)"
                              className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13px] uppercase text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
                            />
                            <input
                              type="text"
                              inputMode="numeric"
                              value={customCredits}
                              onChange={(e) =>
                                setCustomCredits(e.target.value.replace(/[^\d]/g, ''))
                              }
                              placeholder="TC"
                              className="w-full rounded-xl bg-[var(--surface-subtle)] px-2 py-2 text-center text-[13px] font-semibold text-[var(--ink)] tabular-nums outline-none"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--ink-secondary)]">
                              <input
                                type="checkbox"
                                checked={customConditional}
                                onChange={(e) =>
                                  setCustomConditional(e.target.checked)
                                }
                                className="h-3.5 w-3.5 rounded accent-[var(--accent-bg)]"
                              />
                              <span>Học phần điều kiện (*)</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => handleAddCustomCourse(sem.id)}
                              className="rounded-xl bg-[var(--accent-bg)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--accent-ink)]"
                            >
                              Thêm
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="relative">
                            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--ink-muted)]" />
                            <input
                              type="text"
                              value={pickerQuery}
                              onChange={(e) => setPickerQuery(e.target.value)}
                              placeholder="Tìm mã hoặc tên môn chưa xếp..."
                              className="w-full rounded-xl bg-[var(--surface-subtle)] py-2 pl-8 pr-3 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
                            />
                          </div>

                          <div className="max-h-52 overflow-y-auto divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-hairline)]">
                            {pickerCourses.length === 0 ? (
                              <div className="px-3 py-4 text-center text-[12px] text-[var(--ink-muted)]">
                                Không còn môn phù hợp (các môn đã học hoặc đã xếp sẽ tự
                                ẩn).
                              </div>
                            ) : (
                              pickerCourses.map((c, cIdx) => (
                                <button
                                  key={`${c.code}-${cIdx}`}
                                  type="button"
                                  onClick={() => handleAddCurriculumCourse(sem.id, c)}
                                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[var(--surface-subtle)] active:bg-[var(--surface-pill)]"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[11px] font-bold text-[var(--ink-strong)] tabular-nums">
                                        {c.code}
                                      </span>
                                      <span className="text-[10.5px] text-[var(--ink-muted)]">
                                        {c.isRequired ? 'Bắt buộc' : 'Tự chọn'}
                                      </span>
                                    </div>
                                    <div className="truncate text-[12.5px] font-medium text-[var(--ink)]">
                                      {c.name}
                                    </div>
                                  </div>
                                  <span className="shrink-0 rounded-full bg-[var(--surface-pill)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink)] tabular-nums">
                                    + {c.credits} TC
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPickerSemId(sem.id);
                          setPickerQuery('');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[var(--surface-elevated)] px-3 py-1.5 text-[12px] font-semibold text-[var(--ink)] border border-[var(--border-input)] active:scale-[0.98]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Thêm môn</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteTerm(sem.id)}
                        className="text-[11.5px] font-medium text-[var(--ink-muted)] hover:text-[var(--red-strong)] px-2 py-1"
                      >
                        Xóa kỳ
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
