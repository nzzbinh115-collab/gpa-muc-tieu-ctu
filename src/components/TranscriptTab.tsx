import { useState, useMemo } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  MessageSquareText,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  calculateTranscriptSummary,
  getCtuRank,
  score10ToCtuGrade,
  type CourseRecord,
  type SemesterRecord,
  type SpecialGrade,
} from '../lib/ctuGpa';
import {
  searchCurriculum,
  VLKT_PROGRAM_GPA_CREDITS,
  VLKT_PROGRAM_TOTAL_CREDITS,
  type CurriculumCourse,
} from '../data/vlktCurriculum';
import { GpaTrendChart } from './GpaTrendChart';
import { CourseReviewSheet } from './CourseReviewSheet';

interface TranscriptTabProps {
  semesters: SemesterRecord[];
  setSemesters: (v: SemesterRecord[]) => void;
  onSyncToPlan: (gpa: number, gpaCredits: number) => void;
}

const ACADEMIC_YEARS = [
  '2023-2024',
  '2024-2025',
  '2025-2026',
  '2026-2027',
  '2027-2028',
  '2028-2029',
  '2029-2030',
];

type GradeInputType = 'score' | SpecialGrade;

const GRADE_TYPE_OPTIONS: {
  id: GradeInputType;
  label: string;
  hint: string;
}[] = [
  { id: 'score', label: 'Điểm số', hint: '' },
  {
    id: 'M',
    label: 'M',
    hint: 'Miễn học phần — cộng tín chỉ vào tổng tích lũy, không tính GPA.',
  },
  {
    id: 'I',
    label: 'I',
    hint: 'Chưa hoàn thành (hoãn thi) — tạm không tính tín chỉ và GPA.',
  },
  {
    id: 'W',
    label: 'W',
    hint: 'Rút học phần đúng quy định — không tính tín chỉ và GPA.',
  },
];

interface CourseDraft {
  editingId: string | null;
  code: string;
  name: string;
  creditsStr: string;
  gradeType: GradeInputType;
  score10Str: string;
  isConditional: boolean;
}

const EMPTY_DRAFT: CourseDraft = {
  editingId: null,
  code: '',
  name: '',
  creditsStr: '3',
  gradeType: 'score',
  score10Str: '',
  isConditional: false,
};

