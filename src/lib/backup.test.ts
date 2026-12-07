import { describe, it, expect } from 'vitest';
import {
  buildBackupPayload,
  formatBackupFilename,
  parseBackupJson,
  type AppBackupData,
} from './backup';

const SAMPLE_DATA: AppBackupData = {
  currentGpaStr: '3.45',
  earnedCreditsStr: '60',
  totalCreditsStr: '117',
  targetGpaStr: '3.6',
  creditsPerCourse: 3,
  retakes: [],
  semesters: [
    {
      id: 'sem-1',
      academicYear: '2025-2026',
      term: 1,
      courses: [
        {
          id: 'c1',
          code: 'TN261',
          name: 'Điện từ học',
          credits: 3,
          score10: 8.5,
          isConditional: false,
          lecturer: 'Thầy Nguyễn Văn A',
          review: 'Thầy giảng dễ hiểu, đề thi sát bài tập.',
        },
      ],
    },
  ],
  components: [
    { id: '1', name: 'Chuyên cần', weight: 10, score: '9' },
    { id: '2', name: 'Giữa kỳ', weight: 30, score: '8' },
    { id: '3', name: 'Cuối kỳ', weight: 60, score: '' },
  ],
};

describe('Backup & Restore JSON', () => {
  it('round-trips valid backup payloads cleanly', () => {
    const payload = buildBackupPayload(SAMPLE_DATA);
    const json = JSON.stringify(payload);
    const parsed = parseBackupJson(json);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.currentGpaStr).toBe('3.45');
      expect(parsed.data.semesters).toHaveLength(1);
      expect(parsed.data.semesters[0].courses[0].code).toBe('TN261');
      expect(parsed.data.semesters[0].courses[0].lecturer).toBe('Thầy Nguyễn Văn A');
      expect(parsed.data.semesters[0].courses[0].review).toContain('Thầy giảng dễ hiểu');
    }
  });

  it('rejects invalid JSON or unrelated files safely', () => {
    expect(parseBackupJson('{bad json').ok).toBe(false);
    expect(parseBackupJson(JSON.stringify({ app: 'other', data: {} })).ok).toBe(false);
    expect(
      parseBackupJson(JSON.stringify({ app: 'ctu-gpa-planner', data: { foo: 1 } })).ok
    ).toBe(false);
  });

  it('formats backup filename with YYYY-MM-DD', () => {
    const name = formatBackupFilename(new Date('2026-12-08T10:00:00Z'));
    expect(name).toBe('gpa-ctu-backup-2026-12-08.json');
  });
});
