import { describe, it, expect } from 'vitest';
import {
  buildSample11TermPlan,
  evaluateStudyPlan,
  sortPlannedSemesters,
  type PlannedSemester,
} from './studyPlan';
import type { SemesterRecord } from './ctuGpa';

describe('Study Plan Engine (CTU VLKT)', () => {
  it('warns with "Theo kế hoạch mẫu" when prerequisite is not in an earlier term', () => {
    const plan: PlannedSemester[] = [
      {
        id: 'p1',
        title: 'HK1 · 2027–2028',
        academicYear: '2027-2028',
        term: 1,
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
    const sameTermPlan: PlannedSemester[] = [
      {
        id: 'p1',
        title: 'HK1 · 2026–2027',
        academicYear: '2026-2027',
        term: 1,
        courses: [
          { id: '1', code: 'TN261', name: 'Điện từ học', credits: 3, isConditional: false },
          { id: '2', code: 'TN262', name: 'TT. Điện từ học', credits: 1, isConditional: false },
        ],
      },
    ];
    expect(evaluateStudyPlan(sameTermPlan, []).totalWarnings).toBe(0);

    const beforeTheoryPlan: PlannedSemester[] = [
      {
        id: 'p1',
        title: 'HK1 · 2026–2027',
        academicYear: '2026-2027',
        term: 1,
        courses: [
          { id: '2', code: 'TN262', name: 'TT. Điện từ học', credits: 1, isConditional: false },
        ],
      },
      {
        id: 'p2',
        title: 'HK2 · 2026–2027',
        academicYear: '2026-2027',
        term: 2,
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

  it('supports dismissing warnings per course with ignoreWarnings', () => {
    const plan: PlannedSemester[] = [
      {
        id: 'p1',
        title: 'HK1 · 2027–2028',
        academicYear: '2027-2028',
        term: 1,
        courses: [
          {
            id: '1',
            code: 'TN271',
            name: 'Điện động lực học',
            credits: 2,
            isConditional: false,
            ignoreWarnings: true,
          },
        ],
      },
    ];

    const res = evaluateStudyPlan(plan, []);
    expect(res.totalWarnings).toBe(0);
    expect(res.semesters[0].courses[0].warnings).toHaveLength(0);
    expect(res.semesters[0].courses[0].rawWarnings).toHaveLength(1);
  });

  it('auto-sorts semesters chronologically by academicYear + term (and legacy Năm X)', () => {
    const unsorted: PlannedSemester[] = [
      { id: 's3', title: 'HK2 · 2026–2027', academicYear: '2026-2027', term: 2, courses: [] },
      { id: 's1', title: 'HK1 · 2025–2026', academicYear: '2025-2026', term: 1, courses: [] },
      { id: 's2', title: 'HK3 · 2025–2026', academicYear: '2025-2026', term: 3, courses: [] },
    ];
    const sorted = sortPlannedSemesters(unsorted);
    expect(sorted.map((s) => s.id)).toEqual(['s1', 's2', 's3']);
  });

  it('satisfies GRAD group (10 TC) with EITHER TN423 (10 TC) OR TN424 (4 TC) + TN578 (6 TC)', () => {
    const branchA: PlannedSemester[] = [
      {
        id: 'g1',
        title: 'HK2 · 2028–2029',
        academicYear: '2028-2029',
        term: 2,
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
        title: 'HK2 · 2028–2029',
        academicYear: '2028-2029',
        term: 2,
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

  it('skips already-passed transcript courses and infers academic years from transcript', () => {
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
    expect(sample[0].academicYear).toBe('2025-2026');
  });
});
