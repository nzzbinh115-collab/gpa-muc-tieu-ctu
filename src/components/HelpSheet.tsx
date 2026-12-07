import { useEffect } from 'react';
import { X } from 'lucide-react';
import { CTU_GRADES } from '../lib/ctuGpa';

interface HelpSheetProps {
  open: boolean;
  onClose: () => void;
  creditsPerCourse: number;
  onChangeCreditsPerCourse: (credits: number) => void;
}

export function HelpSheet({
  open,
  onClose,
  creditsPerCourse,
  onChangeCreditsPerCourse,
}: HelpSheetProps) {
  useEffect(() => {
    if (!open) return;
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 transition-opacity duration-200 sm:items-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Thang điểm CTU và cài đặt"
    >
      <div
        className="safe-bottom w-full max-w-[440px] max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-white px-5 pt-4 pb-6 shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle */}
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#E2E5EA] sm:hidden" />

        <div className="flex items-center justify-between pb-3 border-b border-[#ECEEF2]">
          <div>
            <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#111315]">
              Quy đổi điểm ĐH Cần Thơ
            </h2>
            <p className="text-[12px] text-[#6B7280] mt-0.5">
              Điều 22 · Làm tròn thang 10 đến 1 chữ số thập phân
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3F4F6] text-[#4B5563] active:scale-95 transition-transform"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Credits per course setting */}
        <div className="mt-4 flex items-center justify-between rounded-xl bg-[#F7F8FA] px-3.5 py-3">
          <div>
            <div className="text-[13px] font-semibold text-[#111315]">
              Tín chỉ trung bình mỗi môn
            </div>
            <div className="text-[11.5px] text-[#6B7280]">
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
                      ? 'bg-[#111315] text-white'
                      : 'bg-white text-[#4B5563] border border-[#E5E7EB]'
                  }`}
                >
                  {tc}
                </button>
              );
            })}
          </div>
        </div>

        {/* CTU Grade Scale Table */}
        <div className="mt-4 overflow-hidden rounded-xl border border-[#ECEEF2]">
          <table className="w-full text-left text-[12.5px] tabular-nums">
            <thead className="bg-[#F7F8FA] text-[11px] font-semibold text-[#6B7280] whitespace-nowrap">
              <tr>
                <th className="py-2.5 pl-3 pr-1.5">Thang 10</th>
                <th className="py-2.5 px-1.5 text-center">Chữ</th>
                <th className="py-2.5 px-1.5 text-center">Hệ 4</th>
                <th className="py-2.5 pl-1.5 pr-3 text-right">Hụt A</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F6] whitespace-nowrap">
              {CTU_GRADES.map((g) => (
                <tr key={g.letter} className="bg-white">
                  <td className="py-2 pl-3 pr-1.5 text-[#374151]">
                    {g.letter === 'F'
                      ? '< 4.0'
                      : `${g.min10.toFixed(1)} – ${g.max10.toFixed(1)}`}
                  </td>
                  <td className="py-2 px-1.5 text-center font-bold text-[#111315]">
                    {g.letter}
                  </td>
                  <td className="py-2 px-1.5 text-center font-medium text-[#374151]">
                    {g.gpa4.toFixed(1)}
                  </td>
                  <td className="py-2 pl-1.5 pr-3 text-right text-[#6B7280]">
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
        <div className="mt-4 rounded-xl bg-[#F7F8FA] p-3.5 text-[12px] leading-relaxed text-[#4B5563]">
          <div className="font-semibold text-[#111315] mb-1">
            Xếp loại tốt nghiệp (Thang 4.0)
          </div>
          <div className="grid grid-cols-2 gap-y-1 tabular-nums">
            <span>Xuất sắc: 3.60 – 4.00</span>
            <span>Giỏi: 3.20 – 3.59</span>
            <span>Khá: 2.50 – 3.19</span>
            <span>Trung bình: 2.00 – 2.49</span>
          </div>
          <p className="mt-2 text-[11.5px] text-[#6B7280]">
            Lưu ý: Học phần chỉ được tính tích lũy khi đạt từ điểm D trở lên. Xếp
            loại Xuất sắc / Giỏi bị hạ 1 bậc nếu khối lượng học phần phải học lại
            vượt quá 5% tổng số tín chỉ chương trình.
          </p>
        </div>
      </div>
    </div>
  );
}
