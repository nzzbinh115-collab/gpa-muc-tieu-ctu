import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type {
  GradeComponentItem,
  RetakeCourse,
  SemesterRecord,
} from './ctuGpa';
import type { ExamRecord, TimetableSession } from './timetable';
import type { PlannedSemester } from './studyPlan';
import type { SelfStudyTopic } from './selfStudy';

export interface AppBackupData {
  currentGpaStr: string;
  earnedCreditsStr: string;
  totalCreditsStr: string;
  targetGpaStr: string;
  creditsPerCourse: number;
  retakes: RetakeCourse[];
  semesters: SemesterRecord[];
  components: GradeComponentItem[];
  timetable?: TimetableSession[];
  semesterStartDate?: string;
  exams?: ExamRecord[];
  studyPlan?: PlannedSemester[];
  selfStudy?: SelfStudyTopic[];
}

export interface AppBackupPayload {
  app: 'ctu-gpa-planner';
  version: 1;
  exportedAt: string;
  data: AppBackupData;
}

export function buildBackupPayload(data: AppBackupData): AppBackupPayload {
  return {
    app: 'ctu-gpa-planner',
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
}

export function formatBackupFilename(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `gpa-ctu-backup-${y}-${m}-${d}.json`;
}

export function parseBackupJson(
  rawText: string
): { ok: true; data: AppBackupData; exportedAt: string } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'File không đúng định dạng JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Nội dung file sao lưu không hợp lệ.' };
  }

  const obj = parsed as Partial<AppBackupPayload>;
  if (obj.app !== 'ctu-gpa-planner' || !obj.data || typeof obj.data !== 'object') {
    return {
      ok: false,
      error: 'File này không phải bản sao lưu của app GPA Mục Tiêu CTU.',
    };
  }

  const d = obj.data as Partial<AppBackupData>;
  if (
    typeof d.currentGpaStr !== 'string' ||
    typeof d.earnedCreditsStr !== 'string' ||
    typeof d.totalCreditsStr !== 'string' ||
    typeof d.targetGpaStr !== 'string' ||
    typeof d.creditsPerCourse !== 'number' ||
    !Array.isArray(d.retakes) ||
    !Array.isArray(d.semesters) ||
    !Array.isArray(d.components)
  ) {
    return {
      ok: false,
      error: 'File sao lưu bị thiếu trường dữ liệu hoặc đã bị hỏng.',
    };
  }

  return {
    ok: true,
    data: {
      currentGpaStr: d.currentGpaStr,
      earnedCreditsStr: d.earnedCreditsStr,
      totalCreditsStr: d.totalCreditsStr,
      targetGpaStr: d.targetGpaStr,
      creditsPerCourse: Math.max(1, Math.min(6, Math.round(d.creditsPerCourse))),
      retakes: d.retakes,
      semesters: d.semesters,
      components: d.components,
      timetable: Array.isArray(d.timetable) ? d.timetable : [],
      semesterStartDate:
        typeof d.semesterStartDate === 'string' ? d.semesterStartDate : '',
      exams: Array.isArray(d.exams) ? d.exams : [],
      studyPlan: Array.isArray(d.studyPlan) ? d.studyPlan : [],
      selfStudy: Array.isArray(d.selfStudy) ? d.selfStudy : undefined,
    },
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : '',
  };
}

/**
 * Xuất file sao lưu .json:
 * - Trên Android APK: lưu file tạm vào Cache rồi mở bảng Chia sẻ của Android
 *   (để lưu thẳng lên Google Drive, Zalo Cloud của tôi, hoặc Tệp).
 * - Trên trình duyệt Web: tải trực tiếp file .json về máy.
 */
export async function exportBackupFile(data: AppBackupData): Promise<string> {
  const payload = buildBackupPayload(data);
  const json = JSON.stringify(payload, null, 2);
  const filename = formatBackupFilename();

  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: json,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });

    await Share.share({
      title: 'Sao lưu dữ liệu GPA CTU',
      text: `Bản sao lưu GPA Mục Tiêu CTU (${filename})`,
      url: written.uri,
      dialogTitle: 'Lưu bản sao lưu (.json)',
    });

    return filename;
  }

  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return filename;
}
