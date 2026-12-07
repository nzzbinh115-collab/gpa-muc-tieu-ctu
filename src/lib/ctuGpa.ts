export type CtuLetterGrade = 'A' | 'B+' | 'B' | 'C+' | 'C' | 'D+' | 'D' | 'F';

export interface CtuGradeInfo {
  letter: CtuLetterGrade;
  gpa4: number;
  min10: number;
  max10: number;
  dropUnits: number; // Cost per 0.5 drop from A (4.0)
  accumulated: boolean;
}

/**
 * Thang điểm quy đổi chuẩn Đại học Cần Thơ (Điều 22 - Quy chế học vụ CTU)
 */
export const CTU_GRADES: readonly CtuGradeInfo[] = [
  { letter: 'A', gpa4: 4.0, min10: 9.0, max10: 10.0, dropUnits: 0, accumulated: true },
  { letter: 'B+', gpa4: 3.5, min10: 8.0, max10: 8.9, dropUnits: 1, accumulated: true },
  { letter: 'B', gpa4: 3.0, min10: 7.0, max10: 7.9, dropUnits: 2, accumulated: true },
  { letter: 'C+', gpa4: 2.5, min10: 6.5, max10: 6.9, dropUnits: 3, accumulated: true },
  { letter: 'C', gpa4: 2.0, min10: 5.5, max10: 6.4, dropUnits: 4, accumulated: true },
  { letter: 'D+', gpa4: 1.5, min10: 5.0, max10: 5.4, dropUnits: 5, accumulated: true },
  { letter: 'D', gpa4: 1.0, min10: 4.0, max10: 4.9, dropUnits: 6, accumulated: true },
  { letter: 'F', gpa4: 0.0, min10: 0.0, max10: 3.9, dropUnits: 8, accumulated: false },
] as const;

export const CTU_GRADE_MAP: Record<CtuLetterGrade, CtuGradeInfo> = CTU_GRADES.reduce(
  (acc, item) => {
    acc[item.letter] = item;
    return acc;
  },
  {} as Record<CtuLetterGrade, CtuGradeInfo>
);

export const GPA_PRESETS = [
  { label: 'Khá', value: 2.5 },
  { label: 'Giỏi', value: 3.2 },
  { label: 'Xuất sắc', value: 3.6 },
] as const;

/**
 * Làm tròn 1 chữ số thập phân theo Điều 22.1 & 22.2 CTU
 */
export function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function score10ToCtuGrade(rawScore10: number): CtuGradeInfo {
  const clamped = Math.max(0, Math.min(10, rawScore10));
  const score = round1(clamped);
  for (const grade of CTU_GRADES) {
    if (score >= grade.min10) {
      return grade;
    }
  }
  return CTU_GRADE_MAP.F;
}

export function getCtuRank(gpa: number): string {
  const rounded = round2(gpa);
  if (rounded >= 3.6) return 'Xuất sắc';
  if (rounded >= 3.2) return 'Giỏi';
  if (rounded >= 2.5) return 'Khá';
  if (rounded >= 2.0) return 'Trung bình';
  return 'Chưa đạt';
}

export interface RetakeCourse {
  id: string;
  name: string;
  credits: number;
  oldGrade: CtuLetterGrade;
  newGrade: CtuLetterGrade;
}

export interface GpaPlanInput {
  currentGpa: number;
  earnedCredits: number;
  totalCredits: number;
  targetGpa: number;
  creditsPerCourse?: number;
  retakes?: RetakeCourse[];
}

export interface GradeCombination {
  A: number;
  'B+': number;
  B: number;
  'C+': number;
  C: number;
  usedDrops: number;
  budget: number;
}

export type GpaPlanStatus = 'invalid' | 'achieved' | 'achievable' | 'impossible';

export interface GpaPlanResult {
  status: GpaPlanStatus;
  baseCurrentGpa: number;
  effectiveCurrentGpa: number;
  retakeCreditsTotal: number;
  retakeGpaDelta: number;
  earnedCredits: number;
  totalCredits: number;
  remainingCredits: number;
  remainingCourses: number;
  creditsPerCourse: number;
  targetGpa: number;
  targetRank: string;
  requiredRemainingGpa: number;
  maxPossibleGpa: number;
  maxPossibleRank: string;
  dropBudget: number;
  combinations: GradeCombination[];
}

/**
 * Sinh các tổ hợp điểm tiêu biểu (A, B+, B, C+, C) đạt đúng mục tiêu
 */
