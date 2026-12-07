import { useState, useMemo } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  calculateGpaPlan,
  getCtuRank,
  GPA_PRESETS,
  type CtuLetterGrade,
  type RetakeCourse,
} from '../lib/ctuGpa';

interface GpaPlanTabProps {
  currentGpaStr: string;
  setCurrentGpaStr: (v: string) => void;
  earnedCreditsStr: string;
  setEarnedCreditsStr: (v: string) => void;
  totalCreditsStr: string;
  setTotalCreditsStr: (v: string) => void;
  targetGpaStr: string;
  setTargetGpaStr: (v: string) => void;
  creditsPerCourse: number;
  retakes: RetakeCourse[];
  setRetakes: (v: RetakeCourse[]) => void;
  transcriptGpa?: number;
  transcriptGpaCredits?: number;
}

const OLD_GRADE_OPTIONS: CtuLetterGrade[] = ['D', 'D+', 'C', 'C+', 'B', 'B+'];
const NEW_GRADE_OPTIONS: CtuLetterGrade[] = ['A', 'B+', 'B', 'C+'];

function parseNum(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return 0;
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function GpaPlanTab({
  currentGpaStr,
  setCurrentGpaStr,
  earnedCreditsStr,
  setEarnedCreditsStr,
  totalCreditsStr,
  setTotalCreditsStr,
  targetGpaStr,
  setTargetGpaStr,
  creditsPerCourse,
  retakes,
  setRetakes,
  transcriptGpa = 0,
  transcriptGpaCredits = 0,
}: GpaPlanTabProps) {
  const [isEditingCurrent, setIsEditingCurrent] = useState(false);
  const [retakeOpen, setRetakeOpen] = useState(retakes.length > 0);

  const currentGpa = parseNum(currentGpaStr);
  const earnedCredits = Math.round(parseNum(earnedCreditsStr));
  const totalCredits = Math.round(parseNum(totalCreditsStr));
  const targetGpa = parseNum(targetGpaStr);

  const plan = useMemo(
    () =>
      calculateGpaPlan({
        currentGpa,
        earnedCredits,
        totalCredits,
        targetGpa,
        creditsPerCourse,
        retakes,
      }),
    [currentGpa, earnedCredits, totalCredits, targetGpa, creditsPerCourse, retakes]
  );

  const progressPercent =
    totalCredits > 0 ? Math.min(100, Math.max(0, (earnedCredits / totalCredits) * 100)) : 0;

  const fivePercentLimit = totalCredits * 0.05;
  const exceedsRetakeLimit =
    totalCredits > 0 && plan.retakeCreditsTotal > fivePercentLimit;

  const handleAddRetake = () => {
    const nextIndex = retakes.length + 1;
    setRetakes([
      ...retakes,
      {
        id: `${Date.now()}-${nextIndex}`,
        name: `Học phần ${nextIndex}`,
        credits: creditsPerCourse,
        oldGrade: 'C',
        newGrade: 'A',
      },
    ]);
    setRetakeOpen(true);
  };

  const handleUpdateRetake = (id: string, patch: Partial<RetakeCourse>) => {
    setRetakes(retakes.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleDeleteRetake = (id: string) => {
    setRetakes(retakes.filter((r) => r.id !== id));
  };

  return (
    <div className="px-5 pt-5 pb-8 space-y-6">
      {/* SECTION 1: HIỆN TẠI */}
      <section>
        {!isEditingCurrent ? (
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-semibold text-[var(--ink)]">
                Hiện tại
              </span>
              <div className="flex items-center gap-3">
                {transcriptGpaCredits > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentGpaStr(transcriptGpa.toFixed(2));
                      setEarnedCreditsStr(String(transcriptGpaCredits));
                    }}
                    className="rounded-full bg-[var(--surface-pill)] px-2.5 py-1 text-[12px] font-semibold text-[var(--ink)] active:scale-[0.97] transition-transform"
                  >
                    Lấy từ Bảng điểm
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsEditingCurrent(true)}
                  className="text-[14px] font-medium text-[var(--ink-secondary)] active:text-[var(--ink)] py-0.5 px-1 -mr-1 transition-colors"
                >
                  Sửa
                </button>
              </div>
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
              <span className="text-[28px] font-bold tracking-[-0.025em] text-[var(--ink)] leading-none">
                {currentGpa.toFixed(2)}
              </span>
              <span className="text-[15px] text-[var(--ink-muted)] font-normal">
                / 4.0 · {earnedCredits} tín chỉ
              </span>
            </div>
            {plan.retakeGpaDelta > 0.0005 && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--green-bg)] px-2.5 py-1 text-[12px] font-medium text-[var(--green-ink)] tabular-nums">
                <span>Sau cải thiện: {plan.effectiveCurrentGpa.toFixed(2)}</span>
                <span className="opacity-50">·</span>
                <span>+{plan.retakeGpaDelta.toFixed(2)}</span>
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[14px] font-semibold text-[var(--ink)]">
                Cập nhật hiện tại
              </span>
              <button
                type="button"
                onClick={() => setIsEditingCurrent(false)}
                className="text-[14px] font-semibold text-[var(--ink)] py-0.5 px-1 -mr-1"
              >
                Xong
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="current-gpa-input"
                  className="block text-[12px] font-medium text-[var(--ink-secondary)]"
                >
                  GPA hiện tại
                </label>
                <div className="relative mt-1 border-b border-[var(--border-input)] focus-within:border-[var(--ink)] transition-colors">
                  <input
                    id="current-gpa-input"
                    type="text"
                    inputMode="decimal"
                    value={currentGpaStr}
                    onChange={(e) => setCurrentGpaStr(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-transparent py-2 pr-7 text-[17px] font-medium text-[var(--ink)] tabular-nums outline-none placeholder:text-[var(--ink-faint)]"
                  />
                  {currentGpaStr && (
                    <button
                      type="button"
                      onClick={() => setCurrentGpaStr('')}
                      aria-label="Xóa GPA hiện tại"
                      className="absolute right-0 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--clear-bg)] text-[var(--clear-ink)]"
                    >
                      <X className="h-3 w-3 stroke-[2.5]" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="earned-credits-input"
                  className="block text-[12px] font-medium text-[var(--ink-secondary)]"
                >
                  Tín chỉ đã tích lũy
                </label>
                <div className="relative mt-1 border-b border-[var(--border-input)] focus-within:border-[var(--ink)] transition-colors">
                  <input
                    id="earned-credits-input"
                    type="text"
                    inputMode="numeric"
                    value={earnedCreditsStr}
                    onChange={(e) =>
                      setEarnedCreditsStr(e.target.value.replace(/[^\d]/g, ''))
                    }
                    placeholder="0"
                    className="w-full bg-transparent py-2 pr-7 text-[17px] font-medium text-[var(--ink)] tabular-nums outline-none placeholder:text-[var(--ink-faint)]"
                  />
                  {earnedCreditsStr && (
                    <button
                      type="button"
                      onClick={() => setEarnedCreditsStr('')}
                      aria-label="Xóa tín chỉ đã tích lũy"
                      className="absolute right-0 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--clear-bg)] text-[var(--clear-ink)]"
                    >
                      <X className="h-3 w-3 stroke-[2.5]" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 2: GPA MỤC TIÊU */}
      <section>
        <label
          htmlFor="target-gpa-input"
          className="block text-[12.5px] font-medium text-[var(--ink-secondary)]"
        >
          GPA mục tiêu
        </label>
        <div className="relative mt-1 border-b border-[var(--border-input)] focus-within:border-[var(--ink)] transition-colors">
          <input
            id="target-gpa-input"
            type="text"
            inputMode="decimal"
            value={targetGpaStr}
            onChange={(e) => setTargetGpaStr(e.target.value)}
            placeholder="3.2"
            className="w-full bg-transparent py-2 pr-8 text-[18px] font-medium text-[var(--ink)] tabular-nums outline-none placeholder:text-[var(--ink-faint)]"
          />
          {targetGpaStr && (
            <button
              type="button"
              onClick={() => setTargetGpaStr('')}
              aria-label="Xóa GPA mục tiêu"
              className="absolute right-0 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--clear-bg)] text-[var(--clear-ink)]"
            >
              <X className="h-3 w-3 stroke-[2.5]" />
            </button>
          )}
        </div>

        {/* Preset Pills */}
        <div className="mt-3 flex flex-wrap gap-2">
          {GPA_PRESETS.map((preset) => {
            const isSelected = Math.abs(targetGpa - preset.value) < 0.005;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => setTargetGpaStr(preset.value.toString())}
                className={`rounded-full px-3.5 py-1.5 text-[13px] tabular-nums transition-all duration-150 active:scale-[0.97] ${
                  isSelected
                    ? 'bg-[var(--accent-bg)] text-[var(--accent-ink)] font-semibold'
                    : 'bg-[var(--surface-pill)] text-[var(--ink-strong)] font-medium hover:bg-[var(--surface-pill-hover)]'
                }`}
              >
                {preset.label} · {preset.value.toFixed(1)}
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: TỔNG TÍN CHỈ CHƯƠNG TRÌNH */}
      <section>
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="total-credits-input"
            className="block text-[12.5px] font-medium text-[var(--ink-secondary)]"
          >
            Tổng tín chỉ tính GPA
          </label>
          {totalCredits !== 117 && (
            <button
              type="button"
              onClick={() => setTotalCreditsStr('117')}
              className="text-[11.5px] font-semibold text-[var(--ink-strong)] hover:text-[var(--ink)] tabular-nums"
            >
              VLKT: 117 TC
            </button>
          )}
        </div>
        <div className="relative mt-1 border-b border-[var(--border-input)] focus-within:border-[var(--ink)] transition-colors">
          <input
            id="total-credits-input"
            type="text"
            inputMode="numeric"
            value={totalCreditsStr}
            onChange={(e) =>
              setTotalCreditsStr(e.target.value.replace(/[^\d]/g, ''))
            }
            placeholder="117"
            className="w-full bg-transparent py-2 pr-8 text-[18px] font-medium text-[var(--ink)] tabular-nums outline-none placeholder:text-[var(--ink-faint)]"
          />
          {totalCreditsStr && (
            <button
              type="button"
              onClick={() => setTotalCreditsStr('')}
              aria-label="Xóa tổng tín chỉ"
              className="absolute right-0 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--clear-bg)] text-[var(--clear-ink)]"
            >
              <X className="h-3 w-3 stroke-[2.5]" />
            </button>
          )}
        </div>

        {/* Progress Bar */}
        <div className="mt-3">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--progress-track)]">
            <div
              className="h-full rounded-full bg-[var(--progress-fill)] transition-all duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[12px] text-[var(--ink-secondary)] tabular-nums">
            <span>
              Đã tích lũy {earnedCredits}/{totalCredits} tín chỉ
            </span>
            {plan.remainingCredits > 0 && (
              <span>còn {plan.remainingCredits} TC</span>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 4: RESULT CARD */}
      <section className="rounded-2xl bg-[var(--surface-subtle)] p-4">
        {plan.status === 'invalid' ? (
          <div className="flex items-start gap-2.5 rounded-xl bg-[var(--red-bg)] p-3.5 text-[13.5px] text-[var(--red-ink)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Tổng tín chỉ chương trình phải lớn hơn 0 và lớn hơn hoặc bằng số tín chỉ
              đã tích lũy.
            </span>
          </div>
        ) : (
          <>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[var(--ink)] tabular-nums">
                Để đạt {plan.targetRank} ({plan.targetGpa.toFixed(2)})
              </h2>
              <span className="text-[13px] text-[var(--ink-secondary)] tabular-nums shrink-0">
                {plan.remainingCredits > 0
                  ? `còn ${plan.remainingCourses} môn`
                  : 'đã đủ tín chỉ'}
              </span>
            </div>

            {plan.status === 'impossible' && (
              <div className="mt-3 space-y-2.5">
                <div className="flex items-start gap-2.5 rounded-xl bg-[var(--red-bg)] px-3.5 py-3 text-[13.5px] leading-relaxed text-[var(--red-ink)]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p>
                      Không thể đạt {plan.targetRank}, kể cả khi tất cả môn còn lại đều
                      đạt A.
                    </p>
                    <p className="mt-1 tabular-nums">
                      GPA cao nhất có thể đạt:{' '}
                      <strong className="font-bold">
                        {plan.maxPossibleGpa.toFixed(2)} · {plan.maxPossibleRank}
                      </strong>
                    </p>
                  </div>
                </div>

                {!retakeOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      setRetakeOpen(true);
                      if (retakes.length === 0) handleAddRetake();
                    }}
                    className="w-full rounded-xl bg-[var(--surface-elevated)] py-2.5 px-3.5 text-[13px] font-semibold text-[var(--ink)] border border-[var(--border-input)] active:scale-[0.99] transition-transform"
                  >
                    Thử giả lập học cải thiện môn điểm thấp →
                  </button>
                )}
              </div>
            )}

            {plan.status === 'achieved' && (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl bg-[var(--green-bg)] px-3.5 py-3 text-[13.5px] leading-relaxed text-[var(--green-ink)]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  {plan.remainingCredits === 0 ? (
                    <p className="tabular-nums">
                      Chúc mừng! Bạn đã đạt mức {plan.targetRank} với GPA{' '}
                      <strong>
                        {plan.effectiveCurrentGpa.toFixed(2)} ·{' '}
                        {getCtuRank(plan.effectiveCurrentGpa)}
                      </strong>
                      .
                    </p>
                  ) : (
                    <p className="tabular-nums">
                      Mục tiêu đã rất an toàn! Bạn chỉ cần qua môn (từ điểm D) cho{' '}
                      {plan.remainingCredits} tín chỉ còn lại là vẫn giữ vững mức{' '}
                      <strong>{plan.targetRank}</strong>.
                    </p>
                  )}
                </div>
              </div>
            )}

            {plan.status === 'achievable' && (
              <div className="mt-1.5">
                <p className="text-[13px] text-[var(--ink-secondary)] tabular-nums">
                  ≈ trung bình{' '}
                  <span className="font-semibold text-[var(--ink-strong)]">
                    {plan.requiredRemainingGpa.toFixed(2)}
                  </span>{' '}
                  cho {plan.remainingCredits} tín chỉ còn lại
                </p>

                {/* Drop budget summary boxes */}
                <div className="mt-3 grid grid-cols-[1fr_1.45fr] gap-2.5">
                  <div className="flex flex-col items-center justify-center rounded-xl bg-[var(--surface-elevated)] px-3 py-3.5 text-center">
                    <span className="text-[28px] font-bold leading-none text-[var(--green-ink)] tabular-nums">
                      {plan.dropBudget}
                    </span>
                    <span className="mt-1.5 text-[12px] font-medium text-[var(--green-ink)]">
                      lượt được hụt A
                    </span>
                  </div>

                  <div className="flex flex-col justify-center rounded-xl bg-[var(--surface-elevated)] px-3.5 py-3">
                    <span className="text-[12.5px] font-medium text-[var(--ink-strong)]">
                      Mỗi môn dưới A dùng
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1.5 tabular-nums">
                      {[
                        { label: 'B+', cost: '+1' },
                        { label: 'B', cost: '+2' },
                        { label: 'C+', cost: '+3' },
                        { label: 'C', cost: '+4' },
                      ].map((item) => (
                        <span
                          key={item.label}
                          className="rounded-md bg-[var(--surface-pill)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--ink-strong)]"
                        >
                          {item.label} {item.cost}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Combinations Table */}
                {plan.combinations.length > 0 && (
                  <div className="mt-4">
                    <h3 className="text-[14px] font-bold text-[var(--ink)] mb-2">
                      Các cách đạt
                    </h3>
                    <div className="overflow-hidden rounded-xl bg-[var(--surface-elevated)]">
                      <table className="w-full text-center text-[13px] tabular-nums">
                        <thead>
                          <tr className="border-b border-[var(--border-subtle)] text-[11.5px] font-medium text-[var(--ink-muted)]">
                            <th className="py-2.5 pl-3 pr-1 text-left font-normal w-7"></th>
                            <th className="py-2.5 px-1 font-medium">A</th>
                            <th className="py-2.5 px-1 font-medium">B+</th>
                            <th className="py-2.5 px-1 font-medium">B</th>
                            <th className="py-2.5 px-1 font-medium">C+</th>
                            <th className="py-2.5 px-1 font-medium">C</th>
                            <th className="py-2.5 pl-1 pr-3 text-right font-medium">
                              Lượt
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)]">
                          {plan.combinations.map((row, idx) => (
                            <tr key={idx}>
                              <td className="py-2.5 pl-3 pr-1 text-left text-[12px] text-[var(--ink-muted)]">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-1 font-bold text-[var(--ink)]">
                                {row.A > 0 ? row.A : '–'}
                              </td>
                              <td
                                className={`py-2.5 px-1 ${
                                  row['B+'] > 0
                                    ? 'font-medium text-[var(--ink-strong)]'
                                    : 'text-[var(--ink-faint)]'
                                }`}
                              >
                                {row['B+'] > 0 ? row['B+'] : '–'}
                              </td>
                              <td
                                className={`py-2.5 px-1 ${
                                  row.B > 0
                                    ? 'font-medium text-[var(--ink-strong)]'
                                    : 'text-[var(--ink-faint)]'
                                }`}
                              >
                                {row.B > 0 ? row.B : '–'}
                              </td>
                              <td
                                className={`py-2.5 px-1 ${
                                  row['C+'] > 0
                                    ? 'font-medium text-[var(--ink-strong)]'
                                    : 'text-[var(--ink-faint)]'
                                }`}
                              >
                                {row['C+'] > 0 ? row['C+'] : '–'}
                              </td>
                              <td
                                className={`py-2.5 px-1 ${
                                  row.C > 0
                                    ? 'font-medium text-[var(--ink-strong)]'
                                    : 'text-[var(--ink-faint)]'
                                }`}
                              >
                                {row.C > 0 ? row.C : '–'}
                              </td>
                              <td className="py-2.5 pl-1 pr-3 text-right text-[12px] text-[var(--ink-secondary)]">
                                {row.usedDrops}/{row.budget}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {/* SECTION 5: GIẢ LẬP HỌC CẢI THIỆN */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)]">
        <button
          type="button"
          onClick={() => setRetakeOpen((prev) => !prev)}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left"
        >
          <div className="flex items-center gap-2.5">
            <RotateCcw className="h-4 w-4 text-[var(--ink-secondary)]" />
            <div>
              <span className="text-[14px] font-semibold text-[var(--ink)]">
                Giả lập học cải thiện
              </span>
              {retakes.length > 0 && (
                <span className="ml-2 rounded-full bg-[var(--green-bg)] px-2 py-0.5 text-[11.5px] font-semibold text-[var(--green-ink)] tabular-nums">
                  {retakes.length} môn · +{plan.retakeGpaDelta.toFixed(2)}
                </span>
              )}
            </div>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-[var(--ink-secondary)] transition-transform duration-200 ${
              retakeOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {retakeOpen && (
          <div className="border-t border-[var(--border-subtle)] px-4 pt-3 pb-4 space-y-3">
            <p className="text-[12px] leading-relaxed text-[var(--ink-secondary)]">
              Học cải thiện thay điểm cũ bằng điểm mới cao hơn (không tăng tổng tín chỉ
              tích lũy).
            </p>

            {retakes.length > 0 && (
              <div className="space-y-2">
                {retakes.map((item, idx) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[13px] tabular-nums"
                  >
                    <span className="text-[12px] font-medium text-[var(--ink-secondary)] w-5">
                      #{idx + 1}
                    </span>

                    <select
                      aria-label="Số tín chỉ môn cải thiện"
                      value={item.credits}
                      onChange={(e) =>
                        handleUpdateRetake(item.id, {
                          credits: Number(e.target.value),
                        })
                      }
                      className="rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-input)] px-2 py-1 text-[13px] font-medium text-[var(--ink)] outline-none"
                    >
                      {[1, 2, 3, 4, 5].map((tc) => (
                        <option key={tc} value={tc}>
                          {tc} TC
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Điểm cũ"
                      value={item.oldGrade}
                      onChange={(e) =>
                        handleUpdateRetake(item.id, {
                          oldGrade: e.target.value as CtuLetterGrade,
                        })
                      }
                      className="rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-input)] px-2 py-1 text-[13px] font-medium text-[var(--ink-secondary)] outline-none"
                    >
                      {OLD_GRADE_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>

                    <span className="text-[var(--ink-muted)] text-[12px]">→</span>

                    <select
                      aria-label="Điểm dự kiến"
                      value={item.newGrade}
                      onChange={(e) =>
                        handleUpdateRetake(item.id, {
                          newGrade: e.target.value as CtuLetterGrade,
                        })
                      }
                      className="rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-input)] px-2 py-1 text-[13px] font-semibold text-[var(--green-ink)] outline-none"
                    >
                      {NEW_GRADE_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => handleDeleteRetake(item.id)}
                      aria-label="Xóa môn cải thiện"
                      className="ml-auto flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--red-strong)] transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {exceedsRetakeLimit && (
              <div className="flex items-start gap-2 rounded-xl bg-[var(--amber-bg)] px-3 py-2.5 text-[12px] text-[var(--amber-ink)] tabular-nums">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Tổng {plan.retakeCreditsTotal} TC cải thiện vượt quá 5% chương trình (
                  {fivePercentLimit.toFixed(1)} TC) — lưu ý quy định xét hạ bậc tốt
                  nghiệp.
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleAddRetake}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-pill)] py-2.5 text-[13px] font-semibold text-[var(--ink)] hover:bg-[var(--surface-pill-hover)] active:scale-[0.99] transition-all"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm môn cải thiện</span>
            </button>
          </div>
        )}
      </section>

      {/* FOOTNOTE */}
      <p className="text-[11.5px] leading-relaxed text-[var(--ink-muted)]">
        Giả sử mỗi môn {creditsPerCourse} tín chỉ theo thang điểm 4.0 ĐH Cần Thơ (A =
        4.0, mỗi bậc giảm 0.5). Xếp loại chỉ dựa trên GPA, chưa xét trường hợp bị hạ
        mức xếp loại (học lại quá 5% tổng tín chỉ hoặc bị kỷ luật).
      </p>
    </div>
  );
}