function parseDecimal(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function TranscriptTab({
  semesters,
  setSemesters,
  onSyncToPlan,
}: TranscriptTabProps) {
  const [addingSemester, setAddingSemester] = useState(false);
  const [newYear, setNewYear] = useState('2025-2026');
  const [newTerm, setNewTerm] = useState<1 | 2 | 3>(1);
  const [semesterError, setSemesterError] = useState('');

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [activeFormSemId, setActiveFormSemId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CourseDraft>(EMPTY_DRAFT);
  const [searchFocused, setSearchFocused] = useState(false);
  const [draftError, setDraftError] = useState('');

  const [filterOnlyReviewed, setFilterOnlyReviewed] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<{
    semId: string;
    semLabel: string;
    course: CourseRecord;
  } | null>(null);

  const summary = useMemo(() => calculateTranscriptSummary(semesters), [semesters]);

  // Hiển thị học kỳ mới nhất lên đầu danh sách (biểu đồ bên trên vẫn chạy xuôi từ cũ -> mới)
  const displaySemesters = useMemo(
    () => [...summary.semesters].reverse(),
    [summary.semesters]
  );

  const isSemesterExpanded = (semId: string, displayIdx: number) => {
    if (filterOnlyReviewed) return true;
    if (semId in expandedIds) return expandedIds[semId];
    return displayIdx === 0; // Mặc định chỉ mở kỳ mới nhất, kỳ cũ thu gọn
  };

  const allExpanded =
    displaySemesters.length > 0 &&
    displaySemesters.every((s, idx) => isSemesterExpanded(s.semester.id, idx));

  const handleToggleAll = () => {
    const nextVal = !allExpanded;
    const nextMap: Record<string, boolean> = {};
    for (const s of displaySemesters) {
      nextMap[s.semester.id] = nextVal;
    }
    setExpandedIds(nextMap);
  };

  const reviewedCount = useMemo(
    () =>
      semesters.reduce(
        (sum, s) =>
          sum +
          s.courses.filter((c) => Boolean(c.review?.trim() || c.lecturer?.trim())).length,
        0
      ),
    [semesters]
  );

  const suggestions = useMemo(() => {
    const query = draft.name.trim() || draft.code.trim();
    return searchCurriculum(query, 7);
  }, [draft.name, draft.code]);

  const previewScore = parseDecimal(draft.score10Str);
  const previewGrade =
    previewScore !== null && previewScore >= 0 && previewScore <= 10
      ? score10ToCtuGrade(previewScore)
      : null;

  const handleCreateSemester = () => {
    const exists = semesters.some(
      (s) => s.academicYear === newYear && s.term === newTerm
    );
    if (exists) {
      setSemesterError(`HK${newTerm} · ${newYear.replace('-', '–')} đã tồn tại.`);
      return;
    }
    const newSem: SemesterRecord = {
      id: `sem-${Date.now()}`,
      academicYear: newYear,
      term: newTerm,
      courses: [],
    };
    setSemesters([...semesters, newSem]);
    setExpandedIds((prev) => ({ ...prev, [newSem.id]: true }));
    setAddingSemester(false);
    setSemesterError('');
    setActiveFormSemId(newSem.id);
    setDraft(EMPTY_DRAFT);
  };

  const handleDeleteSemester = (semId: string) => {
    setSemesters(semesters.filter((s) => s.id !== semId));
    if (activeFormSemId === semId) {
      setActiveFormSemId(null);
    }
  };

  const toggleExpand = (semId: string, displayIdx: number) => {
    const current = isSemesterExpanded(semId, displayIdx);
    setExpandedIds((prev) => ({ ...prev, [semId]: !current }));
  };

  const openAddCourse = (semId: string) => {
    setExpandedIds((prev) => ({ ...prev, [semId]: true }));
    setActiveFormSemId(semId);
    setDraft(EMPTY_DRAFT);
    setDraftError('');
  };

  const openEditCourse = (semId: string, course: CourseRecord) => {
    setExpandedIds((prev) => ({ ...prev, [semId]: true }));
    setActiveFormSemId(semId);
    setDraft({
      editingId: course.id,
      code: course.code,
      name: course.name,
      creditsStr: String(course.credits),
      gradeType: course.specialGrade ?? 'score',
      score10Str: course.specialGrade ? '' : String(course.score10),
      isConditional: course.isConditional,
    });
    setDraftError('');
  };

  const handlePickSuggestion = (course: CurriculumCourse) => {
    setDraft((prev) => ({
      ...prev,
      code: course.code,
      name: course.name,
      creditsStr: String(course.credits),
      isConditional: course.isConditional,
    }));
    setSearchFocused(false);
    setDraftError('');
  };

  const handleSaveCourse = (semId: string) => {
    const name = draft.name.trim();
    const code = draft.code.trim().toUpperCase();
    const credits = parseInt(draft.creditsStr, 10);
    const isSpecial = draft.gradeType !== 'score';
    const score10 = isSpecial ? 0 : parseDecimal(draft.score10Str);

    if (!name) {
      setDraftError('Vui lòng nhập tên học phần.');
      return;
    }
    if (!Number.isFinite(credits) || credits < 1 || credits > 15) {
      setDraftError('Số tín chỉ phải từ 1 đến 15.');
      return;
    }
    if (!isSpecial && (score10 === null || score10 < 0 || score10 > 10)) {
      setDraftError('Điểm thang 10 phải từ 0 đến 10.');
      return;
    }

    setSemesters(
      semesters.map((s) => {
        if (s.id !== semId) return s;
        if (draft.editingId) {
          return {
            ...s,
            courses: s.courses.map((c) => {
              if (c.id !== draft.editingId) return c;
              const updated: CourseRecord = {
                id: c.id,
                code,
                name,
                credits,
                score10: score10 ?? 0,
                isConditional: draft.isConditional,
                ...(isSpecial ? { specialGrade: draft.gradeType as SpecialGrade } : {}),
                ...(c.lecturer ? { lecturer: c.lecturer } : {}),
                ...(c.review ? { review: c.review } : {}),
              };
              return updated;
            }),
          };
        }
        const created: CourseRecord = {
          id: `course-${Date.now()}`,
          code,
          name,
          credits,
          score10: score10 ?? 0,
          isConditional: draft.isConditional,
          ...(isSpecial ? { specialGrade: draft.gradeType as SpecialGrade } : {}),
        };
        return { ...s, courses: [...s.courses, created] };
      })
    );

    setDraft(EMPTY_DRAFT);
    setDraftError('');
    if (draft.editingId) {
      setActiveFormSemId(null);
    }
  };

  const handleDeleteCourse = (semId: string, courseId: string) => {
    setSemesters(
      semesters.map((s) =>
        s.id === semId
          ? { ...s, courses: s.courses.filter((c) => c.id !== courseId) }
          : s
      )
    );
  };

  const handleSaveReview = (lecturer: string, review: string) => {
    if (!reviewTarget) return;
    const { semId, course } = reviewTarget;
    setSemesters(
      semesters.map((s) => {
        if (s.id !== semId) return s;
        return {
          ...s,
          courses: s.courses.map((c) => {
            if (c.id !== course.id) return c;
            const next: CourseRecord = { ...c };
            if (lecturer) next.lecturer = lecturer;
            else delete next.lecturer;
            if (review) next.review = review;
            else delete next.review;
            return next;
          }),
        };
      })
    );
  };

  return (
    <div className="px-5 pt-5 pb-8 space-y-5">
      {/* OVERALL SUMMARY */}
      <section className="rounded-2xl bg-[var(--surface-subtle)] p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[12.5px] font-medium text-[var(--ink-secondary)]">
              GPA tích lũy (loại học phần *)
            </span>
            <div className="mt-1 flex items-baseline gap-2 tabular-nums">
              <span className="text-[30px] font-bold tracking-[-0.025em] text-[var(--ink)] leading-none">
                {summary.overallGpa.toFixed(2)}
              </span>
              <span className="text-[13.5px] font-semibold text-[var(--ink-strong)]">
                {summary.overallGpaCredits > 0 ? getCtuRank(summary.overallGpa) : '—'}
              </span>
            </div>
          </div>

          {summary.overallGpaCredits > 0 && (
            <button
              type="button"
              onClick={() =>
                onSyncToPlan(summary.overallGpa, summary.overallGpaCredits)
              }
              className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-bg)] px-3 py-1.5 text-[12px] font-semibold text-[var(--accent-ink)] active:scale-[0.97] transition-transform shrink-0"
            >
              <span>Đưa sang Kế hoạch</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 tabular-nums">
          <div className="rounded-xl bg-[var(--surface-elevated)] px-3 py-2.5">
            <div className="text-[11.5px] text-[var(--ink-secondary)]">
              Tín chỉ tính GPA
            </div>
            <div className="mt-0.5 text-[15px] font-bold text-[var(--ink)]">
              {summary.overallGpaCredits}
              <span className="text-[12px] font-normal text-[var(--ink-muted)]">
                {' '}
                / {VLKT_PROGRAM_GPA_CREDITS} TC
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[var(--surface-elevated)] px-3 py-2.5">
            <div className="text-[11.5px] text-[var(--ink-secondary)]">
              Tổng tích lũy (gồm *)
            </div>
            <div className="mt-0.5 text-[15px] font-bold text-[var(--ink)]">
              {summary.overallTotalCredits}
              <span className="text-[12px] font-normal text-[var(--ink-muted)]">
                {' '}
                / {VLKT_PROGRAM_TOTAL_CREDITS} TC
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* TREND CHART */}
      <GpaTrendChart semesters={summary.semesters} />

      {/* ADD SEMESTER BAR */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-bold text-[var(--ink)]">
            Danh sách học kỳ ({summary.semesters.length})
          </h2>
          <div className="flex items-center gap-1.5">
            {displaySemesters.length >= 2 && !filterOnlyReviewed && (
              <button
                type="button"
                onClick={handleToggleAll}
                className="rounded-full px-2.5 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-pill)] transition-colors"
              >
                {allExpanded ? 'Thu gọn hết' : 'Mở hết'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setAddingSemester((prev) => !prev);
                setSemesterError('');
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-pill)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--ink)] hover:bg-[var(--surface-pill-hover)] active:scale-[0.97] transition-all"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm học kỳ</span>
            </button>
          </div>
        </div>

        {/* Review filter bar (shown when at least 1 review exists) */}
        {reviewedCount > 0 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterOnlyReviewed(false)}
              className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                !filterOnlyReviewed
                  ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                  : 'bg-[var(--surface-pill)] text-[var(--ink-secondary)]'
              }`}
            >
              Tất cả
            </button>
            <button
              type="button"
              onClick={() => setFilterOnlyReviewed(true)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-semibold tabular-nums transition-colors ${
                filterOnlyReviewed
                  ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                  : 'bg-[var(--surface-pill)] text-[var(--ink-secondary)]'
              }`}
            >
              <MessageSquareText className="h-3 w-3" />
              <span>Có đánh giá ({reviewedCount})</span>
            </button>
          </div>
        )}

        {addingSemester && (
          <div className="rounded-2xl border border-[var(--border-input)] bg-[var(--surface)] p-3.5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                  Năm học
                </label>
                <select
                  value={newYear}
                  onChange={(e) => {
                    setNewYear(e.target.value);
                    setSemesterError('');
                  }}
                  className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13.5px] font-semibold text-[var(--ink)] tabular-nums outline-none"
                >
                  {ACADEMIC_YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y.replace('-', '–')}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                  Học kỳ
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 2, 3] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setNewTerm(t);
                        setSemesterError('');
                      }}
                      className={`rounded-xl py-2 text-[13px] font-semibold transition-colors ${
                        newTerm === t
                          ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                          : 'bg-[var(--surface-subtle)] text-[var(--ink-strong)]'
                      }`}
                    >
                      HK{t}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {semesterError && (
              <p className="text-[12px] font-medium text-[var(--red-strong)]">
                {semesterError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddingSemester(false)}
                className="rounded-xl px-3.5 py-2 text-[13px] font-medium text-[var(--ink-secondary)]"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleCreateSemester}
                className="rounded-xl bg-[var(--accent-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--accent-ink)] active:scale-[0.98]"
              >
                Tạo học kỳ
              </button>
            </div>
          </div>
        )}

        {/* EMPTY STATE */}
        {summary.semesters.length === 0 && !addingSemester && (
          <div className="rounded-2xl border border-dashed border-[var(--border-input)] px-5 py-8 text-center">
            <BookOpen className="mx-auto h-7 w-7 text-[var(--ink-muted)]" />
            <p className="mt-2.5 text-[14px] font-semibold text-[var(--ink)]">
              Chưa có học kỳ nào
            </p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
              Thêm HK1 – HK3 để lưu điểm các môn đã học. App đã nạp sẵn 98 học phần
              ngành Vật lý kỹ thuật CTU và tự loại môn điều kiện (*).
            </p>
            <button
              type="button"
              onClick={() => setAddingSemester(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--accent-ink)] active:scale-[0.97]"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm học kỳ đầu tiên</span>
            </button>
          </div>
        )}

        {/* SEMESTER CARDS (newest first, older collapsed by default) */}
        {displaySemesters.map((item, displayIdx) => {
          const sem = item.semester;
          const visibleCourses = filterOnlyReviewed
            ? sem.courses.filter((c) => Boolean(c.review?.trim() || c.lecturer?.trim()))
            : sem.courses;

          if (filterOnlyReviewed && visibleCourses.length === 0) {
            return null;
          }

          const isExpanded = isSemesterExpanded(sem.id, displayIdx);
          const isFormOpen = activeFormSemId === sem.id;

          return (
            <div
              key={sem.id}
              className="rounded-2xl bg-[var(--surface-subtle)] p-3.5 space-y-3"
            >
              {/* Semester Header */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleExpand(sem.id, displayIdx)}
                  aria-expanded={isExpanded}
                  className="flex-1 text-left min-w-0 py-0.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--surface-elevated)] text-[var(--ink-secondary)]">
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform duration-150 ${
                          isExpanded ? '' : '-rotate-90'
                        }`}
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14.5px] font-bold text-[var(--ink)] tabular-nums truncate">
                        {item.fullLabel}
                      </div>
                      <div className="text-[11.5px] text-[var(--ink-secondary)] tabular-nums truncate">
                        <strong className="font-semibold text-[var(--ink-strong)]">
                          {item.totalCredits} TC
                        </strong>
                        {item.conditionalCredits > 0 && (
                          <span> ({item.gpaCredits} GPA)</span>
                        )}
                        <span> · {sem.courses.length} môn</span>
                      </div>
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                  <div className="rounded-xl bg-[var(--surface-elevated)] px-2.5 py-1 text-right">
                    <div className="text-[10px] text-[var(--ink-secondary)]">
                      GPA kỳ
                    </div>
                    <div className="text-[13.5px] font-bold text-[var(--green-ink)]">
                      {item.semesterGpa !== null ? item.semesterGpa.toFixed(2) : '—'}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-elevated)] px-2.5 py-1 text-right">
                    <div className="text-[10px] text-[var(--ink-secondary)]">
                      Tích lũy
                    </div>
                    <div className="text-[13.5px] font-bold text-[var(--ink)]">
                      {item.cumulativeGpa !== null
                        ? item.cumulativeGpa.toFixed(2)
                        : '—'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Semester Body */}
              {isExpanded && (
                <div className="space-y-2.5">
                  {visibleCourses.length > 0 && (
                    <div className="divide-y divide-[var(--border-subtle)] overflow-hidden rounded-xl bg-[var(--surface-elevated)]">
                      {visibleCourses.map((course) => {
                        const special = course.specialGrade;
                        const grade = special ? null : score10ToCtuGrade(course.score10);
                        const hasReview = Boolean(
                          course.review?.trim() || course.lecturer?.trim()
                        );
                        return (
                          <div
                            key={course.id}
                            className="flex items-center justify-between gap-2 px-3 py-2.5"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setReviewTarget({
                                  semId: sem.id,
                                  semLabel: item.shortLabel,
                                  course,
                                })
                              }
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {course.code && (
                                  <span className="rounded bg-[var(--surface-pill)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--ink-strong)] tabular-nums">
                                    {course.code}
                                  </span>
                                )}
                                {course.isConditional && (
                                  <span className="rounded bg-[var(--amber-bg)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--amber-ink)]">
                                    * Không tính GPA
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 truncate text-[13.5px] font-semibold text-[var(--ink)]">
                                {course.name}
                              </div>
                              <div className="mt-0.5 truncate text-[12px] text-[var(--ink-secondary)] tabular-nums">
                                {course.credits} TC ·{' '}
                                {special === 'M' ? (
                                  <span>Miễn học phần</span>
                                ) : special === 'I' ? (
                                  <span>Chưa hoàn thành</span>
                                ) : special === 'W' ? (
                                  <span>Rút học phần</span>
                                ) : (
                                  <>
                                    Thang 10:{' '}
                                    <strong className="font-semibold text-[var(--ink-strong)]">
                                      {course.score10.toFixed(1)}
                                    </strong>
                                  </>
                                )}
                                {course.lecturer && (
                                  <span> · GV: {course.lecturer}</span>
                                )}
                              </div>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              <div className="text-right tabular-nums mr-1 min-w-[34px]">
                                {special ? (
                                  <>
                                    <div
                                      className={`text-[14px] font-bold ${
                                        special === 'M'
                                          ? 'text-[var(--teal-ink)]'
                                          : special === 'I'
                                            ? 'text-[var(--amber-ink)]'
                                            : 'text-[var(--ink-secondary)]'
                                      }`}
                                    >
                                      {special}
                                    </div>
                                    <div className="text-[10.5px] text-[var(--ink-muted)]">
                                      {special === 'M'
                                        ? 'Miễn'
                                        : special === 'I'
                                          ? 'Hoãn'
                                          : 'Rút'}
                                    </div>
                                  </>
                                ) : (
                                  grade && (
                                    <>
                                      <div
                                        className={`text-[14px] font-bold ${
                                          grade.letter === 'F'
                                            ? 'text-[var(--red-strong)]'
                                            : grade.gpa4 >= 3.5
                                              ? 'text-[var(--green-ink)]'
                                              : 'text-[var(--ink)]'
                                        }`}
                                      >
                                        {grade.letter}
                                      </div>
                                      <div className="text-[11.5px] text-[var(--ink-secondary)]">
                                        {grade.gpa4.toFixed(1)}
                                      </div>
                                    </>
                                  )
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setReviewTarget({
                                    semId: sem.id,
                                    semLabel: item.shortLabel,
                                    course,
                                  })
                                }
                                aria-label="Đánh giá môn học"
                                className={`relative flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                                  hasReview
                                    ? 'text-[var(--green-ink)] bg-[var(--green-bg)]'
                                    : 'text-[var(--ink-muted)] hover:bg-[var(--surface-pill)] hover:text-[var(--ink)]'
                                }`}
                              >
                                <MessageSquareText className="h-3.5 w-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => openEditCourse(sem.id, course)}
                                aria-label="Sửa môn học"
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-pill)] hover:text-[var(--ink)]"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCourse(sem.id, course.id)}
                                aria-label="Xóa môn học"
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--red-bg)] hover:text-[var(--red-strong)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* INLINE ADD / EDIT COURSE FORM */}
                  {isFormOpen ? (
                    <div className="rounded-xl border border-[var(--border-input)] bg-[var(--surface)] p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-bold text-[var(--ink)]">
                          {draft.editingId ? 'Sửa môn học' : 'Thêm môn vào kỳ'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveFormSemId(null);
                            setDraftError('');
                          }}
                          aria-label="Đóng form"
                          className="text-[var(--ink-muted)] hover:text-[var(--ink)]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Searchable Course Name + Autocomplete */}
                      <div className="relative">
                        <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                          Tên môn học (gõ để tìm trong CTĐT hoặc nhập tự do)
                        </label>
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--ink-muted)]" />
                          <input
                            type="text"
                            value={draft.name}
                            onFocus={() => setSearchFocused(true)}
                            onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                            onChange={(e) => {
                              setDraft((prev) => ({ ...prev, name: e.target.value }));
                              setSearchFocused(true);
                              setDraftError('');
                            }}
                            placeholder="Vd: Điện từ học, TN261, Anh văn..."
                            className="w-full rounded-xl bg-[var(--surface-subtle)] py-2.5 pl-8 pr-3 text-[13.5px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
                          />
                        </div>

                        {searchFocused && suggestions.length > 0 && (
                          <div className="mt-1.5 max-h-52 overflow-y-auto rounded-xl border border-[var(--border-input)] bg-[var(--surface-elevated)] shadow-lg divide-y divide-[var(--border-subtle)]">
                            {suggestions.map((c, idx) => (
                              <button
                                key={`${c.code}-${idx}`}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handlePickSuggestion(c);
                                }}
                                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[var(--surface-subtle)] active:bg-[var(--surface-pill)]"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[11px] font-bold text-[var(--ink-strong)] tabular-nums">
                                      {c.code}
                                    </span>
                                    {c.isConditional && (
                                      <span className="rounded bg-[var(--amber-bg)] px-1 text-[10px] font-semibold text-[var(--amber-ink)]">
                                        * ĐK
                                      </span>
                                    )}
                                  </div>
                                  <div className="truncate text-[13px] font-medium text-[var(--ink)]">
                                    {c.name}
                                  </div>
                                </div>
                                <span className="shrink-0 text-[12px] font-semibold text-[var(--ink-secondary)] tabular-nums">
                                  {c.credits} TC
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Grade Type Selector: Điểm số / M / I / W */}
                      <div>
                        <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                          Loại điểm
                        </label>
                        <div className="grid grid-cols-4 gap-1.5">
                          {GRADE_TYPE_OPTIONS.map((opt) => {
                            const active = draft.gradeType === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  setDraft((prev) => ({
                                    ...prev,
                                    gradeType: opt.id,
                                  }));
                                  setDraftError('');
                                }}
                                className={`rounded-xl py-1.5 text-[12.5px] font-semibold transition-colors ${
                                  active
                                    ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                                    : 'bg-[var(--surface-subtle)] text-[var(--ink-strong)]'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                        {draft.gradeType !== 'score' && (
                          <p className="mt-1.5 text-[11.5px] text-[var(--ink-secondary)]">
                            {
                              GRADE_TYPE_OPTIONS.find((o) => o.id === draft.gradeType)
                                ?.hint
                            }
                          </p>
                        )}
                      </div>

                      {/* Code, Credits, and Score 10 (only when gradeType === 'score') */}
                      <div
                        className={`grid gap-2 ${
                          draft.gradeType === 'score'
                            ? 'grid-cols-[1fr_72px_88px]'
                            : 'grid-cols-[1fr_88px]'
                        }`}
                      >
                        <div>
                          <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                            Mã môn
                          </label>
                          <input
                            type="text"
                            value={draft.code}
                            onFocus={() => setSearchFocused(true)}
                            onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                code: e.target.value.toUpperCase(),
                              }))
                            }
                            placeholder="TN261"
                            className="w-full rounded-xl bg-[var(--surface-subtle)] px-2.5 py-2 text-[13.5px] font-medium text-[var(--ink)] uppercase placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                            Tín chỉ
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={draft.creditsStr}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                creditsStr: e.target.value.replace(/[^\d]/g, ''),
                              }))
                            }
                            placeholder="3"
                            className="w-full rounded-xl bg-[var(--surface-subtle)] px-2 py-2 text-center text-[13.5px] font-semibold text-[var(--ink)] tabular-nums outline-none focus:ring-1 focus:ring-[var(--ink)]"
                          />
                        </div>

                        {draft.gradeType === 'score' && (
                          <div>
                            <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                              Điểm hệ 10
                            </label>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={draft.score10Str}
                              onChange={(e) => {
                                setDraft((prev) => ({
                                  ...prev,
                                  score10Str: e.target.value,
                                }));
                                setDraftError('');
                              }}
                              placeholder="8.5"
                              className="w-full rounded-xl bg-[var(--surface-subtle)] px-2 py-2 text-center text-[13.5px] font-bold text-[var(--ink)] tabular-nums placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
                            />
                          </div>
                        )}
                      </div>

                      {/* Live conversion preview & conditional toggle */}
                      <div className="flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 text-[12px] text-[var(--ink-strong)] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={draft.isConditional}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                isConditional: e.target.checked,
                              }))
                            }
                            className="h-4 w-4 rounded accent-[var(--accent-bg)]"
                          />
                          <span>Môn điều kiện (*) không tính GPA</span>
                        </label>

                        {draft.gradeType === 'score' && previewGrade && (
                          <span className="rounded-lg bg-[var(--green-bg)] px-2 py-0.5 text-[12px] font-bold text-[var(--green-ink)] tabular-nums shrink-0">
                            {previewGrade.letter} · {previewGrade.gpa4.toFixed(1)}
                          </span>
                        )}
                      </div>

                      {draftError && (
                        <p className="text-[12px] font-medium text-[var(--red-strong)]">
                          {draftError}
                        </p>
                      )}

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setActiveFormSemId(null)}
                          className="rounded-xl px-3 py-2 text-[12.5px] font-medium text-[var(--ink-secondary)]"
                        >
                          Đóng
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveCourse(sem.id)}
                          className="rounded-xl bg-[var(--accent-bg)] px-4 py-2 text-[12.5px] font-semibold text-[var(--accent-ink)] active:scale-[0.98]"
                        >
                          {draft.editingId ? 'Lưu thay đổi' : 'Lưu môn học'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    !filterOnlyReviewed && (
                      <div className="flex items-center justify-between pt-0.5">
                        <button
                          type="button"
                          onClick={() => openAddCourse(sem.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-[12.5px] font-semibold text-[var(--ink)] border border-[var(--border-input)] active:scale-[0.98]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Thêm môn học</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteSemester(sem.id)}
                          className="text-[12px] font-medium text-[var(--ink-muted)] hover:text-[var(--red-strong)] px-2 py-1"
                        >
                          Xóa kỳ
                        </button>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Course Review Sheet */}
      <CourseReviewSheet
        course={reviewTarget?.course ?? null}
        semesterLabel={reviewTarget?.semLabel ?? ''}
        onClose={() => setReviewTarget(null)}
        onSave={handleSaveReview}
      />
    </div>
  );
}
