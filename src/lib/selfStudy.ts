import { Capacitor, registerPlugin } from '@capacitor/core';

export type StudyItemStatus = 'todo' | 'doing' | 'done';
export type StudyProvider = 'mit' | 'cambridge' | 'other';

export interface SelfStudyItem {
  id: string;
  title: string;
  problemUrl?: string | null;
  solutionUrl?: string | null;
  /** File PDF chọn từ điện thoại (lưu trong filesDir/study_pdfs/) */
  localFileName?: string | null;
  status: StudyItemStatus;
  note: string;
}

export interface SelfStudySource {
  id: string;
  provider: StudyProvider;
  role: 'core' | 'deep' | 'reference';
  courseCode: string; // vd: "MIT 8.04", "Part IB QM", "Sách / Ghi chú"
  courseTitle: string;
  courseUrl?: string | null;
  hasSolutions: boolean;
  matchNote?: string;
  items: SelfStudyItem[];
}

export interface SelfStudyTopic {
  id: string;
  name: string;
  recommendedSource?: StudyProvider;
  sources: SelfStudySource[];
}

export const PROVIDER_META: Record<
  StudyProvider,
  { label: string; badge: string; shortLabel: string }
> = {
  mit: {
    label: 'MIT OCW',
    shortLabel: 'MIT',
    badge: 'Rèn tay · đa số có đáp án',
  },
  cambridge: {
    label: 'Cambridge DAMTP',
    shortLabel: 'Cambridge',
    badge: 'Đào sâu · khớp sách Tong',
  },
  other: {
    label: 'Tài liệu riêng',
    shortLabel: 'Khác',
    badge: 'PDF cục bộ / Giáo trình',
  },
};

export const STATUS_META: Record<
  StudyItemStatus,
  { label: string; next: StudyItemStatus }
> = {
  todo: { label: 'Chưa làm', next: 'doing' },
  doing: { label: 'Đang làm', next: 'done' },
  done: { label: 'Xong', next: 'todo' },
};

export function cycleStudyStatus(status: StudyItemStatus): StudyItemStatus {
  return STATUS_META[status].next;
}

export function getDocCacheKey(
  itemId: string,
  kind: 'problem' | 'solution'
): string {
  const safe = `${itemId}-${kind}`.replace(/[^a-zA-Z0-9._-]/g, '_');
  return safe.length > 92 ? `${safe.slice(0, 92)}.pdf` : `${safe}.pdf`;
}

export function getSourceProgress(source: SelfStudySource): {
  done: number;
  doing: number;
  total: number;
} {
  let done = 0;
  let doing = 0;
  for (const item of source.items) {
    if (item.status === 'done') done++;
    else if (item.status === 'doing') doing++;
  }
  return { done, doing, total: source.items.length };
}

export function getTopicProgress(topic: SelfStudyTopic): {
  done: number;
  doing: number;
  total: number;
} {
  let done = 0;
  let doing = 0;
  let total = 0;
  for (const src of topic.sources) {
    const p = getSourceProgress(src);
    done += p.done;
    doing += p.doing;
    total += p.total;
  }
  return { done, doing, total };
}

interface StudyDocPluginInterface {
  openDocument(options: {
    url?: string;
    localFileName?: string;
    cacheKey: string;
  }): Promise<{ mode: string; fileName?: string; cached: boolean }>;
  pickLocalPdf(): Promise<{ fileName: string; displayName: string }>;
  listCachedDocs(): Promise<{ files: string[] }>;
  deleteCachedDoc(options: { fileName: string }): Promise<void>;
}

const StudyDoc = registerPlugin<StudyDocPluginInterface>('StudyDoc');

export async function openStudyDocument(options: {
  url?: string | null;
  localFileName?: string | null;
  cacheKey: string;
}): Promise<{ mode: string; fileName?: string; cached: boolean }> {
  if (Capacitor.isNativePlatform()) {
    return StudyDoc.openDocument({
      url: options.url ?? '',
      localFileName: options.localFileName ?? '',
      cacheKey: options.cacheKey,
    });
  }
  if (options.url) {
    window.open(options.url, '_blank', 'noopener,noreferrer');
    return { mode: 'web', cached: false };
  }
  throw new Error('Không có đường dẫn tài liệu để mở trên trình duyệt.');
}

export async function pickLocalPdfDocument(): Promise<{
  fileName: string;
  displayName: string;
}> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Tính năng chọn file PDF cục bộ hoạt động trên ứng dụng Android.');
  }
  return StudyDoc.pickLocalPdf();
}

export async function listCachedStudyDocs(): Promise<Set<string>> {
  if (!Capacitor.isNativePlatform()) return new Set();
  try {
    const res = await StudyDoc.listCachedDocs();
    return new Set(Array.isArray(res.files) ? res.files : []);
  } catch {
    return new Set();
  }
}

