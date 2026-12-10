import {
  ELECTIVE_GROUP_TARGETS,
  VLKT_CURRICULUM,
  VLKT_PROGRAM_TOTAL_CREDITS,
  VLKT_REQUIRED_CREDITS,
  type CurriculumCourse,
  type ElectiveGroupId,
} from '../data/vlktCurriculum';
import { score10ToCtuGrade, type SemesterRecord } from './ctuGpa';

export interface PlannedCourse {
  id: string;
  code: string;
  name: string;
  credits: number;
  isConditional: boolean;
}

export interface PlannedSemester {
  id: string;
  title: string; // vd: "HK1 · Năm 2" hoặc "HK2 · 2026–2027"
  termCycle?: 1 | 2 | 3; // 1 = HK1, 2 = HK2, 3 = HK3 (Hè)
  courses: PlannedCourse[];
}

export function getSuggestedTermCycle(suggestedTerm?: number): 1 | 2 | 3 | null {
  if (!suggestedTerm || suggestedTerm < 1) return null;
  if (suggestedTerm === 11) return 3;
  const mod = suggestedTerm % 3;
  if (mod === 1) return 1;
  if (mod === 2) return 2;
  return 3;
}

export function detectPlannedSemesterCycle(
  sem: Pick<PlannedSemester, 'title' | 'termCycle'>
): 1 | 2 | 3 | null {
  if (sem.termCycle === 1 || sem.termCycle === 2 || sem.termCycle === 3) {
    return sem.termCycle;
  }
  const t = sem.title.toLowerCase();
  if (/hk\s*3|học kỳ\s*3|\bhè\b/.test(t)) return 3;
  if (/hk\s*2|học kỳ\s*2/.test(t)) return 2;
  if (/hk\s*1|học kỳ\s*1/.test(t)) return 1;
  return null;
}

export interface PlannedCourseEvaluation {
  course: PlannedCourse;
  alreadyCompleted: boolean;
  warnings: string[];
}

export interface PlannedSemesterEvaluation {
  semester: PlannedSemester;
  totalCredits: number;
  creditsBeforeTerm: number;
  creditsAfterTerm: number;
  courses: PlannedCourseEvaluation[];
  warningCount: number;
}

export interface GroupProgress {
  id: 'REQUIRED' | ElectiveGroupId;
  label: string;
  completedCredits: number;
  plannedCredits: number;
  targetCredits: number;
  satisfied: boolean;
  detail?: string;
}

export interface StudyPlanSummary {
  completedCodes: Set<string>;
  completedTotalCredits: number;
  plannedUniqueCredits: number;
  combinedCredits: number;
  targetTotalCredits: number;
  semesters: PlannedSemesterEvaluation[];
  groups: GroupProgress[];
  totalWarnings: number;
  missingRequiredCourses: CurriculumCourse[];
}

const CURRICULUM_BY_CODE = new Map<string, CurriculumCourse>();
for (const c of VLKT_CURRICULUM) {
  if (!CURRICULUM_BY_CODE.has(c.code)) {
    CURRICULUM_BY_CODE.set(c.code, c);
  }
}

export function normalizeCourseCode(code: string): string {
  const c = code.trim().toUpperCase();
  // Trong bảng 11 kỳ cũ ghi KL001E, file QĐ 3268 ghi KL010E (đều là Pháp luật đại cương)
  if (c === 'KL001E') return 'KL010E';
  // Trong bảng 11 kỳ cũ ghi TN076/TN077, file QĐ 3268 ghi TN576/TN577 (Vật lý điện tử)
  if (c === 'TN076') return 'TN576';
  if (c === 'TN077') return 'TN577';
  return c;
}

export function findCurriculumCourse(code: string): CurriculumCourse | undefined {
  return CURRICULUM_BY_CODE.get(normalizeCourseCode(code));
}

export interface CompletedTranscriptData {
  completedCodes: Set<string>;
  peCompletedCredits: number;
  completedTotalCredits: number;
  completedCreditsByCode: Map<string, number>;
}

/**
 * Trích xuất danh sách học phần đã hoàn thành (đạt >= D hoặc Miễn M) từ Tab Bảng điểm
 */
