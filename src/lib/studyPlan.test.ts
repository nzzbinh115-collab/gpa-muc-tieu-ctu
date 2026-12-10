import { describe, it, expect } from 'vitest';
import {
  buildSample11TermPlan,
  evaluateStudyPlan,
  type PlannedSemester,
} from './studyPlan';
import type { SemesterRecord } from './ctuGpa';

describe('Study Plan Engine (CTU VLKT)', () => {
  it('warns with "Theo kế hoạch mẫu" when prerequisite is not in an earlier term', () => {
    const plan: PlannedSemester[] = [
      {
        id: 'p1',
        title: 'HK1 · Năm 3',
        courses: [
          { id: '1', code: 'TN271', name: 'Điện động lực học', credits: 2, isConditional: false },
        ],
      },
    ];

    const res = evaluateStudyPlan(plan, []);
    expect(res.totalWarnings).toBe(1);
    expect(res.semesters[0].courses[0].warnings[0]).toBe(
      'Theo kế hoạch mẫu: cần trước TN261, TN267'
    );
  });

  it('allows corequisite practical course in the SAME term without warning, but warns if placed BEFORE theory', () => {
    // Same term -> OK (0 warnings)
    const sameTermPlan: PlannedSemester[] = [
      {
        id: 'p1',
        title: 'HK1 · Năm 2',
        courses: [
          { id: '1', code: 'TN261', name: 'Điện từ học', credits: 3, isConditional: false },
          { id: '2', code: 'TN262', name: 'TT. Điện từ học', credits: 1, isConditional: false },
        ],
      },
    ];
    expect(evaluateStudyPlan(sameTermPlan, []).totalWarnings).toBe(0);

    // Placed BEFORE theory -> soft warning
    const beforeTheoryPlan: PlannedSemester[] = [
      {
        id: 'p1',
        title: 'HK1 · Năm 2',
        courses: [
          { id: '2', code: 'TN262', name: 'TT. Điện từ học', credits: 1, isConditional: false },
        ],
      },
      {
        id: 'p2',
        title: 'HK1 · Năm 3',
        courses: [
          { id: '1', code: 'TN261', name: 'Điện từ học', credits: 3, isConditional: false },
        ],
      },
    ];
    const evalBefore = evaluateStudyPlan(beforeTheoryPlan, []);
    expect(evalBefore.totalWarnings).toBe(1);
    expect(evalBefore.semesters[0].courses[0].warnings[0]).toContain(
      'Theo kế hoạch mẫu: học cùng hoặc sau TN261'
    );
  });

  it('satisfies GRAD group (10 TC) with EITHER TN423 (10 TC) OR TN424 (4 TC) + TN578 (6 TC)', () => {
    const branchA: PlannedSemester[] = [
      {
        id: 'g1',
        title: 'HK cuối',
        courses: [
          { id: '1', code: 'TN423', name: 'Luận văn tốt nghiệp - VLKT', credits: 10, isConditional: false },
        ],
      },
    ];
    const evalA = evaluateStudyPlan(branchA, []);
    const gradA = evalA.groups.find((g) => g.id === 'GRAD');
    expect(gradA?.satisfied).toBe(true);
    expect(gradA?.detail).toContain('TN423');

    const branchB: PlannedSemester[] = [
      {
        id: 'g1',
        title: 'HK cuối',
        courses: [
          { id: '1', code: 'TN424', name: 'Tiểu luận tốt nghiệp - VLKT', credits: 4, isConditional: false },
          { id: '2', code: 'TN578', name: 'Thực tập cơ sở - VLKT', credits: 6, isConditional: false },
        ],
      },
    ];
    const evalB = evaluateStudyPlan(branchB, []);
    const gradB = evalB.groups.find((g) => g.id === 'GRAD');
    expect(gradB?.satisfied).toBe(true);
    expect(gradB?.detail).toContain('TN424 + TN578');
  });

  it('skips already-passed transcript courses when building sample 11-term plan', () => {
    const transcript: SemesterRecord[] = [
      {
        id: 's1',
        academicYear: '2025-2026',
        term: 1,
        courses: [
          { id: 'c1', code: 'TN001', name: 'Vi - Tích phân A1', credits: 3, score10: 8.5, isConditional: false },
          { id: 'c2', code: 'XH023', name: 'Anh văn căn bản 1 (*)', credits: 4, score10: 0, isConditional: true, specialGrade: 'M' },
        ],
      },
    ];

    const sample = buildSample11TermPlan(transcript);
    const allCodes = sample.flatMap((s) => s.courses.map((c) => c.code));
    expect(allCodes).not.toContain('TN001');
    expect(allCodes).not.toContain('XH023');
    expect(allCodes).toContain('TN463E');
  });

  it('emits soft term-cycle warning for CSN/CN placed in different HK cycle, but skips ĐC courses', () => {
    const plan: PlannedSemester[] = [
      {
        id: 'p1',
        title: 'HK2 · Năm 2',
        termCycle: 2,
        courses: [
          // TN261 (CSN) suggestedTerm = 4 (HK1) -> placed in HK2 -> should warn
          { id: '1', code: 'TN261', name: 'Điện từ học', credits: 3, isConditional: false },
          // TN001 (ĐC) suggestedTerm = 1 (HK1) -> placed in HK2 -> ĐC skips term-cycle warning
          { id: '2', code: 'TN001', name: 'Vi - Tích phân A1', credits: 3, isConditional: false },
        ],
      },
    ];

    const res = evaluateStudyPlan(plan, []);
    const tn261Warnings = res.semesters[0].courses[0].warnings;
    const tn001Warnings = res.semesters[0].courses[1].warnings;

    expect(tn261Warnings.some((w) => w.includes('thường mở ở HK1'))).toBe(true);
    expect(tn001Warnings).toHaveLength(0);
  });
});
