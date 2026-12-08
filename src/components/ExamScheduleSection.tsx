import { useMemo, useState } from 'react';
import {
  CalendarCheck2,
  ChevronDown,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  getExamDaysRemaining,
  type ExamRecord,
  type ExamType,
} from '../lib/timetable';
import { searchCurriculum, type CurriculumCourse } from '../data/vlktCurriculum';

interface ExamScheduleSectionProps {
  exams: ExamRecord[];
  setExams: (v: ExamRecord[]) => void;
}

const EXAM_TYPES: ExamType[] = ['Cuối kỳ', 'Giữa kỳ', 'Thực hành'];

interface ExamDraft {
  editingId: string | null;
  code: string;
  name: string;
  date: string;
  time: string;
  room: string;
  type: ExamType;
  note: string;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateVi(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function ExamScheduleSection({ exams, setExams }: ExamScheduleSectionProps) {
  const [expanded, setExpanded] = useState(exams.length > 0);
  const [formOpen, setFormOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<ExamDraft>({
    editingId: null,
    code: '',
    name: '',
    date: getTodayIso(),
    time: '07:30',
    room: '',
    type: 'Cuối kỳ',
    note: '',
  });

  const sortedExams = useMemo(() => {
    return [...exams].sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return a.time.localeCompare(b.time);
    });
  }, [exams]);

  const upcomingCount = useMemo(
    () =>
      exams.filter((e) => {
        const days = getExamDaysRemaining(e.date);
        return days !== null && days >= 0;
      }).length,
    [exams]
  );

  const suggestions = useMemo(() => {
    const q = draft.name.trim() || draft.code.trim();
    return searchCurriculum(q, 5);
  }, [draft.name, draft.code]);

  const openAdd = () => {
    setExpanded(true);
    setFormOpen(true);
    setError('');
    setDraft({
      editingId: null,
      code: '',
      name: '',
      date: getTodayIso(),
      time: '07:30',
      room: '',
      type: 'Cuối kỳ',
      note: '',
    });
  };

  const openEdit = (exam: ExamRecord) => {
    setExpanded(true);
    setFormOpen(true);
    setError('');
    setDraft({
      editingId: exam.id,
      code: exam.code,
      name: exam.name,
      date: exam.date,
      time: exam.time,
      room: exam.room,
      type: exam.type,
      note: exam.note,
    });
  };

  const handlePickSuggestion = (course: CurriculumCourse) => {
    setDraft((prev) => ({ ...prev, code: course.code, name: course.name }));
    setSearchFocused(false);
    setError('');
  };

  const handleSave = () => {
    if (!draft.name.trim()) {
      setError('Vui lòng nhập tên môn thi.');
      return;
    }
    if (!draft.date) {
      setError('Vui lòng chọn ngày thi.');
      return;
    }

    const record: ExamRecord = {
      id: draft.editingId ?? `exam-${Date.now()}`,
      code: draft.code.trim().toUpperCase(),
      name: draft.name.trim(),
      date: draft.date,
      time: draft.time.trim(),
      room: draft.room.trim(),
      type: draft.type,
      note: draft.note.trim(),
    };

    if (draft.editingId) {
      setExams(exams.map((e) => (e.id === draft.editingId ? record : e)));
    } else {
      setExams([...exams, record]);
    }
    setFormOpen(false);
    setError('');
  };

  const handleDelete = (id: string) => {
    setExams(exams.filter((e) => e.id !== id));
  };

  return (
    <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)]">
      <div className="flex items-center justify-between gap-2 px-3.5 py-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex flex-1 items-center gap-2 text-left"
        >
          <CalendarCheck2 className="h-4 w-4 text-[var(--ink-secondary)] shrink-0" />
          <span className="text-[14px] font-bold text-[var(--ink)]">Lịch thi</span>
          {upcomingCount > 0 && (
            <span className="rounded-full bg-[var(--red-bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--red-ink)] tabular-nums">
              {upcomingCount} sắp tới
            </span>
          )}
          <ChevronDown
            className={`ml-auto h-4 w-4 text-[var(--ink-secondary)] transition-transform duration-150 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </button>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-pill)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--ink)] hover:bg-[var(--surface-pill-hover)] active:scale-[0.97]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm</span>
        </button>
      </div>

      {expanded && (
        <div className="border-t border-[var(--border-subtle)] px-3.5 pt-3 pb-3.5 space-y-2.5">
          {formOpen && (
            <div className="rounded-xl border border-[var(--border-input)] bg-[var(--surface-subtle)] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-bold text-[var(--ink)]">
                  {draft.editingId ? 'Sửa lịch thi' : 'Thêm lịch thi mới'}
                </span>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  aria-label="Đóng"
                  className="text-[var(--ink-muted)] hover:text-[var(--ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--ink-muted)]" />
                  <input
                    type="text"
                    value={draft.name}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                    onChange={(e) => {
                      setDraft((prev) => ({ ...prev, name: e.target.value }));
                      setSearchFocused(true);
                      setError('');
                    }}
                    placeholder="Tên môn thi (gõ để tìm CTĐT)..."
                    className="w-full rounded-xl bg-[var(--surface-elevated)] py-2 pl-8 pr-3 text-[13px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
                  />
                </div>
                {searchFocused && suggestions.length > 0 && (
                  <div className="mt-1 max-h-36 overflow-y-auto rounded-xl border border-[var(--border-input)] bg-[var(--surface-elevated)] shadow-lg divide-y divide-[var(--border-subtle)]">
                    {suggestions.map((c, idx) => (
                      <button
                        key={`${c.code}-${idx}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handlePickSuggestion(c);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                      >
                        <span className="truncate text-[12.5px] font-medium text-[var(--ink)]">
                          <strong className="text-[11px] text-[var(--ink-secondary)] mr-1.5">
                            {c.code}
                          </strong>
                          {c.name}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {EXAM_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, type: t }))}
                    className={`rounded-xl py-1.5 text-[12px] font-semibold transition-colors ${
                      draft.type === t
                        ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                        : 'bg-[var(--surface-elevated)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">
                    Ngày thi
                  </label>
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, date: e.target.value }))
                    }
                    className="w-full rounded-xl bg-[var(--surface-elevated)] px-2.5 py-2 text-[12.5px] font-semibold text-[var(--ink)] tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--ink-secondary)] mb-1">
                    Giờ thi
                  </label>
                  <input
                    type="time"
                    value={draft.time}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, time: e.target.value }))
                    }
                    className="w-full rounded-xl bg-[var(--surface-elevated)] px-2.5 py-2 text-[12.5px] font-semibold text-[var(--ink)] tabular-nums outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={draft.room}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, room: e.target.value }))
                  }
                  placeholder="Phòng thi (vd: 204/C1)"
                  className="w-full rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-[12.5px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
                />
                <input
                  type="text"
                  value={draft.note}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, note: e.target.value }))
                  }
                  placeholder="Ghi chú (vd: Mở tài liệu)"
                  className="w-full rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-[12.5px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none"
                />
              </div>

              {error && (
                <p className="text-[11.5px] font-medium text-[var(--red-strong)]">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl px-3 py-1.5 text-[12px] font-medium text-[var(--ink-secondary)]"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="rounded-xl bg-[var(--accent-bg)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--accent-ink)] active:scale-[0.98]"
                >
                  {draft.editingId ? 'Lưu' : 'Thêm lịch thi'}
                </button>
              </div>
            </div>
          )}

          {sortedExams.length === 0 && !formOpen ? (
            <p className="text-[12px] text-[var(--ink-secondary)] py-1">
              Chưa có lịch thi nào. Bấm <strong>Thêm</strong> để lưu ngày thi giữa kỳ /
              cuối kỳ kèm đếm ngược.
            </p>
          ) : (
            <div className="space-y-2">
              {sortedExams.map((exam) => {
                const daysLeft = getExamDaysRemaining(exam.date);
                const isPast = daysLeft !== null && daysLeft < 0;
                const isToday = daysLeft === 0;
                const isSoon = daysLeft !== null && daysLeft > 0 && daysLeft <= 3;
                const badgeText =
                  daysLeft === null
                    ? ''
                    : daysLeft < 0
                      ? 'Đã thi'
                      : daysLeft === 0
                        ? 'THI HÔM NAY'
                        : daysLeft === 1
                          ? 'THI NGÀY MAI'
                          : `Còn ${daysLeft} ngày`;

                return (
                  <div
                    key={exam.id}
                    className={`flex items-start justify-between gap-2 rounded-xl px-3.5 py-3 transition-colors ${
                      isPast
                        ? 'bg-[var(--surface-subtle)] opacity-55'
                        : isToday
                          ? 'bg-[var(--red-bg)] border-2 border-[var(--red-strong)]'
                          : isSoon
                            ? 'bg-[var(--amber-bg)] border-[1.5px] border-[var(--amber-ink)]/70'
                            : 'bg-[var(--surface-elevated)] border border-[var(--border-input)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap tabular-nums">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold tracking-[0.01em] ${
                            isPast
                              ? 'bg-[var(--surface-pill)] text-[var(--ink-muted)]'
                              : isToday
                                ? 'bg-[var(--red-strong)] text-white'
                                : isSoon
                                  ? 'bg-[var(--amber-ink)] text-white'
                                  : 'bg-[var(--green-bg)] text-[var(--green-ink)]'
                          }`}
                        >
                          {badgeText}
                        </span>
                        <span className="rounded bg-[var(--surface-pill)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--ink-strong)]">
                          {exam.type}
                        </span>
                        {exam.code && (
                          <span className="text-[11px] font-bold text-[var(--ink-secondary)]">
                            {exam.code}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 text-[14.5px] font-bold text-[var(--ink)] leading-snug">
                        {exam.name}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12.5px] tabular-nums">
                        <span
                          className={`font-bold ${
                            isToday
                              ? 'text-[var(--red-ink)]'
                              : isPast
                                ? 'text-[var(--ink-muted)]'
                                : 'text-[var(--ink)]'
                          }`}
                        >
                          {formatDateVi(exam.date)}
                          {exam.time ? ` · ${exam.time}` : ''}
                        </span>
                        {exam.room && (
                          <span className="inline-flex items-center gap-0.5 font-bold text-[var(--ink)]">
                            <MapPin className="h-3.5 w-3.5" />
                            {exam.room}
                          </span>
                        )}
                      </div>

                      {exam.note && (
                        <div className="mt-1 text-[12px] text-[var(--ink-secondary)]">
                          {exam.note}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(exam)}
                        aria-label="Sửa lịch thi"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(exam.id)}
                        aria-label="Xóa lịch thi"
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
        </div>
      )}
    </section>
  );
}
