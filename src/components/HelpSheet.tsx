import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { CTU_GRADES } from '../lib/ctuGpa';
import {
  exportBackupFile,
  parseBackupJson,
  type AppBackupData,
} from '../lib/backup';
import { APP_VERSION, type ReleaseInfo } from '../lib/updater';
import type { ThemeMode } from '../hooks/useTheme';

interface HelpSheetProps {
  open: boolean;
  onClose: () => void;
  creditsPerCourse: number;
  onChangeCreditsPerCourse: (credits: number) => void;
  semesterStartDate: string;
  onChangeSemesterStartDate: (date: string) => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  backupData: AppBackupData;
  onRestoreBackup: (data: AppBackupData) => void;
  onCheckUpdate: () => Promise<'update_available' | 'up_to_date' | 'error'>;
  availableUpdate: ReleaseInfo | null;
  onOpenUpdateModal: () => void;
}

const THEME_OPTIONS: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Sáng', icon: Sun },
  { id: 'dark', label: 'Tối', icon: Moon },
  { id: 'system', label: 'Hệ thống', icon: Monitor },
];

export function HelpSheet({
  open,
  onClose,
  creditsPerCourse,
  onChangeCreditsPerCourse,
  semesterStartDate,
  onChangeSemesterStartDate,
  themeMode,
  onChangeThemeMode,
  backupData,
  onRestoreBackup,
  onCheckUpdate,
  availableUpdate,
  onOpenUpdateModal,
}: HelpSheetProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateHint, setUpdateHint] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setStatusMsg(null);
      setUpdateHint(null);
      return;
    }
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
  }, [open, onClose]);

  if (!open) return null;

  const handleExport = async () => {
    setExporting(true);
    setStatusMsg(null);
    try {
      const filename = await exportBackupFile(backupData);
      setStatusMsg({
        type: 'success',
        text: `Đã tạo bản sao lưu ${filename}. Hãy lưu file lên Google Drive hoặc Zalo Cloud của tôi.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('cancel')) {
        setStatusMsg(null);
      } else {
        setStatusMsg({
          type: 'error',
          text: 'Không thể xuất file sao lưu. Vui lòng thử lại.',
        });
      }
    } finally {
      setExporting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseBackupJson(text);
      if (!result.ok) {
        setStatusMsg({ type: 'error', text: result.error });
        return;
      }
      onRestoreBackup(result.data);
      const semCount = result.data.semesters.length;
      const courseCount = result.data.semesters.reduce(
        (sum, s) => sum + s.courses.length,
        0
      );
      setStatusMsg({
        type: 'success',
        text: `Khôi phục thành công (${semCount} học kỳ · ${courseCount} môn học).`,
      });
    } catch {
      setStatusMsg({
        type: 'error',
        text: 'Không đọc được file đã chọn. Vui lòng chọn đúng file .json.',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 transition-opacity duration-200 sm:items-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt, sao lưu và thang điểm CTU"
    >
      <div
        className="safe-bottom w-full max-w-[440px] max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-[var(--surface)] px-5 pt-4 pb-6 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-input)] sm:hidden" />

        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
          <div>
            <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--ink)]">
              Cài đặt & Quy đổi CTU
            </h2>
            <p className="text-[12px] text-[var(--ink-secondary)] mt-0.5">
              Điều 22 · Làm tròn thang 10 đến 1 chữ số thập phân
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--surface-pill)] text-[var(--ink-secondary)] active:scale-95 transition-transform"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Highlighted Update Banner when a new version is available */}
        {availableUpdate && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenUpdateModal();
            }}
            className="mt-4 flex w-full items-center justify-between gap-2 rounded-xl bg-[var(--green-bg)] px-3.5 py-3 text-left active:scale-[0.99] transition-transform"
          >
            <div>
              <div className="text-[13px] font-bold text-[var(--green-ink)]">
                Có bản cập nhật mới v{availableUpdate.version}
              </div>
              <div className="text-[11.5px] text-[var(--green-ink)] opacity-85 mt-0.5">
                Chạm để xem tóm tắt thay đổi và cập nhật ngay
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-[var(--green-ink)] px-2.5 py-1 text-[11.5px] font-bold text-[var(--surface)]">
              Xem
            </span>
          </button>
        )}

        {/* Theme Mode */}
        <div className="mt-4 rounded-xl bg-[var(--surface-subtle)] p-3.5 space-y-2.5">
          <div className="text-[13px] font-semibold text-[var(--ink)]">
            Giao diện hiển thị
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = themeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeThemeMode(opt.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-[12.5px] font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                      : 'bg-[var(--surface-elevated)] text-[var(--ink-secondary)] border border-[var(--border-input)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Backup & Restore JSON */}
        <div className="mt-3 rounded-xl bg-[var(--surface-subtle)] p-3.5 space-y-2.5">
          <div>
            <div className="text-[13px] font-semibold text-[var(--ink)]">
              Sao lưu & Khôi phục dữ liệu
            </div>
            <div className="text-[11.5px] text-[var(--ink-secondary)] mt-0.5">
              Lưu bảng điểm, đánh giá môn học và mục tiêu thành file .json.
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-bg)] py-2.5 px-3 text-[12.5px] font-semibold text-[var(--accent-ink)] active:scale-[0.98] disabled:opacity-60 transition-transform"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{exporting ? 'Đang xuất...' : 'Sao lưu (.json)'}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-elevated)] py-2.5 px-3 text-[12.5px] font-semibold text-[var(--ink)] border border-[var(--border-input)] active:scale-[0.98] transition-transform"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Khôi phục (.json)</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {statusMsg && (
            <div
              className={`flex items-start gap-2 rounded-lg px-3 py-2 text-[12px] leading-relaxed ${
                statusMsg.type === 'success'
                  ? 'bg-[var(--green-bg)] text-[var(--green-ink)]'
                  : 'bg-[var(--red-bg)] text-[var(--red-ink)]'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}
        </div>

        {/* Semester Start Date (Study Week 1) */}
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] px-3.5 py-3">
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-[var(--ink)]">
              Ngày bắt đầu học kỳ (Tuần 1)
            </div>
            <div className="text-[11.5px] text-[var(--ink-secondary)]">
              Tự tính Tuần 1–15 trên Thời khóa biểu
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <input
              type="date"
              aria-label="Ngày bắt đầu học kỳ"
              value={semesterStartDate}
              onChange={(e) => onChangeSemesterStartDate(e.target.value)}
              className="rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-input)] px-2 py-1.5 text-[12px] font-semibold text-[var(--ink)] tabular-nums outline-none"
            />
            {semesterStartDate && (
              <button
                type="button"
                onClick={() => onChangeSemesterStartDate('')}
                aria-label="Xóa ngày bắt đầu học kỳ"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Credits per course setting */}
        <div className="mt-3 flex items-center justify-between rounded-xl bg-[var(--surface-subtle)] px-3.5 py-3">
          <div>
            <div className="text-[13px] font-semibold text-[var(--ink)]">
              Tín chỉ trung bình mỗi môn
            </div>
            <div className="text-[11.5px] text-[var(--ink-secondary)]">
              Dùng để ước lượng số môn & lượt hụt A
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {[2, 3, 4].map((tc) => {
              const active = creditsPerCourse === tc;
              return (
                <button
                  key={tc}
                  type="button"
                  onClick={() => onChangeCreditsPerCourse(tc)}
                  className={`h-8 w-9 rounded-full text-[13px] font-semibold tabular-nums transition-colors ${
                    active
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
                      : 'bg-[var(--surface-elevated)] text-[var(--ink-secondary)] border border-[var(--border-input)]'
                  }`}
                >
                  {tc}
                </button>
              );
            })}
          </div>
        </div>

        {/* CTU Grade Scale Table */}
        <div className="mt-4 overflow-hidden rounded-xl border border-[var(--border-hairline)]">
          <table className="w-full text-left text-[12.5px] tabular-nums">
            <thead className="bg-[var(--surface-subtle)] text-[11px] font-semibold text-[var(--ink-secondary)] whitespace-nowrap">
              <tr>
                <th className="py-2.5 pl-3 pr-1.5">Thang 10</th>
                <th className="py-2.5 px-1.5 text-center">Chữ</th>
                <th className="py-2.5 px-1.5 text-center">Hệ 4</th>
                <th className="py-2.5 pl-1.5 pr-3 text-right">Hụt A</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] whitespace-nowrap">
              {CTU_GRADES.map((g) => (
                <tr key={g.letter} className="bg-[var(--surface)]">
                  <td className="py-2 pl-3 pr-1.5 text-[var(--ink-strong)]">
                    {g.letter === 'F'
                      ? '< 4.0'
                      : `${g.min10.toFixed(1)} – ${g.max10.toFixed(1)}`}
                  </td>
                  <td className="py-2 px-1.5 text-center font-bold text-[var(--ink)]">
                    {g.letter}
                  </td>
                  <td className="py-2 px-1.5 text-center font-medium text-[var(--ink-strong)]">
                    {g.gpa4.toFixed(1)}
                  </td>
                  <td className="py-2 pl-1.5 pr-3 text-right text-[var(--ink-secondary)]">
                    {g.letter === 'A'
                      ? '—'
                      : g.letter === 'F'
                        ? 'Không tích lũy'
                        : `+${g.dropUnits}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Graduation rank rules */}
        <div className="mt-4 rounded-xl bg-[var(--surface-subtle)] p-3.5 text-[12px] leading-relaxed text-[var(--ink-strong)]">
          <div className="font-semibold text-[var(--ink)] mb-1">
            Xếp loại tốt nghiệp (Thang 4.0)
          </div>
          <div className="grid grid-cols-2 gap-y-1 tabular-nums">
            <span>Xuất sắc: 3.60 – 4.00</span>
            <span>Giỏi: 3.20 – 3.59</span>
            <span>Khá: 2.50 – 3.19</span>
            <span>Trung bình: 2.00 – 2.49</span>
          </div>
          <p className="mt-2 text-[11.5px] text-[var(--ink-secondary)]">
            Lưu ý: Học phần chỉ được tính tích lũy khi đạt từ điểm D trở lên. Xếp
            loại Xuất sắc / Giỏi bị hạ 1 bậc nếu khối lượng học phần phải học lại
            vượt quá 5% tổng số tín chỉ chương trình.
          </p>
        </div>

        {/* App version & manual update check */}
        <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-hairline)]">
          <div className="text-[12px] text-[var(--ink-secondary)] tabular-nums">
            <div>Phiên bản v{APP_VERSION}</div>
            {updateHint && (
              <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                {updateHint}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={checkingUpdate}
            onClick={async () => {
              setCheckingUpdate(true);
              setUpdateHint(null);
              const status = await onCheckUpdate();
              setCheckingUpdate(false);
              if (status === 'update_available') {
                onClose();
              } else if (status === 'up_to_date') {
                setUpdateHint('Bạn đang dùng bản mới nhất.');
              } else {
                setUpdateHint('Không kiểm tra được (kiểm tra kết nối mạng).');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-pill)] px-3 py-1.5 text-[12px] font-semibold text-[var(--ink)] disabled:opacity-60 active:scale-[0.97]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${checkingUpdate ? 'animate-spin' : ''}`}
            />
            <span>{checkingUpdate ? 'Đang kiểm tra...' : 'Kiểm tra cập nhật'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