export function generateCombinations(
  courses: number,
  dropBudget: number,
  maxRows = 6
): GradeCombination[] {
  if (courses <= 0) return [];
  if (dropBudget <= 0) {
    return [
      {
        A: courses,
        'B+': 0,
        B: 0,
        'C+': 0,
        C: 0,
        usedDrops: 0,
        budget: 0,
      },
    ];
  }

  // Max useful drop budget if every course is at least C (cost 4)
  const effectiveBudget = Math.min(dropBudget, courses * 4);
  const candidates: GradeCombination[] = [];
  const seen = new Set<string>();

  const pushCandidate = (bPlus: number, b: number, cPlus: number, c: number) => {
    const usedCourses = bPlus + b + cPlus + c;
    if (usedCourses > courses) return;
    const usedDrops = bPlus * 1 + b * 2 + cPlus * 3 + c * 4;
    if (usedDrops > effectiveBudget) return;
    const a = courses - usedCourses;
    const key = `${a}-${bPlus}-${b}-${cPlus}-${c}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({
      A: a,
      'B+': bPlus,
      B: b,
      'C+': cPlus,
      C: c,
      usedDrops,
      budget: dropBudget,
    });
  };

  // Strategy 1: Mostly B+ (and overflow into B if budget > courses)
  {
    let rem = effectiveBudget;
    let bPlus = Math.min(courses, rem);
    rem -= bPlus;
    let b = 0;
    let cPlus = 0;
    let c = 0;
    // Upgrade B+ to B, C+, C if needed to spend remaining drops
    while (rem > 0 && bPlus > 0) {
      bPlus--;
      b++;
      rem--;
    }
    while (rem > 0 && b > 0) {
      b--;
      cPlus++;
      rem--;
    }
    while (rem > 0 && cPlus > 0) {
      cPlus--;
      c++;
      rem--;
    }
    pushCandidate(bPlus, b, cPlus, c);
  }

  // Strategy 2: Mix of B+ and B (roughly half budget in B)
  if (effectiveBudget >= 2) {
    const maxB = Math.min(courses, Math.floor(effectiveBudget / 2));
    const midB = Math.max(1, Math.floor(maxB / 2));
    const rem = effectiveBudget - midB * 2;
    const bPlus = Math.min(courses - midB, rem);
    if (bPlus * 1 + midB * 2 === effectiveBudget) {
      pushCandidate(bPlus, midB, 0, 0);
    }
  }

  // Strategy 3: Max B + remaining B+
  if (effectiveBudget >= 2) {
    const b = Math.min(courses, Math.floor(effectiveBudget / 2));
    const rem = effectiveBudget - b * 2;
    const bPlus = Math.min(courses - b, rem);
    if (bPlus + b <= courses && bPlus + b * 2 <= effectiveBudget) {
      pushCandidate(bPlus, b, 0, 0);
    }
  }

  // Strategy 4: Include 1 C+ (cost 3)
  if (effectiveBudget >= 3) {
    const cPlus = 1;
    const rem = effectiveBudget - 3;
    const b = Math.min(courses - cPlus, Math.floor(rem / 2));
    const bPlus = Math.min(courses - cPlus - b, rem - b * 2);
    pushCandidate(bPlus, b, cPlus, 0);

    // Also variant with C+ and only B+
    if (rem <= courses - cPlus) {
      pushCandidate(rem, 0, cPlus, 0);
    }
  }

  // Strategy 5: Include 1 C (cost 4)
  if (effectiveBudget >= 4) {
    const c = 1;
    const rem = effectiveBudget - 4;
    if (rem <= courses - c) {
      pushCandidate(rem, 0, 0, c);
    }
    const b = Math.min(courses - c, Math.floor(rem / 2));
    const bPlus = Math.min(courses - c - b, rem - b * 2);
    pushCandidate(bPlus, b, 0, c);
  }

  // Strategy 6: Include 2 C (cost 8) if budget allows
  if (effectiveBudget >= 8 && courses >= 2) {
    const c = 2;
    const rem = effectiveBudget - 8;
    const b = Math.min(courses - c, Math.floor(rem / 2));
    const bPlus = Math.min(courses - c - b, rem - b * 2);
    pushCandidate(bPlus, b, 0, c);
  }

  // Sort: highest usedDrops first, then fewest low grades (C -> C+ -> B -> B+)
  candidates.sort((x, y) => {
    if (y.usedDrops !== x.usedDrops) return y.usedDrops - x.usedDrops;
    if (x.C !== y.C) return x.C - y.C;
    if (x['C+'] !== y['C+']) return x['C+'] - y['C+'];
    if (x.B !== y.B) return x.B - y.B;
    return x['B+'] - y['B+'];
  });

  return candidates.slice(0, maxRows);
}

export function calculateGpaPlan(input: GpaPlanInput): GpaPlanResult {
  const creditsPerCourse = Math.max(1, Math.round(input.creditsPerCourse ?? 3));
  const currentGpa = Math.max(0, Math.min(4, input.currentGpa));
  const earnedCredits = Math.max(0, input.earnedCredits);
  const totalCredits = Math.max(0, input.totalCredits);
  const targetGpa = Math.max(0, Math.min(4, input.targetGpa));
  const retakes = input.retakes ?? [];

  if (totalCredits <= 0 || earnedCredits > totalCredits) {
    return {
      status: 'invalid',
      baseCurrentGpa: currentGpa,
      effectiveCurrentGpa: currentGpa,
      retakeCreditsTotal: 0,
      retakeGpaDelta: 0,
      earnedCredits,
      totalCredits,
      remainingCredits: Math.max(0, totalCredits - earnedCredits),
      remainingCourses: 0,
      creditsPerCourse,
      targetGpa,
      targetRank: getCtuRank(targetGpa),
      requiredRemainingGpa: 0,
      maxPossibleGpa: currentGpa,
      maxPossibleRank: getCtuRank(currentGpa),
      dropBudget: 0,
      combinations: [],
    };
  }

  let retakeGain = 0;
  let retakeCreditsTotal = 0;
  for (const r of retakes) {
    const c = Math.max(0, r.credits);
    const oldVal = CTU_GRADE_MAP[r.oldGrade].gpa4;
    const newVal = CTU_GRADE_MAP[r.newGrade].gpa4;
    if (c > 0 && newVal > oldVal) {
      retakeGain += c * (newVal - oldVal);
      retakeCreditsTotal += c;
    }
  }

  const basePoints = currentGpa * earnedCredits;
  const effectivePoints = Math.min(earnedCredits * 4.0, basePoints + retakeGain);
  const effectiveCurrentGpa = earnedCredits > 0 ? effectivePoints / earnedCredits : 0;
  const retakeGpaDelta = Math.max(0, effectiveCurrentGpa - currentGpa);

  const remainingCredits = totalCredits - earnedCredits;
  const remainingCourses =
    remainingCredits === 0
      ? 0
      : Math.max(1, Math.floor(remainingCredits / creditsPerCourse));

  const maxPossibleGpa = Math.min(
    4.0,
    (effectivePoints + remainingCredits * 4.0) / totalCredits
  );
  const targetRank = getCtuRank(targetGpa);
  const maxPossibleRank = getCtuRank(maxPossibleGpa);

  if (remainingCredits === 0) {
    const achieved = effectiveCurrentGpa + 1e-9 >= targetGpa;
    return {
      status: achieved ? 'achieved' : 'impossible',
      baseCurrentGpa: currentGpa,
      effectiveCurrentGpa,
      retakeCreditsTotal,
      retakeGpaDelta,
      earnedCredits,
      totalCredits,
      remainingCredits: 0,
      remainingCourses: 0,
      creditsPerCourse,
      targetGpa,
      targetRank,
      requiredRemainingGpa: 0,
      maxPossibleGpa,
      maxPossibleRank,
      dropBudget: 0,
      combinations: [],
    };
  }

  const neededTotalPoints = targetGpa * totalCredits - effectivePoints;
  const requiredRemainingGpa = neededTotalPoints / remainingCredits;

  if (requiredRemainingGpa > 4.0 + 1e-9) {
    return {
      status: 'impossible',
      baseCurrentGpa: currentGpa,
      effectiveCurrentGpa,
      retakeCreditsTotal,
      retakeGpaDelta,
      earnedCredits,
      totalCredits,
      remainingCredits,
      remainingCourses,
      creditsPerCourse,
      targetGpa,
      targetRank,
      requiredRemainingGpa,
      maxPossibleGpa,
      maxPossibleRank,
      dropBudget: 0,
      combinations: [],
    };
  }

  // Already guaranteed even if all remaining courses are D (1.0) or <= 0
  if (requiredRemainingGpa <= 1.0 + 1e-9) {
    const allowedLoss = Math.max(0, remainingCredits * 4.0 - Math.max(0, neededTotalPoints));
    const dropBudget = Math.floor((allowedLoss + 1e-9) / (0.5 * creditsPerCourse));
    return {
      status: 'achieved',
      baseCurrentGpa: currentGpa,
      effectiveCurrentGpa,
      retakeCreditsTotal,
      retakeGpaDelta,
      earnedCredits,
      totalCredits,
      remainingCredits,
      remainingCourses,
      creditsPerCourse,
      targetGpa,
      targetRank,
      requiredRemainingGpa: Math.max(0, requiredRemainingGpa),
      maxPossibleGpa,
      maxPossibleRank,
      dropBudget,
      combinations: generateCombinations(remainingCourses, dropBudget),
    };
  }

  const allowedLoss = Math.max(0, remainingCredits * 4.0 - neededTotalPoints);
  const dropBudget = Math.floor((allowedLoss + 1e-9) / (0.5 * creditsPerCourse));
  const combinations = generateCombinations(remainingCourses, dropBudget);

  return {
    status: 'achievable',
    baseCurrentGpa: currentGpa,
    effectiveCurrentGpa,
    retakeCreditsTotal,
    retakeGpaDelta,
    earnedCredits,
    totalCredits,
    remainingCredits,
    remainingCourses,
    creditsPerCourse,
    targetGpa,
    targetRank,
    requiredRemainingGpa,
    maxPossibleGpa,
    maxPossibleRank,
    dropBudget,
    combinations,
  };
}

/* ===========================
 * TAB 2: ĐIỂM THÀNH PHẦN MÔN
 * =========================== */

export interface GradeComponentItem {
  id: string;
  name: string;
  weight: number; // Percentage 0..100
  score: string; // Empty string means unknown (to solve for)
}

export interface TargetComponentRequirement {
  grade: CtuGradeInfo;
  requiredScore: number | null; // null if > 10.0 (impossible)
  alreadySecured: boolean; // true if even 0.0 achieves this grade
}

export interface ComponentCalculationResult {
  totalWeight: number;
  isValidWeight: boolean;
  mode: 'complete' | 'predict' | 'incomplete';
  finalScore10: number | null;
  finalGrade: CtuGradeInfo | null;
  missingItem: GradeComponentItem | null;
  requirements: TargetComponentRequirement[];
}

export function calculateComponentGrades(
  items: GradeComponentItem[]
): ComponentCalculationResult {
  const totalWeight = items.reduce((sum, item) => sum + (Number.isFinite(item.weight) ? item.weight : 0), 0);
  const isValidWeight = Math.abs(totalWeight - 100) < 1e-6 && items.length > 0;

  const missingItems = items.filter((it) => it.score.trim() === '');

  if (!isValidWeight) {
    return {
      totalWeight,
      isValidWeight: false,
      mode: 'incomplete',
      finalScore10: null,
      finalGrade: null,
      missingItem: null,
      requirements: [],
    };
  }

  if (missingItems.length === 0) {
    let raw = 0;
    for (const item of items) {
      const val = parseFloat(item.score.replace(',', '.'));
      if (Number.isNaN(val) || val < 0 || val > 10) {
        return {
          totalWeight,
          isValidWeight: true,
          mode: 'incomplete',
          finalScore10: null,
          finalGrade: null,
          missingItem: null,
          requirements: [],
        };
      }
      raw += val * (item.weight / 100);
    }
    const finalScore10 = round1(raw);
    return {
      totalWeight,
      isValidWeight: true,
      mode: 'complete',
      finalScore10,
      finalGrade: score10ToCtuGrade(finalScore10),
      missingItem: null,
      requirements: [],
    };
  }

  if (missingItems.length === 1) {
    const missingItem = missingItems[0];
    if (missingItem.weight <= 0) {
      return {
        totalWeight,
        isValidWeight: true,
        mode: 'incomplete',
        finalScore10: null,
        finalGrade: null,
        missingItem,
        requirements: [],
      };
    }

    let knownWeighted = 0;
    for (const item of items) {
      if (item.id === missingItem.id) continue;
      const val = parseFloat(item.score.replace(',', '.'));
      if (Number.isNaN(val) || val < 0 || val > 10) {
        return {
          totalWeight,
          isValidWeight: true,
          mode: 'incomplete',
          finalScore10: null,
          finalGrade: null,
          missingItem,
          requirements: [],
        };
      }
      knownWeighted += val * (item.weight / 100);
    }

    const targetWeight = missingItem.weight / 100;
    const targetGrades = CTU_GRADES.filter((g) => g.accumulated); // A down to D

    const requirements: TargetComponentRequirement[] = targetGrades.map((grade) => {
      const rawRequired = (grade.min10 - knownWeighted) / targetWeight;
      if (rawRequired <= 1e-9) {
        return { grade, requiredScore: 0, alreadySecured: true };
      }
      // Làm tròn LÊN tới 0.1 để điểm hiển thị luôn đủ đạt bậc tương ứng (vd: 7.83 -> 7.9)
      const ceiled = Math.ceil((rawRequired - 1e-9) * 10) / 10;
      if (ceiled > 10.0 + 1e-9) {
        return { grade, requiredScore: null, alreadySecured: false };
      }
      return { grade, requiredScore: ceiled, alreadySecured: false };
    });

    return {
      totalWeight,
      isValidWeight: true,
      mode: 'predict',
      finalScore10: null,
      finalGrade: null,
      missingItem,
      requirements,
    };
  }

  return {
    totalWeight,
    isValidWeight: true,
    mode: 'incomplete',
    finalScore10: null,
    finalGrade: null,
    missingItem: null,
    requirements: [],
  };
}

/* ===========================
 * TAB 3: BẢNG ĐIỂM THEO HỌC KỲ
 * =========================== */

export type SpecialGrade = 'M' | 'I' | 'W';

export interface CourseRecord {
  id: string;
  code: string;
  name: string;
  credits: number;
  score10: number;
  isConditional: boolean; // Học phần điều kiện (*) - không tính GPA
  specialGrade?: SpecialGrade; // M: Miễn, I: Chưa hoàn thành, W: Rút học phần
  lecturer?: string; // Tên giảng viên (tùy chọn)
  review?: string; // Đánh giá / ghi chú môn học sau khi học xong
}

export interface SemesterRecord {
  id: string;
  academicYear: string; // vd: "2025-2026"
  term: 1 | 2 | 3; // HK1, HK2, HK3
  courses: CourseRecord[];
}

export interface SemesterSummary {
  semester: SemesterRecord;
  shortLabel: string; // vd: "HK1 25-26"
  fullLabel: string; // vd: "HK1 · 2025–2026"
  totalCredits: number;
  gpaCredits: number;
  conditionalCredits: number;
  semesterGpa: number | null;
  cumulativeGpa: number | null;
  cumulativeGpaCredits: number;
  cumulativeTotalCredits: number;
}

export interface TranscriptSummary {
  semesters: SemesterSummary[];
  overallGpa: number;
  overallGpaCredits: number;
  overallTotalCredits: number;
}

export function formatSemesterShortLabel(academicYear: string, term: 1 | 2 | 3): string {
  const parts = academicYear.split('-').map((p) => p.trim());
  if (parts.length === 2 && parts[0].length === 4 && parts[1].length === 4) {
    return `HK${term} ${parts[0].slice(2)}-${parts[1].slice(2)}`;
  }
  return `HK${term} ${academicYear}`;
}

export function sortSemestersChronologically(
  semesters: SemesterRecord[]
): SemesterRecord[] {
  return [...semesters].sort((a, b) => {
    const yearCmp = a.academicYear.localeCompare(b.academicYear);
    if (yearCmp !== 0) return yearCmp;
    return a.term - b.term;
  });
}

/**
 * Theo Quy chế học vụ ĐH Cần Thơ:
 * - ĐTB tích lũy (ĐTBCTL): loại TOÀN BỘ học phần điều kiện (*).
 * - ĐTB học kỳ (ĐTBCHK): chỉ loại Giáo dục thể chất (TC...) và Quốc phòng - An ninh (QP...);
 *   các môn điều kiện có điểm số khác như Năng lực số (CT003, CT004), Ngoại ngữ vẫn tính vào ĐTB học kỳ.
 */
export function isExcludedFromSemesterGpa(course: CourseRecord): boolean {
  if (course.specialGrade) return true;
  if (!course.isConditional) return false;
  const code = course.code.trim().toUpperCase();
  if (code.startsWith('TC') || code.startsWith('QP')) return true;
  const lower = course.name.toLowerCase();
  if (lower.includes('thể chất') || lower.includes('quốc phòng')) return true;
  return false;
}

/**
 * Tính GPA từng học kỳ & GPA tích lũy dồn qua các kỳ (chuẩn CTU):
 * - ĐTB tích lũy loại toàn bộ học phần điều kiện (*); ĐTB học kỳ chỉ loại Thể chất (TC) & Quốc phòng (QP).
 * - Nếu cùng mã môn học lại/cải thiện ở kỳ sau: GPA từng kỳ tính theo điểm kỳ đó;
 *   GPA tích lũy lấy điểm cao nhất và không cộng trùng tín chỉ.
 * - Tín chỉ tích lũy chỉ tính học phần đạt từ D trở lên (Điều 22.3 CTU).
 */
export function calculateTranscriptSummary(
  semesters: SemesterRecord[]
): TranscriptSummary {
  const ordered = sortSemestersChronologically(semesters);

  // Best attempt per course key for cumulative GPA (non-conditional)
  const bestGpaCourses = new Map<string, { credits: number; gpa4: number }>();
  // Track passed conditional courses so total accumulated credits are accurate
  const passedConditionalCourses = new Map<string, number>();

  const summaries: SemesterSummary[] = [];

  for (const sem of ordered) {
    let totalCredits = 0;
    let gpaCredits = 0;
    let conditionalCredits = 0;
    let semGpaCredits = 0;
    let semQualityPoints = 0;

    for (const course of sem.courses) {
      const credits = Math.max(0, course.credits);
      const special = course.specialGrade;

      // Môn I (chưa hoàn thành) và W (rút học phần): không cộng tín chỉ nào, không tính GPA
      if (special === 'I' || special === 'W') {
        continue;
      }

      const normalizedCode = course.code.trim().toUpperCase();
      const dedupKey = normalizedCode
        ? `${normalizedCode}::${course.isConditional || special === 'M' ? course.name.trim().toLowerCase() : ''}`
        : course.id;

      // Môn M (miễn học phần): cộng tín chỉ vào tổng tích lũy, không tính GPA
      if (special === 'M') {
        totalCredits += credits;
        conditionalCredits += credits;
        passedConditionalCourses.set(dedupKey, credits);
        continue;
      }

      const grade = score10ToCtuGrade(course.score10);
      totalCredits += credits;

      // ĐTB học kỳ (CTU): tính mọi môn có điểm số trừ Thể chất (TC) và Quốc phòng (QP)
      if (!isExcludedFromSemesterGpa(course)) {
        semGpaCredits += credits;
        semQualityPoints += credits * grade.gpa4;
      }

      if (course.isConditional) {
        conditionalCredits += credits;
        if (grade.accumulated) {
          passedConditionalCourses.set(dedupKey, credits);
        }
      } else {
        gpaCredits += credits;

        if (grade.accumulated) {
          const existing = bestGpaCourses.get(dedupKey);
          if (!existing || grade.gpa4 > existing.gpa4) {
            bestGpaCourses.set(dedupKey, { credits, gpa4: grade.gpa4 });
          }
        }
      }
    }

    const semesterGpa = semGpaCredits > 0 ? semQualityPoints / semGpaCredits : null;

    let cumGpaCredits = 0;
    let cumQualityPoints = 0;
    for (const entry of bestGpaCourses.values()) {
      cumGpaCredits += entry.credits;
      cumQualityPoints += entry.credits * entry.gpa4;
    }

    let cumCondCredits = 0;
    for (const c of passedConditionalCourses.values()) {
      cumCondCredits += c;
    }

    const cumulativeGpa = cumGpaCredits > 0 ? cumQualityPoints / cumGpaCredits : null;

    summaries.push({
      semester: sem,
      shortLabel: formatSemesterShortLabel(sem.academicYear, sem.term),
      fullLabel: `HK${sem.term} · ${sem.academicYear.replace('-', '–')}`,
      totalCredits,
      gpaCredits,
      conditionalCredits,
      semesterGpa,
      cumulativeGpa,
      cumulativeGpaCredits: cumGpaCredits,
      cumulativeTotalCredits: cumGpaCredits + cumCondCredits,
    });
  }

  const last = summaries[summaries.length - 1];
  return {
    semesters: summaries,
    overallGpa: last?.cumulativeGpa ?? 0,
    overallGpaCredits: last?.cumulativeGpaCredits ?? 0,
    overallTotalCredits: last?.cumulativeTotalCredits ?? 0,
  };
}