export function extractCompletedFromTranscript(
  semesters: SemesterRecord[]
): CompletedTranscriptData {
  const completedCodes = new Set<string>();
  const completedCreditsByCode = new Map<string, number>();
  const peCourses = new Map<string, number>();

  for (const sem of semesters) {
    for (const c of sem.courses) {
      if (c.specialGrade === 'I' || c.specialGrade === 'W') continue;
      const passed =
        c.specialGrade === 'M' || score10ToCtuGrade(c.score10).accumulated;
      if (!passed) continue;

      const normCode = normalizeCourseCode(c.code);
      const credits = Math.max(0, c.credits);

      if (normCode.startsWith('TC')) {
        const peKey = `${normCode}::${c.name.trim().toLowerCase()}`;
        peCourses.set(peKey, credits);
        completedCodes.add(normCode);
      } else if (normCode) {
        completedCodes.add(normCode);
        completedCreditsByCode.set(normCode, credits);
      } else {
        completedCreditsByCode.set(c.id, credits);
      }
    }
  }

  let peCompletedCredits = 0;
  for (const cr of peCourses.values()) peCompletedCredits += cr;

  let nonPeCredits = 0;
  for (const cr of completedCreditsByCode.values()) nonPeCredits += cr;

  return {
    completedCodes,
    peCompletedCredits,
    completedTotalCredits: nonPeCredits + peCompletedCredits,
    completedCreditsByCode,
  };
}

/**
 * Đánh giá toàn bộ lộ trình học:
 * - Tự đồng bộ môn đã học từ Bảng điểm
 * - Kiểm tra tiên quyết (cần học ở kỳ TRƯỚC), song hành (được học CÙNG kỳ hoặc trước), mốc >= 105 TC
 * - Nhãn cảnh báo mềm ghi rõ "Theo kế hoạch mẫu: ..."
 * - Nhóm Tốt nghiệp 10 TC hỗ trợ 2 nhánh thay nhau: TN423 (10 TC) HOẶC TN424 (4 TC) + TN578 (6 TC)
 */
