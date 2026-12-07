import { useEffect, useState } from 'react';
import { Check, Copy, Trash2, User, X } from 'lucide-react';
import { score10ToCtuGrade, type CourseRecord } from '../lib/ctuGpa';

interface CourseReviewSheetProps {
  course: CourseRecord | null;
  semesterLabel: string;
  onClose: () => void;
  onSave: (lecturer: string, review: string) => void;
}

export function CourseReviewSheet({
  course,
  semesterLabel,
  onClose,
  onSave,
}: CourseReviewSheetProps) {
  const [lecturer, setLecturer] = useState('');
  const [review, setReview] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!course) return;
    setLecturer(course.lecturer ?? '');
    setReview(course.review ?? '');
    setCopied(false);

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
  }, [course, onClose]);

  if (!course) return null;

  const gradeLabel = course.specialGrade
    ? course.specialGrade
    : `${score10ToCtuGrade(course.score10).letter} (${course.score10.toFixed(1)})`;

  const hasContent = Boolean(course.review?.trim() || course.lecturer?.trim());

  const handleCopy = async () => {
    const text = review.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for older WebViews
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleSave = () => {
    onSave(lecturer.trim(), review.trim());
    onClose();
  };

  const handleClear = () => {
    onSave('', '');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 transition-opacity duration-200 sm:items-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Đánh giá môn học"
    >
      <div
        className="safe-bottom w-full max-w-[440px] max-h-[88dvh] flex flex-col rounded-t-2xl bg-[var(--surface)] px-5 pt-4 pb-5 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-input)] sm:hidden shrink-0" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-hairline)] shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              {course.code && (
                <span className="rounded bg-[var(--surface-pill)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--ink-strong)] tabular-nums">
                  {course.code}
                </span>
              )}
              <span className="text-[11.5px] text-[var(--ink-secondary)] tabular-nums">
                {semesterLabel} · {gradeLabel}
              </span>
            </div>
            <h2 className="mt-1 text-[16px] font-bold tracking-[-0.015em] text-[var(--ink)] leading-snug">
              {course.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)] active:scale-95 transition-transform"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="mt-4 flex-1 overflow-y-auto space-y-4">
          {/* Lecturer input (optional) */}
          <div>
            <label
              htmlFor="course-lecturer-input"
              className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1.5"
            >
              Giảng viên (tùy chọn)
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-muted)]" />
              <input
                id="course-lecturer-input"
                type="text"
                value={lecturer}
                onChange={(e) => setLecturer(e.target.value)}
                placeholder="Vd: Thầy Nguyễn Văn A"
                className="w-full rounded-xl bg-[var(--surface-subtle)] py-2.5 pl-9 pr-3 text-[14px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
              />
            </div>
          </div>

          {/* Multi-paragraph Review Textarea */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="course-review-textarea"
                className="text-[12px] font-medium text-[var(--ink-secondary)]"
              >
                Đánh giá & ghi chú học phần
              </label>
              {review.trim() && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[12px] font-semibold text-[var(--ink-strong)] hover:bg-[var(--surface-pill)] transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[var(--green-ink)]" />
                      <span className="text-[var(--green-ink)]">Đã sao chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
              )}
            </div>
            <textarea
              id="course-review-textarea"
              rows={10}
              value={review}
              onChange={(e) => setReview(e.target.value)}
              placeholder="Ghi lại nhận xét về cách giảng, học liệu, bài tập, đề thi hoặc kiến nghị sau khi học xong..."
              className="w-full resize-none rounded-xl bg-[var(--surface-subtle)] p-3.5 text-[14.5px] leading-[1.65] text-[var(--ink)] placeholder:text-[var(--ink-muted)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
            />
          </div>
        </div>

        {/* Footer actions */}
        <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-hairline)] shrink-0">
          {hasContent ? (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-[12.5px] font-medium text-[var(--red-strong)] hover:bg-[var(--red-bg)] transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa đánh giá</span>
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
              Đóng
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-xl bg-[var(--accent-bg)] px-4 py-2 text-[13px] font-semibold text-[var(--accent-ink)] active:scale-[0.98] transition-transform"
            >
              Lưu đánh giá
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
