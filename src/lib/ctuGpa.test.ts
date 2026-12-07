import { describe, it, expect } from 'vitest';
import {
  calculateComponentGrades,
  calculateGpaPlan,
  calculateTranscriptSummary,
  score10ToCtuGrade,
} from './ctuGpa';
import { searchCurriculum, VLKT_CURRICULUM } from '../data/vlktCurriculum';

describe('CTU Grade Scale (Điều 22)', () => {
  it('converts 10-point scores accurately with 1-decimal rounding', () => {
    expect(score10ToCtuGrade(9.0).letter).toBe('A');
    expect(score10ToCtuGrade(8.95).letter).toBe('A'); // rounds to 9.0
    expect(score10ToCtuGrade(8.94).letter).toBe('B+'); // rounds to 8.9
    expect(score10ToCtuGrade(8.0).letter).toBe('B+');
    expect(score10ToCtuGrade(7.0).letter).toBe('B');
    expect(score10ToCtuGrade(6.5).letter).toBe('C+');
    expect(score10ToCtuGrade(5.5).letter).toBe('C');
    expect(score10ToCtuGrade(5.0).letter).toBe('D+');
    expect(score10ToCtuGrade(4.0).letter).toBe('D');
    expect(score10ToCtuGrade(3.94).letter).toBe('F');
  });
});

describe('GPA Plan Calculator', () => {
  it('matches Everytime screenshot 1 impossible scenario (3.30, 105/130 -> 3.60)', () => {
    const res = calculateGpaPlan({
      currentGpa: 3.3,
      earnedCredits: 105,
      totalCredits: 130,
      targetGpa: 3.6,
    });
    expect(res.status).toBe('impossible');
    expect(res.remainingCredits).toBe(25);
    expect(res.remainingCourses).toBe(8);
    expect(res.maxPossibleGpa).toBeCloseTo(3.4346, 2);
    expect(res.maxPossibleRank).toBe('Giỏi');
  });

  it('calculates exact drop budget and valid combinations for CTU 0.5 scale', () => {
    const res = calculateGpaPlan({
      currentGpa: 3.0,
      earnedCredits: 100,
      totalCredits: 130,
      targetGpa: 3.2,
      creditsPerCourse: 3,
    });
    expect(res.status).toBe('achievable');
    expect(res.remainingCredits).toBe(30);
    expect(res.remainingCourses).toBe(10);
    expect(res.dropBudget).toBe(2);
    expect(res.combinations.length).toBeGreaterThan(0);

    for (const combo of res.combinations) {
      const totalCourses = combo.A + combo['B+'] + combo.B + combo['C+'] + combo.C;
      expect(totalCourses).toBe(10);
      const pts =
        100 * 3.0 +
        3 * (combo.A * 4.0 + combo['B+'] * 3.5 + combo.B * 3.0 + combo['C+'] * 2.5 + combo.C * 2.0);
      expect(pts / 130).toBeGreaterThanOrEqual(3.2 - 1e-9);
    }
  });

  it('recalculates GPA when simulating retake courses (học cải thiện)', () => {
    const res = calculateGpaPlan({
      currentGpa: 3.3,
      earnedCredits: 105,
      totalCredits: 130,
      targetGpa: 3.6,
      retakes: [
        { id: '1', name: 'Môn 1', credits: 4, oldGrade: 'D', newGrade: 'A' },
        { id: '2', name: 'Môn 2', credits: 4, oldGrade: 'D+', newGrade: 'A' },
      ],
    });
    expect(res.status).toBe('achievable');
    expect(res.retakeGpaDelta).toBeGreaterThan(0.2);
  });
});

