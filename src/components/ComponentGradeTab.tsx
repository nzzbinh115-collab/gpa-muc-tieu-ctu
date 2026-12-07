import { useMemo } from 'react';
import { AlertCircle, CheckCircle2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  calculateComponentGrades,
  type GradeComponentItem,
} from '../lib/ctuGpa';

interface ComponentGradeTabProps {
  items: GradeComponentItem[];
  setItems: (items: GradeComponentItem[]) => void;
}

const WEIGHT_PRESETS: { label: string; items: Omit<GradeComponentItem, 'id'>[] }[] = [
  {
    label: '10 · 30 · 60',
    items: [
      { name: 'Chuyên cần', weight: 10, score: '' },
      { name: 'Giữa kỳ', weight: 30, score: '' },
      { name: 'Cuối kỳ', weight: 60, score: '' },
    ],
  },
  {
    label: '20 · 30 · 50',
    items: [
      { name: 'Quá trình', weight: 20, score: '' },
      { name: 'Giữa kỳ', weight: 30, score: '' },
      { name: 'Cuối kỳ', weight: 50, score: '' },
    ],
  },
  {
    label: '30 · 70',
    items: [
      { name: 'Giữa kỳ', weight: 30, score: '' },
      { name: 'Cuối kỳ', weight: 70, score: '' },
    ],
  },
  {
    label: '40 · 60',
    items: [
      { name: 'Quá trình', weight: 40, score: '' },
      { name: 'Cuối kỳ', weight: 60, score: '' },
    ],
  },
];