export function evaluateStudyPlan(
  plannedSemesters: PlannedSemester[],
  transcriptSemesters: SemesterRecord[]
): StudyPlanSummary {
  const completed = extractCompletedFromTranscript(transcriptSemesters);

  const codesCompletedBefore = new Set<string>(completed.completedCodes);
  const allPlannedCodes = new Set<string>();
  const plannedCreditsByCode = new Map<string, number>();
  let pePlannedCredits = 0;

  let runningCredits = completed.completedTotalCredits;
  let totalWarnings = 0;
  const semesterEvals: PlannedSemesterEvaluation[] = [];

  for (const sem of plannedSemesters) {
    const creditsBeforeTerm = runningCredits;
    const codesInThisTerm = new Set<string>();
    for (const c of sem.courses) {
      const code = normalizeCourseCode(c.code);
      if (code) codesInThisTerm.add(code);
    }

    const codesAvailableByThisTerm = new Set<string>([
      ...codesCompletedBefore,
      ...codesInThisTerm,
    ]);

    let semCredits = 0;
    let semWarnings = 0;
    const courseEvals: PlannedCourseEvaluation[] = [];
    const plannedCycle = detectPlannedSemesterCycle(sem);

    for (const course of sem.courses) {
      const normCode = normalizeCourseCode(course.code);
      const isPe = normCode.startsWith('TC');
      const alreadyCompleted =
        !isPe && Boolean(normCode) && completed.completedCodes.has(normCode);
      const credits = Math.max(0, course.credits);
      semCredits += credits;

      const warnings: string[] = [];
      const meta = normCode ? findCurriculumCourse(normCode) : undefined;

      if (meta && !alreadyCompleted) {
        // 1. Học phần tiên quyết: phải hoàn thành ở kỳ TRƯỚC
        if (meta.prerequisites && meta.prerequisites.length > 0) {
          const missingPrereqs = meta.prerequisites.filter(
            (req) => !codesCompletedBefore.has(normalizeCourseCode(req))
          );
          if (missingPrereqs.length > 0) {
            warnings.push(
              `Theo kế hoạch mẫu: cần trước ${missingPrereqs.join(', ')}`
            );
          }
        }

        // 2. Học phần song hành: được xếp CÙNG kỳ hoặc sau, chỉ cảnh báo nếu xếp TRƯỚC môn lý thuyết
        if (meta.corequisites && meta.corequisites.length > 0) {
          const missingCoreqs = meta.corequisites.filter(
            (req) => !codesAvailableByThisTerm.has(normalizeCourseCode(req))
          );
          if (missingCoreqs.length > 0) {
            warnings.push(
              `Theo kế hoạch mẫu: học cùng hoặc sau ${missingCoreqs.join(', ')}`
            );
          }
        }

        // 3. Yêu cầu tích lũy tối thiểu (vd >= 105 TC cho TN423 / TN424)
        if (
          meta.minCreditsRequired &&
          creditsBeforeTerm < meta.minCreditsRequired
        ) {
          warnings.push(
            `Theo kế hoạch mẫu: cần ≥ ${meta.minCreditsRequired} TC trước kỳ này (hiện có ${creditsBeforeTerm} TC)`
          );
        }

        // 4. Cảnh báo mềm lệch nhịp mở lớp (HK1 / HK2 / Hè) cho CSN & CN (bỏ qua ĐC & nhóm Tốt nghiệp)
        if (
          (meta.group === 'CSN' || meta.group === 'CN') &&
          meta.electiveGroup !== 'GRAD' &&
          plannedCycle !== null
        ) {
          const suggestedCycle = getSuggestedTermCycle(meta.suggestedTerm);
          if (suggestedCycle !== null && suggestedCycle !== plannedCycle) {
            const cycleLabel =
              suggestedCycle === 3 ? 'HK3 (Hè)' : `HK${suggestedCycle}`;
            warnings.push(
              `Theo kế hoạch mẫu: thường mở ở ${cycleLabel} — nhớ kiểm tra lịch mở lớp`
            );
          }
        }
      }

      if (warnings.length > 0) {
        semWarnings += warnings.length;
        totalWarnings += warnings.length;
      }

      courseEvals.push({
        course,
        alreadyCompleted,
        warnings,
      });

      if (!alreadyCompleted) {
        if (isPe) {
          pePlannedCredits += credits;
          runningCredits += credits;
        } else if (normCode) {
          if (!allPlannedCodes.has(normCode)) {
            allPlannedCodes.add(normCode);
            plannedCreditsByCode.set(normCode, credits);
            runningCredits += credits;
          }
        } else {
          plannedCreditsByCode.set(course.id, credits);
          runningCredits += credits;
        }
      }
    }

    for (const code of codesInThisTerm) {
      codesCompletedBefore.add(code);
    }

    semesterEvals.push({
      semester: sem,
      totalCredits: semCredits,
      creditsBeforeTerm,
      creditsAfterTerm: runningCredits,
      courses: courseEvals,
      warningCount: semWarnings,
    });
  }

  // Compute progress per requirement group
  let reqCompleted = 0;
  let reqPlanned = 0;
  const missingRequiredCourses: CurriculumCourse[] = [];

  for (const c of VLKT_CURRICULUM) {
    if (!c.isRequired) continue;
    const normCode = normalizeCourseCode(c.code);
    if (completed.completedCodes.has(normCode)) {
      reqCompleted += c.credits;
    } else if (allPlannedCodes.has(normCode)) {
      reqPlanned += c.credits;
    } else {
      missingRequiredCourses.push(c);
    }
  }

  const groups: GroupProgress[] = [
    {
      id: 'REQUIRED',
      label: 'Bắt buộc',
      completedCredits: reqCompleted,
      plannedCredits: reqPlanned,
      targetCredits: VLKT_REQUIRED_CREDITS,
      satisfied: reqCompleted + reqPlanned >= VLKT_REQUIRED_CREDITS,
    },
  ];

  for (const target of ELECTIVE_GROUP_TARGETS) {
    if (target.id === 'PE') {
      const done = completed.peCompletedCredits;
      const plan = pePlannedCredits;
      groups.push({
        id: 'PE',
        label: target.label,
        completedCredits: done,
        plannedCredits: plan,
        targetCredits: target.targetCredits,
        satisfied: done + plan >= target.targetCredits,
      });
      continue;
    }

    let done = 0;
    let plan = 0;
    for (const c of VLKT_CURRICULUM) {
      if (c.electiveGroup !== target.id) continue;
      const normCode = normalizeCourseCode(c.code);
      if (completed.completedCodes.has(normCode)) {
        done += c.credits;
      } else if (allPlannedCodes.has(normCode)) {
        plan += c.credits;
      }
    }

    let detail: string | undefined;
    if (target.id === 'GRAD') {
      const hasLvtn =
        completed.completedCodes.has('TN423') || allPlannedCodes.has('TN423');
      const hasTltn =
        completed.completedCodes.has('TN424') || allPlannedCodes.has('TN424');
      const hasTtcs =
        completed.completedCodes.has('TN578') || allPlannedCodes.has('TN578');

      if (hasLvtn) {
        detail = 'Nhánh Luận văn (TN423)';
      } else if (hasTltn && hasTtcs) {
        detail = 'Nhánh Tiểu luận + TTCS (TN424 + TN578)';
      } else if (done + plan >= target.targetCredits) {
        detail = 'Đủ 10 TC học phần thay thế';
      } else {
        detail = 'Chọn TN423 (10 TC) hoặc TN424 (4) + TN578 (6)';
      }
    }

    groups.push({
      id: target.id,
      label: target.label,
      completedCredits: done,
      plannedCredits: plan,
      targetCredits: target.targetCredits,
      satisfied: done + plan >= target.targetCredits,
      detail,
    });
  }

  const plannedUniqueCredits = Math.max(
    0,
    runningCredits - completed.completedTotalCredits
  );

  return {
    completedCodes: completed.completedCodes,
    completedTotalCredits: completed.completedTotalCredits,
    plannedUniqueCredits,
    combinedCredits: runningCredits,
    targetTotalCredits: VLKT_PROGRAM_TOTAL_CREDITS,
    semesters: semesterEvals,
    groups,
    totalWarnings,
    missingRequiredCourses,
  };
}

