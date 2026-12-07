import { useEffect } from 'react';
import { Download, Sparkles, X } from 'lucide-react';
import type { ReleaseInfo } from '../lib/updater';

interface UpdateModalProps {
  release: ReleaseInfo | null;
  currentVersion: string;
  onDismiss: () => void;
}

export function UpdateModal({
  release,
  currentVersion,
  onDismiss,
}: UpdateModalProps) {
  useEffect(() => {
    if (!release) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [release, onDismiss]);

  if (!release) return null;

  const handleDownload = () => {
    window.open(release.apkUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 transition-opacity duration-200 sm:items-center"
      onClick={onDismiss}
      role="dialog"
      aria-modal="true"
      aria-label="Có bản cập nhật mới"
    >
      <div
        className="safe-bottom w-full max-w-[400px] rounded-2xl bg-[var(--surface)] p-5 shadow-2xl border border-[var(--border-hairline)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--green-bg)] text-[var(--green-ink)]">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                Có bản cập nhật mới
              </h2>
              <div className="mt-0.5 text-[12px] font-medium text-[var(--ink-secondary)] tabular-nums">
                v{currentVersion} →{' '}
                <span className="font-bold text-[var(--green-ink)]">
                  v{release.version}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Đóng"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)] active:scale-95 transition-transform"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Changelog */}
        <div className="mt-4 rounded-xl bg-[var(--surface-subtle)] p-3.5 max-h-[42dvh] overflow-y-auto">
          <div className="text-[12px] font-semibold text-[var(--ink-secondary)] mb-2">
            Có gì mới ở bản này
          </div>
          {release.notes.length > 0 ? (
            <ul className="space-y-1.5 text-[13.5px] leading-relaxed text-[var(--ink)]">
              {release.notes.map((line, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--green-ink)]" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-[var(--ink-secondary)]">
              Cải thiện hiệu năng và sửa một số lỗi nhỏ.
            </p>
          )}
        </div>

        <p className="mt-3 text-[11.5px] text-[var(--ink-muted)]">
          Cài đè trực tiếp file .apk mới lên app hiện tại — toàn bộ bảng điểm và đánh
          giá của bạn sẽ được giữ nguyên.
        </p>

        {/* Actions */}
        <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-xl bg-[var(--surface-pill)] px-4 py-2.5 text-[13px] font-semibold text-[var(--ink-secondary)] active:scale-[0.98] transition-transform"
          >
            Để sau
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-bg)] px-4 py-2.5 text-[13px] font-semibold text-[var(--accent-ink)] active:scale-[0.98] transition-transform"
          >
            <Download className="h-4 w-4" />
            <span>Tải bản mới (.apk)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