export function ComponentGradeTab({ items, setItems }: ComponentGradeTabProps) {
  const result = useMemo(() => calculateComponentGrades(items), [items]);

  const handleApplyPreset = (presetItems: Omit<GradeComponentItem, 'id'>[]) => {
    setItems(
      presetItems.map((it, idx) => ({
        ...it,
        id: `${Date.now()}-${idx}`,
      }))
    );
  };

  const handleUpdateItem = (id: string, patch: Partial<GradeComponentItem>) => {
    setItems(items.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const handleAddItem = () => {
    const remainingWeight = Math.max(0, 100 - result.totalWeight);
    setItems([
      ...items,
      {
        id: `${Date.now()}`,
        name: `Cột ${items.length + 1}`,
        weight: remainingWeight,
        score: '',
      },
    ]);
  };

  const handleDeleteItem = (id: string) => {
    if (items.length <= 1) return;
    setItems(items.filter((it) => it.id !== id));
  };

  const handleClearScores = () => {
    setItems(items.map((it) => ({ ...it, score: '' })));
  };

  return (
    <div className="px-5 pt-5 pb-8 space-y-5">
      {/* Quick Weight Presets */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[12.5px] font-medium text-[#6B7280]">
            Mẫu trọng số phổ biến
          </span>
          <button
            type="button"
            onClick={handleClearScores}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#6B7280] active:text-[#111315]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Xóa điểm</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {WEIGHT_PRESETS.map((preset) => {
            const matches =
              items.length === preset.items.length &&
              items.every((it, idx) => it.weight === preset.items[idx].weight);
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleApplyPreset(preset.items)}
                className={`rounded-full px-3 py-1.5 text-[12.5px] tabular-nums transition-all active:scale-[0.97] ${
                  matches
                    ? 'bg-[#18181B] text-white font-semibold'
                    : 'bg-[#F5F6F8] text-[#4B5563] font-medium hover:bg-[#ECEEF2]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Component Rows */}
      <section>
        <div className="grid grid-cols-[1fr_68px_76px_28px] gap-2 pb-1.5 text-[11.5px] font-medium text-[#9CA3AF]">
          <span>Thành phần</span>
          <span className="text-center">Trọng số</span>
          <span className="text-center">Điểm (0–10)</span>
          <span />
        </div>

        <div className="space-y-2.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="grid grid-cols-[1fr_68px_76px_28px] items-center gap-2"
            >
              <input
                type="text"
                value={item.name}
                onChange={(e) => handleUpdateItem(item.id, { name: e.target.value })}
                placeholder="Tên cột"
                className="w-full rounded-xl bg-[#F7F8FA] px-3 py-2.5 text-[14px] font-medium text-[#111315] outline-none focus:ring-1 focus:ring-[#111315]"
              />

              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={item.weight === 0 ? '' : String(item.weight)}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    handleUpdateItem(item.id, {
                      weight: digits ? Math.min(100, parseInt(digits, 10)) : 0,
                    });
                  }}
                  placeholder="0"
                  className="w-full rounded-xl bg-[#F7F8FA] py-2.5 pl-2 pr-5 text-center text-[14px] font-medium text-[#111315] tabular-nums outline-none focus:ring-1 focus:ring-[#111315]"
                />
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[12px] text-[#9CA3AF]">
                  %
                </span>
              </div>

              <input
                type="text"
                inputMode="decimal"
                value={item.score}
                onChange={(e) => handleUpdateItem(item.id, { score: e.target.value })}
                placeholder="Để trống"
                className="w-full rounded-xl bg-[#F7F8FA] px-2 py-2.5 text-center text-[14px] font-semibold text-[#111315] tabular-nums outline-none placeholder:text-[12px] placeholder:font-normal placeholder:text-[#9CA3AF] focus:ring-1 focus:ring-[#111315]"
              />

              <button
                type="button"
                onClick={() => handleDeleteItem(item.id)}
                disabled={items.length <= 1}
                aria-label="Xóa cột điểm"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9CA3AF] hover:text-[#DC2626] disabled:opacity-30 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Footer bar under inputs */}
        <div className="mt-3 flex items-center justify-between">
          <button
            type="button"
            onClick={handleAddItem}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-semibold text-[#111315] hover:bg-[#F5F6F8] transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm cột</span>
          </button>

          <span
            className={`text-[12.5px] font-semibold tabular-nums ${
              result.isValidWeight ? 'text-[#15803D]' : 'text-[#DC2626]'
            }`}
          >
            Tổng trọng số: {result.totalWeight}%
          </span>
        </div>

        <p className="mt-2 text-[12px] text-[#6B7280]">
          Nhập đủ tất cả cột để tính điểm tổng kết, hoặc{' '}
          <strong className="font-medium text-[#374151]">để trống 1 cột</strong> (vd:
          Cuối kỳ) để xem cần tối thiểu bao nhiêu điểm.
        </p>
      </section>

      {/* RESULT CARD */}
      <section className="rounded-2xl bg-[#F7F8FA] p-4">
        {!result.isValidWeight ? (
          <div className="flex items-start gap-2.5 rounded-xl bg-[#FEF2F2] px-3.5 py-3 text-[13px] text-[#B91C1C]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Tổng trọng số hiện tại là {result.totalWeight}%. Hãy điều chỉnh để tổng
              đúng bằng 100%.
            </span>
          </div>
        ) : result.mode === 'complete' && result.finalScore10 !== null && result.finalGrade ? (
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-semibold text-[#111315]">
                Kết quả học phần
              </span>
              <span className="text-[12px] text-[#6B7280]">Chuẩn làm tròn CTU</span>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl bg-white p-4">
              <div className="tabular-nums">
                <div className="text-[12px] text-[#6B7280]">Thang điểm 10</div>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="text-[32px] font-bold tracking-[-0.025em] text-[#111315] leading-none">
                    {result.finalScore10.toFixed(1)}
                  </span>
                  <span className="text-[14px] text-[#9CA3AF]">/ 10</span>
                </div>
              </div>

              <div className="flex items-center gap-3 tabular-nums">
                <div className="text-right">
                  <div className="text-[12px] text-[#6B7280]">Thang 4</div>
                  <div className="text-[18px] font-bold text-[#111315]">
                    {result.finalGrade.gpa4.toFixed(1)}
                  </div>
                </div>
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl text-[20px] font-bold ${
                    result.finalGrade.letter === 'F'
                      ? 'bg-[#FEF2F2] text-[#DC2626]'
                      : result.finalGrade.gpa4 >= 3.5
                        ? 'bg-[#F0FDF4] text-[#15803D]'
                        : 'bg-[#18181B] text-white'
                  }`}
                >
                  {result.finalGrade.letter}
                </div>
              </div>
            </div>
          </div>
        ) : result.mode === 'predict' && result.missingItem ? (
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-[15.5px] font-bold tracking-[-0.015em] text-[#111315]">
                Cần đạt ở {result.missingItem.name}
              </h2>
              <span className="text-[12.5px] text-[#6B7280] tabular-nums">
                trọng số {result.missingItem.weight}%
              </span>
            </div>

            <div className="mt-3 overflow-hidden rounded-xl bg-white">
              <table className="w-full text-left text-[13.5px] tabular-nums">
                <thead>
                  <tr className="border-b border-[#F3F4F6] text-[11.5px] font-medium text-[#9CA3AF]">
                    <th className="py-2.5 pl-3.5 pr-2">Mức điểm</th>
                    <th className="py-2.5 px-2 text-center">Thang 4</th>
                    <th className="py-2.5 pl-2 pr-3.5 text-right">Điểm tối thiểu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F7F8FA]">
                  {result.requirements.map((req) => (
                    <tr key={req.grade.letter}>
                      <td className="py-2.5 pl-3.5 pr-2">
                        <span className="font-bold text-[#111315]">
                          {req.grade.letter}
                        </span>
                        <span className="ml-1.5 text-[12px] text-[#9CA3AF]">
                          ({req.grade.min10.toFixed(1)}+)
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-center text-[#6B7280]">
                        {req.grade.gpa4.toFixed(1)}
                      </td>
                      <td className="py-2.5 pl-2 pr-3.5 text-right">
                        {req.alreadySecured ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Đã chắc chắn
                          </span>
                        ) : req.requiredScore === null ? (
                          <span className="text-[12.5px] font-medium text-[#DC2626]">
                            Không thể đạt
                          </span>
                        ) : (
                          <span className="font-bold text-[#111315]">
                            ≥ {req.requiredScore.toFixed(1)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="py-2 text-center text-[13px] text-[#6B7280]">
            Nhập điểm các cột đã có (từ 0 đến 10) để xem kết quả hoặc điểm cuối kỳ cần
            đạt.
          </div>
        )}
      </section>
    </div>
  );
}