describe('Component Grade Calculator (ceil to 0.1)', () => {
  it('computes final score and letter grade when all components filled', () => {
    const res = calculateComponentGrades([
      { id: '1', name: 'Chuyên cần', weight: 10, score: '9' },
      { id: '2', name: 'Giữa kỳ', weight: 30, score: '8' },
      { id: '3', name: 'Cuối kỳ', weight: 60, score: '9.5' },
    ]);
    expect(res.mode).toBe('complete');
    expect(res.finalScore10).toBe(9.0);
    expect(res.finalGrade?.letter).toBe('A');
  });

  it('rounds UP to 0.1 for minimum required final score (7.833 -> 7.9)', () => {
    const res = calculateComponentGrades([
      { id: '1', name: 'Chuyên cần', weight: 10, score: '9' },
      { id: '2', name: 'Giữa kỳ', weight: 30, score: '8' },
      { id: '3', name: 'Cuối kỳ', weight: 60, score: '' },
    ]);
    expect(res.mode).toBe('predict');
    const forA = res.requirements.find((r) => r.grade.letter === 'A');
    const forBPlus = res.requirements.find((r) => r.grade.letter === 'B+');
    const forD = res.requirements.find((r) => r.grade.letter === 'D');
    // 0.9 + 2.4 = 3.3; (9.0 - 3.3)/0.6 = 9.5 exactly
    expect(forA?.requiredScore).toBe(9.5);
    // (8.0 - 3.3)/0.6 = 7.8333... -> MUST ceil to 7.9 (never 7.8!)
    expect(forBPlus?.requiredScore).toBe(7.9);
    // (4.0 - 3.3)/0.6 = 1.1666... -> MUST ceil to 1.2
    expect(forD?.requiredScore).toBe(1.2);
  });
});

