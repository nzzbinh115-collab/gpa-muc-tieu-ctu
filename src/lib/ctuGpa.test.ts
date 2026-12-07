import { describe, it, expect } from 'vitest';
import {
  calculateComponentGrades,
  calculateGpaPlan,
  score10ToCtuGrade,
} from './ctuGpa';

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

    // Every generated combination must meet or exceed targetGpa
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
        { id: '1', name: 'Môn 1', credits: 4, oldGrade: 'D', newGrade: 'A' }, // +12 pts
        { id: '2', name: 'Môn 2', credits: 4, oldGrade: 'D+', newGrade: 'A' }, // +10 pts
      ],
    });
    // Base points 346.5 + 22 = 368.5; + 25*4 = 468.5; 468.5/130 = 3.6038 >= 3.60!
    expect(res.status).toBe('achievable');
    expect(res.retakeGpaDelta).toBeGreaterThan(0.2);
  });
});

describe('Component Grade Calculator', () => {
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

  it('predicts minimum final exam score for each CTU grade', () => {
    const res = calculateComponentGrades([
      { id: '1', name: 'Chuyên cần', weight: 10, score: '9' },
      { id: '2', name: 'Giữa kỳ', weight: 30, score: '8' },
      { id: '3', name: 'Cuối kỳ', weight: 60, score: '' },
    ]);
    expect(res.mode).toBe('predict');
    const forA = res.requirements.find((r) => r.grade.letter === 'A');
    const forBPlus = res.requirements.find((r) => r.grade.letter === 'B+');
    // 0.9 + 2.4 = 3.3; 3.3 + 0.6 * 9.5 = 9.0 -> A (9.4 gives 8.94 -> 8.9 -> B+)
    expect(forA?.requiredScore).toBe(9.5);
    // 3.3 + 0.6 * 7.8 = 7.98 -> rounds to 8.0 -> B+!
    expect(forBPlus?.requiredScore).toBe(7.8);
  });
});