export async function deleteCachedStudyDoc(fileName: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StudyDoc.deleteCachedDoc({ fileName });
  } catch {
    // ignore
  }
}

export const DEFAULT_SELF_STUDY_TOPICS: SelfStudyTopic[] = [
  {
    id: 'topic-qm',
    name: 'Cơ học lượng tử',
    recommendedSource: 'mit',
    sources: [
      {
        id: 'qm-mit-804',
        provider: 'mit',
        role: 'core',
        courseCode: 'MIT 8.04',
        courseTitle: 'Quantum Physics I (Spring 2013)',
        courseUrl:
          'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/pages/assignments/',
        hasSolutions: true,
        matchNote:
          'Bám sát trục Griffiths và nền CHLT cơ bản, có đủ lời giải mẫu 10 tuần.',
        items: [
          {
            id: 'tn088e-mit-ps01',
            title: 'Problem Set 1',
            problemUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps1/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps1_sol/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-mit-ps02',
            title: 'Problem Set 2',
            problemUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps2/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps2_sol/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-mit-ps03',
            title: 'Problem Set 3',
            problemUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps3/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps3_sol/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-mit-ps04',
            title: 'Problem Set 4',
            problemUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps4/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps4_sol/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-mit-ps05',
            title: 'Problem Set 5',
            problemUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps5/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps5_sol/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-mit-ps06',
            title: 'Problem Set 6',
            problemUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps6/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps6_sol/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-mit-ps07',
            title: 'Problem Set 7',
            problemUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps7/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps7_sol/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-mit-ps08',
            title: 'Problem Set 8',
            problemUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps8/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps8_sol/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-mit-ps09',
            title: 'Problem Set 9',
            problemUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps9/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps9_sol/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-mit-ps10',
            title: 'Problem Set 10',
            problemUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps10/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-04-quantum-physics-i-spring-2013/resources/mit8_04s13_ps10_sol/',
            status: 'todo',
            note: '',
          },
        ],
      },
      {
        id: 'qm-cam-ib',
        provider: 'cambridge',
        role: 'deep',
        courseCode: 'Part IB QM',
        courseTitle: 'Quantum Mechanics (Part IB)',
        courseUrl: 'https://www.damtp.cam.ac.uk/user/examples/',
        hasSolutions: false,
        matchNote: 'Cơ học sóng 1D, toán tử và nguyên tử Hydro gọn, chặt.',
        items: [
          {
            id: 'tn088e-cam-b9a',
            title: 'Example Sheet 1 (B9a)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/B9a.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-cam-b9b',
            title: 'Example Sheet 2 (B9b)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/B9b.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-cam-b9c',
            title: 'Example Sheet 3 (B9c)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/B9c.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
        ],
      },
      {
        id: 'qm-cam-ii',
        provider: 'cambridge',
        role: 'deep',
        courseCode: 'Part II PQM',
        courseTitle: 'Principles of Quantum Mechanics (Part II)',
        courseUrl: 'https://www.damtp.cam.ac.uk/user/examples/',
        hasSolutions: false,
        matchNote:
          'Mở rộng sâu: Dirac Bra-Ket, cộng moment, spin, nhiễu loạn, bất đẳng thức Bell.',
        items: [
          {
            id: 'tn088e-cam-d18a',
            title: 'Example Sheet 1 (D18a)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/D18a.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-cam-d18b',
            title: 'Example Sheet 2 (D18b)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/D18b.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-cam-d18c',
            title: 'Example Sheet 3 (D18c)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/D18c.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'tn088e-cam-d18d',
            title: 'Example Sheet 4 (D18d)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/D18d.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
        ],
      },
    ],
  },
  {
    id: 'topic-math-methods',
    name: 'Toán cho vật lý',
    recommendedSource: 'cambridge',
    sources: [
      {
        id: 'math-mit-1804',
        provider: 'mit',
        role: 'core',
        courseCode: 'MIT 18.04',
        courseTitle: 'Complex Variables with Applications (Spring 2018)',
        courseUrl:
          'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/pages/problem-sets-and-solutions/',
        hasSolutions: true,
        matchNote:
          'Phủ phần Hàm biến phức, Cauchy, Laurent, thặng dư, ánh xạ bảo giác kèm lời giải đầy đủ.',
        items: [
          {
            id: 'tn267-mit-ps01',
            title: 'Problem Set 1',
            problemUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset01_pdf/',
            solutionUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset01_sol_pdf/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn267-mit-ps02',
            title: 'Problem Set 2',
            problemUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset02_pdf/',
            solutionUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset02_sol_pdf/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn267-mit-ps03',
            title: 'Problem Set 3',
            problemUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset03_pdf/',
            solutionUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset03_sol_pdf/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn267-mit-ps04',
            title: 'Problem Set 4',
            problemUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset04_pdf/',
            solutionUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset04_sol_pdf/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn267-mit-ps05',
            title: 'Problem Set 5',
            problemUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset05_pdf/',
            solutionUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset05_sol_pdf/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn267-mit-ps06',
            title: 'Problem Set 6',
            problemUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset06_pdf/',
            solutionUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset06_sol_pdf/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn267-mit-ps07',
            title: 'Problem Set 7',
            problemUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset07_pdf/',
            solutionUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset07_sol_pdf/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn267-mit-ps08',
            title: 'Problem Set 8',
            problemUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset08_pdf/',
            solutionUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset08_sol_pdf/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn267-mit-ps09',
            title: 'Problem Set 9',
            problemUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset09_pdf/',
            solutionUrl:
              'https://ocw.mit.edu/courses/18-04-complex-variables-with-applications-spring-2018/resources/mit18_04_s18_pset09_sol_pdf/',
            status: 'todo',
            note: '',
          },
        ],
      },
      {
        id: 'math-cam-methods',
        provider: 'cambridge',
        role: 'deep',
        courseCode: 'Part IB Methods',
        courseTitle: 'Methods (Part IB)',
        courseUrl: 'https://www.damtp.cam.ac.uk/user/examples/',
        hasSolutions: false,
        matchNote:
          'Phủ phần PDE, tách biến, Sturm-Liouville, Legendre/Bessel, hàm Delta, hàm Green và biến đổi Fourier.',
        items: [
          {
            id: 'tn267-cam-b8a',
            title: 'Example Sheet 1 (B8a)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/B8a.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'tn267-cam-b8b',
            title: 'Example Sheet 2 (B8b)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/B8b.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'tn267-cam-b8c',
            title: 'Example Sheet 3 (B8c)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/B8c.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'tn267-cam-b8d',
            title: 'Example Sheet 4 (B8d)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/B8d.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
        ],
      },
    ],
  },
  {
    id: 'topic-classical-dynamics',
    name: 'Classical Dynamics (David Tong)',
    recommendedSource: 'cambridge',
    sources: [
      {
        id: 'cd-cam-ii',
        provider: 'cambridge',
        role: 'deep',
        courseCode: 'Part II CD',
        courseTitle: 'Classical Dynamics (Part II)',
        courseUrl: 'https://www.damtp.cam.ac.uk/user/examples/',
        hasSolutions: false,
        matchNote:
          'Khớp 1-1 với tập bài giảng Classical Dynamics của David Tong (Lagrangian, Noether, vật rắn, Hamilton, biến đổi chính tắc).',
        items: [
          {
            id: 'self-cd-cam-c9a',
            title: 'Example Sheet 1 (C9a)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/C9a.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'self-cd-cam-c9b',
            title: 'Example Sheet 2 (C9b)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/C9b.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'self-cd-cam-c9c',
            title: 'Example Sheet 3 (C9c)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/C9c.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'self-cd-cam-c9d',
            title: 'Example Sheet 4 (C9d)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/C9d.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
        ],
      },
    ],
  },
  {
    id: 'topic-em',
    name: 'Điện động lực học',
    recommendedSource: 'mit',
    sources: [
      {
        id: 'em-mit-807',
        provider: 'mit',
        role: 'core',
        courseCode: 'MIT 8.07',
        courseTitle: 'Electromagnetism II (Fall 2012)',
        courseUrl:
          'https://ocw.mit.edu/courses/8-07-electromagnetism-ii-fall-2012/pages/assignments/',
        hasSolutions: false,
        matchNote:
          'Bám sách Griffiths (Introduction to Electrodynamics), 10 bộ bài tập tuần.',
        items: [
          {
            id: 'em-mit-ps01',
            title: 'Problem Set 1',
            problemUrl:
              'https://ocw.mit.edu/courses/8-07-electromagnetism-ii-fall-2012/resources/mit8_07f12_pset01/',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'em-mit-ps02',
            title: 'Problem Set 2',
            problemUrl:
              'https://ocw.mit.edu/courses/8-07-electromagnetism-ii-fall-2012/resources/mit8_07f12_pset02/',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'em-mit-ps03',
            title: 'Problem Set 3',
            problemUrl:
              'https://ocw.mit.edu/courses/8-07-electromagnetism-ii-fall-2012/resources/mit8_07f12_pset03/',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'em-mit-ps04',
            title: 'Problem Set 4',
            problemUrl:
              'https://ocw.mit.edu/courses/8-07-electromagnetism-ii-fall-2012/resources/mit8_07f12_pset04/',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'em-mit-ps05',
            title: 'Problem Set 5',
            problemUrl:
              'https://ocw.mit.edu/courses/8-07-electromagnetism-ii-fall-2012/resources/mit8_07f12_pset05/',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'em-mit-ps06',
            title: 'Problem Set 6',
            problemUrl:
              'https://ocw.mit.edu/courses/8-07-electromagnetism-ii-fall-2012/resources/mit8_07f12_pset06/',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'em-mit-ps07',
            title: 'Problem Set 7',
            problemUrl:
              'https://ocw.mit.edu/courses/8-07-electromagnetism-ii-fall-2012/resources/mit8_07f12_pset07/',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'em-mit-ps08',
            title: 'Problem Set 8',
            problemUrl:
              'https://ocw.mit.edu/courses/8-07-electromagnetism-ii-fall-2012/resources/mit8_07f12_pset08/',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'em-mit-ps09',
            title: 'Problem Set 9',
            problemUrl:
              'https://ocw.mit.edu/courses/8-07-electromagnetism-ii-fall-2012/resources/mit8_07f12_pset09/',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'em-mit-ps10',
            title: 'Problem Set 10',
            problemUrl:
              'https://ocw.mit.edu/courses/8-07-electromagnetism-ii-fall-2012/resources/mit8_07f12_pset10/',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
        ],
      },
      {
        id: 'em-cam-ib',
        provider: 'cambridge',
        role: 'deep',
        courseCode: 'Part IB EM',
        courseTitle: 'Electromagnetism (Part IB)',
        courseUrl: 'https://www.damtp.cam.ac.uk/user/examples/',
        hasSolutions: false,
        matchNote:
          'Khớp tập Electromagnetism của David Tong (Maxwell, thế vector, bức xạ, tương đối tính).',
        items: [
          {
            id: 'em-cam-b10a',
            title: 'Example Sheet 1 (B10a)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/B10a.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'em-cam-b10b',
            title: 'Example Sheet 2 (B10b)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/B10b.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'em-cam-b10c',
            title: 'Example Sheet 3 (B10c)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/B10c.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
        ],
      },
    ],
  },
  {
    id: 'topic-statphys',
    name: 'Vật lý thống kê',
    recommendedSource: 'mit',
    sources: [
      {
        id: 'stat-mit-8044',
        provider: 'mit',
        role: 'core',
        courseCode: 'MIT 8.044',
        courseTitle: 'Statistical Physics I (Spring 2013)',
        courseUrl:
          'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/pages/assignments/',
        hasSolutions: true,
        matchNote: 'Đủ 11 bộ Problem Sets kèm lời giải mẫu chi tiết.',
        items: [
          {
            id: 'tn273e-mit-ps01',
            title: 'Problem Set 1',
            problemUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_ps1/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_pss1/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-mit-ps02',
            title: 'Problem Set 2',
            problemUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_ps2/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_pss2/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-mit-ps03',
            title: 'Problem Set 3',
            problemUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_ps3/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_pss3/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-mit-ps04',
            title: 'Problem Set 4',
            problemUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_ps4/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_pss4/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-mit-ps05',
            title: 'Problem Set 5',
            problemUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_ps5/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_pss5/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-mit-ps06',
            title: 'Problem Set 6',
            problemUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_ps6/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_pss6/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-mit-ps07',
            title: 'Problem Set 7',
            problemUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_ps7/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_pss7/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-mit-ps08',
            title: 'Problem Set 8',
            problemUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_ps8/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_pss8/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-mit-ps09',
            title: 'Problem Set 9',
            problemUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_ps9/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_pss9/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-mit-ps10',
            title: 'Problem Set 10',
            problemUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_ps10/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_pss10/',
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-mit-ps11',
            title: 'Problem Set 11',
            problemUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_ps11/',
            solutionUrl:
              'https://ocw.mit.edu/courses/8-044-statistical-physics-i-spring-2013/resources/mit8_044s13_pss11/',
            status: 'todo',
            note: '',
          },
        ],
      },
      {
        id: 'stat-cam-ii',
        provider: 'cambridge',
        role: 'deep',
        courseCode: 'Part II StatPhys',
        courseTitle: 'Statistical Physics (Part II)',
        courseUrl: 'https://www.damtp.cam.ac.uk/user/examples/',
        hasSolutions: false,
        matchNote:
          'Khớp tập Statistical Physics của David Tong (tổ hợp chính tắc, khí lượng tử, chuyển pha, Ising).',
        items: [
          {
            id: 'tn273e-cam-d20a',
            title: 'Example Sheet 1 (D20a)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/D20a.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-cam-d20b',
            title: 'Example Sheet 2 (D20b)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/D20b.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-cam-d20c',
            title: 'Example Sheet 3 (D20c)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/D20c.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
          {
            id: 'tn273e-cam-d20d',
            title: 'Example Sheet 4 (D20d)',
            problemUrl: 'https://www.damtp.cam.ac.uk/user/examples/D20d.pdf',
            solutionUrl: null,
            status: 'todo',
            note: '',
          },
        ],
      },
    ],
  },
];
