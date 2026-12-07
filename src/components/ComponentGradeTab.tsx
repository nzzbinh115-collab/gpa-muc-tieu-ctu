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
          <span className="text-[12.5px] font-medium text-[var(--ink-secondary)]">
            Mẫu trọng số phổ biến
          </span>
          <button
            type="button"
            onClick={handleClearScores}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ink-secondary)] active:text-[var(--ink)]"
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
                    ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)] font-semibold'
                    : 'bg-[var(--surface-pill)] text-[var(--ink-strong)] font-medium hover:bg-[var(--surface-pill-hover)]'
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
        <div className="grid grid-cols-[1fr_68px_76px_28px] gap-2 pb-1.5 text-[11.5px] font-medium text-[var(--ink-muted)]">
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
                className="w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2.5 text-[14px] font-medium text-[var(--ink)] outline-none focus:ring-1 focus:ring-[var(--ink)]"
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
                  className="w-full rounded-xl bg-[var(--surface-subtle)] py-2.5 pl-2 pr-5 text-center text-[14px] font-medium text-[var(--ink)] tabular-nums outline-none focus:ring-1 focus:ring-[var(--ink)]"
                />
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[12px] text-[var(--ink-muted)]">
                  %
                </span>
              </div>

              <input
                type="text"
                inputMode="decimal"
                value={item.score}
                onChange={(e) => handleUpdateItem(item.id, { score: e.target.value })}
                placeholder="Để trống"
                className="w-full rounded-xl bg-[var(--surface-subtle)] px-2 py-2.5 text-center text-[14px] font-semibold text-[var(--ink)] tabular-nums outline-none placeholder:text-[12px] placeholder:font-normal placeholder:text-[var(--ink-muted)] focus:ring-1 focus:ring-[var(--ink)]"
              />

              <button
                type="button"
                onClick={() => handleDeleteItem(item.id)}
                disabled={items.length <= 1}
                aria-label="Xóa cột điểm"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--red-strong)] disabled:opacity-30 transition-colors"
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
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-semibold text-[var(--ink)] hover:bg-[var(--surface-pill)] transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm cột</span>
          </button>

          <span
            className={`text-[12.5px] font-semibold tabular-nums ${
              result.isValidWeight
                ? 'text-[var(--green-ink)]'
                : 'text-[var(--red-strong)]'
            }`}
          >
            Tổng trọng số: {result.totalWeight}%
          </span>
        </div>

        <p className="mt-2 text-[12px] text-[var(--ink-secondary)]">
          Nhập đủ tất cả cột để tính điểm tổng kết, hoặc{' '}
          <strong className="font-medium text-[var(--ink-strong)]">
            để trống 1 cột
          </strong>{' '}
          (vd: Cuối kỳ) để xem cần tối thiểu bao nhiêu điểm.
        </p>
      </section>

      {/* RESULT CARD */}
      <section className="rounded-2xl bg-[var(--surface-subtle)] p-4">
        {!result.isValidWeight ? (
          <div className="flex items-start gap-2.5 rounded-xl bg-[var(--red-bg)] px-3.5 py-3 text-[13px] text-[var(--red-ink)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Tổng trọng số hiện tại là {result.totalWeight}%. Hãy điều chỉnh để tổng
              đúng bằng 100%.
            </span>
          </div>
        ) : result.mode === 'complete' &&
          result.finalScore10 !== null &&
          result.finalGrade ? (
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-semibold text-[var(--ink)]">
                Kết quả học phần
              </span>
              <span className="text-[12px] text-[var(--ink-secondary)]">
                Chuẩn làm tròn CTU
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl bg-[var(--surface-elevated)] p-4">
              <div className="tabular-nums">
                <div className="text-[12px] text-[var(--ink-secondary)]">
                  Thang điểm 10
                </div>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span className="text-[32px] font-bold tracking-[-0.025em] text-[var(--ink)] leading-none">
                    {result.finalScore10.toFixed(1)}
                  </span>
                  <span className="text-[14px] text-[var(--ink-muted)]">/ 10</span>
                </div>
              </div>

              <div className="flex items-center gap-3 tabular-nums">
                <div className="text-right">
                  <div className="text-[12px] text-[var(--ink-secondary)]">Thang 4</div>
                  <div className="text-[18px] font-bold text-[var(--ink)]">
                    {result.finalGrade.gpa4.toFixed(1)}
                  </div>
                </div>
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl text-[20px] font-bold ${
                    result.finalGrade.letter === 'F'
                      ? 'bg-[var(--red-bg)] text-[var(--red-strong)]'
                      : result.finalGrade.gpa4 >= 3.5
                        ? 'bg-[var(--green-bg)] text-[var(--green-ink)]'
                        : 'bg-[var(--accent-bg)] text-[var(--accent-ink)]'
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
              <h2 className="text-[15.5px] font-bold tracking-[-0.015em] text-[var(--ink)]">
                Cần đạt ở {result.missingItem.name}
              </h2>
              <span className="text-[12.5px] text-[var(--ink-secondary)] tabular-nums">
                trọng số {result.missingItem.weight}%
              </span>
            </div>

            <div className="mt-3 overflow-hidden rounded-xl bg-[var(--surface-elevated)]">
              <table className="w-full text-left text-[13.5px] tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11.5px] font-medium text-[var(--ink-muted)]">
                    <th className="py-2.5 pl-3.5 pr-2">Mức điểm</th>
                    <th className="py-2.5 px-2 text-center">Thang 4</th>
                    <th className="py-2.5 pl-2 pr-3.5 text-right">Điểm tối thiểu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {result.requirements.map((req) => (
                    <tr key={req.grade.letter}>
                      <td className="py-2.5 pl-3.5 pr-2">
                        <span className="font-bold text-[var(--ink)]">
                          {req.grade.letter}
                        </span>
                        <span className="ml-1.5 text-[12px] text-[var(--ink-muted)]">
                          ({req.grade.min10.toFixed(1)}+)
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-center text-[var(--ink-secondary)]">
                        {req.grade.gpa4.toFixed(1)}
                      </td>
                      <td className="py-2.5 pl-2 pr-3.5 text-right">
                        {req.alreadySecured ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--green-ink)]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Đã chắc chắn
                          </span>
                        ) : req.requiredScore === null ? (
                          <span className="text-[12.5px] font-medium text-[var(--red-strong)]">
                            Không thể đạt
                          </span>
                        ) : (
                          <span className="font-bold text-[var(--ink)]">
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
          <div className="py-2 text-center text-[13px] text-[var(--ink-secondary)]">
            Nhập điểm các cột đã có (từ 0 đến 10) để xem kết quả hoặc điểm cuối kỳ cần
            đạt.
          </div>
        )}
      </section>
    </div>
  );
}