describe('Semester Transcript & Cumulative GPA (CTU)', () => {
  it('excludes conditional (*) courses from GPA while counting semester total credits', () => {
    const summary = calculateTranscriptSummary([
      {
        id: 's1',
        academicYear: '2025-2026',
        term: 1,
        courses: [
          { id: 'c1', code: 'QP010E', name: 'GDQP 1 (*)', credits: 2, score10: 5.5, isConditional: true },
          { id: 'c2', code: 'TN001', name: 'Vi - Tích phân A1', credits: 3, score10: 9.2, isConditional: false }, // A = 4.0
          { id: 'c3', code: 'TN013', name: 'Đại số tuyến tính', credits: 2, score10: 7.5, isConditional: false }, // B = 3.0
        ],
      },
    ]);

    expect(summary.semesters).toHaveLength(1);
    const s1 = summary.semesters[0];
    expect(s1.totalCredits).toBe(7); // 2 + 3 + 2
    expect(s1.gpaCredits).toBe(5); // 3 + 2 (excludes QP010E)
    expect(s1.conditionalCredits).toBe(2);
    // (3*4.0 + 2*3.0) / 5 = 18 / 5 = 3.6
    expect(s1.semesterGpa).toBeCloseTo(3.6, 5);
    expect(s1.cumulativeGpa).toBeCloseTo(3.6, 5);
    expect(summary.overallGpaCredits).toBe(5);
    expect(summary.overallTotalCredits).toBe(7);
  });

  it('takes highest grade for retakes in cumulative GPA without double-counting credits', () => {
    const summary = calculateTranscriptSummary([
      {
        id: 's1',
        academicYear: '2025-2026',
        term: 1,
        courses: [
          { id: 'c1', code: 'TN463E', name: 'Cơ học', credits: 3, score10: 4.5, isConditional: false }, // D = 1.0
          { id: 'c2', code: 'TN013', name: 'Đại số tuyến tính', credits: 2, score10: 9.0, isConditional: false }, // A = 4.0
        ],
      },
      {
        id: 's3',
        academicYear: '2025-2026',
        term: 3,
        courses: [
          { id: 'c3', code: 'TN463E', name: 'Cơ học', credits: 3, score10: 9.2, isConditional: false }, // Retake A = 4.0
        ],
      },
    ]);

    const [s1, s3] = summary.semesters;
    // HK1 GPA: (3*1.0 + 2*4.0) / 5 = 11 / 5 = 2.2
    expect(s1.semesterGpa).toBeCloseTo(2.2, 5);
    expect(s1.cumulativeGpa).toBeCloseTo(2.2, 5);

    // HK3 GPA: only TN463E = 4.0
    expect(s3.semesterGpa).toBeCloseTo(4.0, 5);
    // Cumulative GPA after HK3: TN463E (3*4.0) + TN013 (2*4.0) / 5 = 4.0 (NOT 8 credits!)
    expect(s3.cumulativeGpaCredits).toBe(5);
    expect(s3.cumulativeGpa).toBeCloseTo(4.0, 5);
  });

  it('handles special grades M (exempt), I (incomplete), and W (withdrawn) per CTU rules', () => {
    const summary = calculateTranscriptSummary([
      {
        id: 's1',
        academicYear: '2025-2026',
        term: 1,
        courses: [
          {
            id: 'c1',
            code: 'XH023',
            name: 'Anh văn căn bản 1 (*)',
            credits: 4,
            score10: 0,
            isConditional: true,
            specialGrade: 'M',
          },
          {
            id: 'c2',
            code: 'TN261',
            name: 'Điện từ học',
            credits: 3,
            score10: 8.5, // B+ = 3.5
            isConditional: false,
          },
          {
            id: 'c3',
            code: 'TN263',
            name: 'Quang học',
            credits: 3,
            score10: 0,
            isConditional: false,
            specialGrade: 'I',
          },
          {
            id: 'c4',
            code: 'ML014',
            name: 'Triết học Mác - Lênin',
            credits: 3,
            score10: 0,
            isConditional: false,
            specialGrade: 'W',
          },
        ],
      },
    ]);

    const s1 = summary.semesters[0];
    // M (4 TC) + TN261 (3 TC) = 7 TC; I and W add 0 credits
    expect(s1.totalCredits).toBe(7);
    expect(s1.gpaCredits).toBe(3);
    expect(s1.semesterGpa).toBeCloseTo(3.5, 5);
    expect(summary.overallGpa).toBeCloseTo(3.5, 5);
    expect(summary.overallGpaCredits).toBe(3);
    expect(summary.overallTotalCredits).toBe(7); // includes 4 TC from M
  });

  it('matches CTU portal HK2 2025-2026: includes CT003/CT004 in semester GPA (3.81) while excluding them from cumulative GPA (3.75)', () => {
    const summary = calculateTranscriptSummary([
      {
        id: 'hk2',
        academicYear: '2025-2026',
        term: 2,
        courses: [
          { id: '1', code: 'CT003', name: 'Năng lực số ứng dụng (*)', credits: 1, score10: 9.0, isConditional: true },
          { id: '2', code: 'CT004', name: 'Thực hành Năng lực số ứng dụng (*)', credits: 2, score10: 9.0, isConditional: true },
          { id: '3', code: 'KN002E', name: 'Đổi mới sáng tạo và khởi nghiệp', credits: 2, score10: 9.0, isConditional: false },
          { id: '4', code: 'ML014', name: 'Triết học Mác - Lênin', credits: 3, score10: 8.0, isConditional: false },
          { id: '5', code: 'TC025', name: 'Cờ vua 1 (*)', credits: 1, score10: 9.2, isConditional: true },
          { id: '6', code: 'TN013', name: 'Đại số tuyến tính', credits: 2, score10: 8.3, isConditional: false },
          { id: '7', code: 'TN259', name: 'Nhiệt học', credits: 2, score10: 9.8, isConditional: false },
          { id: '8', code: 'TN260', name: 'TT. Nhiệt học', credits: 1, score10: 9.5, isConditional: false },
        ],
      },
    ]);

    const hk2 = summary.semesters[0];
    // Semester GPA includes CT003 (1) + CT004 (2), excludes TC025 (1): 49.5 / 13 = 3.8077 -> 3.81
    expect(hk2.semesterGpa).toBeCloseTo(3.8077, 3);
    // Cumulative GPA excludes all (*): 37.5 / 10 = 3.75
    expect(hk2.cumulativeGpa).toBeCloseTo(3.75, 5);
    expect(hk2.totalCredits).toBe(14);
    expect(hk2.gpaCredits).toBe(10);
  });
});

describe('VLKT Curriculum Catalog & Search', () => {
  it('loads all 100 entries (98 courses with TC100 split into 3)', () => {
    expect(VLKT_CURRICULUM.length).toBe(100);
    const conditionalCount = VLKT_CURRICULUM.filter((c) => c.isConditional).length;
    expect(conditionalCount).toBe(21); // 4 QP + 3 TC100 + 6 AV + 6 PV + 2 CT
  });

  it('supports accent-insensitive name and code search', () => {
    const byName = searchCurriculum('dien tu hoc');
    expect(byName.some((c) => c.code === 'TN261')).toBe(true);

    const byCode = searchCurriculum('qp010');
    expect(byCode[0].code).toBe('QP010E');
    expect(byCode[0].isConditional).toBe(true);
  });
});