const SAMPLE_TERM_TITLES: Record<number, string> = {
  1: 'HK1 · Năm 1',
  2: 'HK2 · Năm 1',
  3: 'HK3 · Năm 1',
  4: 'HK1 · Năm 2',
  5: 'HK2 · Năm 2',
  6: 'HK3 · Năm 2',
  7: 'HK1 · Năm 3',
  8: 'HK2 · Năm 3',
  9: 'HK3 · Năm 3',
  10: 'HK1 · Năm 4',
  11: 'HK2/3 · Năm 4 (Tốt nghiệp)',
};

/**
 * Tạo kế hoạch tham khảo 11 học kỳ theo CTĐT CTU, tự động bỏ qua các môn đã hoàn thành ở Bảng điểm
 */
export function buildSample11TermPlan(
  transcriptSemesters: SemesterRecord[]
): PlannedSemester[] {
  const completed = extractCompletedFromTranscript(transcriptSemesters);
  let remainingPeToPlace = Math.max(0, 3 - completed.peCompletedCredits);

  const buckets = new Map<number, PlannedCourse[]>();
  for (let t = 1; t <= 11; t++) buckets.set(t, []);

  VLKT_CURRICULUM.forEach((c, idx) => {
    if (!c.suggestedTerm) return;
    const normCode = normalizeCourseCode(c.code);

    if (normCode.startsWith('TC')) {
      if (remainingPeToPlace <= 0) return;
      remainingPeToPlace -= c.credits;
    } else if (completed.completedCodes.has(normCode)) {
      return;
    }

    buckets.get(c.suggestedTerm)?.push({
      id: `sample-${c.code}-${idx}`,
      code: c.code,
      name: c.name,
      credits: c.credits,
      isConditional: c.isConditional,
    });
  });

  const result: PlannedSemester[] = [];
  for (let t = 1; t <= 11; t++) {
    const courses = buckets.get(t) ?? [];
    if (courses.length === 0) continue;
    result.push({
      id: `plan-sample-${t}-${Date.now()}`,
      title: SAMPLE_TERM_TITLES[t] ?? `Học kỳ ${t}`,
      termCycle: getSuggestedTermCycle(t) ?? undefined,
      courses,
    });
  }
  return result;
}
