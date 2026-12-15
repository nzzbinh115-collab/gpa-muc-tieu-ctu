import { useState, useMemo, useEffect, useCallback } from 'react';
import { BookOpen, HelpCircle, Moon, Sun } from 'lucide-react';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useTheme } from './hooks/useTheme';
import { GpaPlanTab } from './components/GpaPlanTab';
import { StudyPlanView } from './components/StudyPlanView';
import { TranscriptTab } from './components/TranscriptTab';
import { TimetableTab } from './components/TimetableTab';
import { ComponentGradeTab } from './components/ComponentGradeTab';
import { HelpSheet } from './components/HelpSheet';
import { UpdateModal } from './components/UpdateModal';
import { SelfStudyModal } from './components/SelfStudyModal';
import {
  calculateTranscriptSummary,
  type GradeComponentItem,
  type RetakeCourse,
  type SemesterRecord,
} from './lib/ctuGpa';
import type { ExamRecord, TimetableSession } from './lib/timetable';
import type { PlannedSemester } from './lib/studyPlan';
import {
  DEFAULT_SELF_STUDY_TOPICS,
  type SelfStudyTopic,
} from './lib/selfStudy';
import type { AppBackupData } from './lib/backup';
import {
  APP_VERSION,
  checkForAppUpdate,
  compareVersions,
  getLocalDateKey,
  shouldAutoCheckToday,
  shouldShowUpdateModalToday,
  type ReleaseInfo,
} from './lib/updater';
import { cleanupCachedUpdateApks } from './lib/nativeUpdater';
import {
  consumePendingWidgetTab,
  syncTimetableToWidget,
} from './lib/nativeTimetableWidget';
import { VLKT_PROGRAM_GPA_CREDITS } from './data/vlktCurriculum';

type ActiveTab = 'plan' | 'transcript' | 'timetable' | 'component';
type PlanSubTab = 'gpa' | 'roadmap';

const DEFAULT_COMPONENTS: GradeComponentItem[] = [
  { id: 'c1', name: 'Chuyên cần', weight: 10, score: '9' },
  { id: 'c2', name: 'Giữa kỳ', weight: 30, score: '8' },
  { id: 'c3', name: 'Cuối kỳ', weight: 60, score: '' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('plan');
  const [planSubTab, setPlanSubTab] = useState<PlanSubTab>('gpa');
  const [helpOpen, setHelpOpen] = useState(false);
  const [selfStudyOpen, setSelfStudyOpen] = useState(false);

  const { themeMode, setThemeMode, isDark, toggleLightDark } = useTheme();

  const [currentGpaStr, setCurrentGpaStr] = useLocalStorage('ctu_gpa_current', '3.30');
  const [earnedCreditsStr, setEarnedCreditsStr] = useLocalStorage(
    'ctu_gpa_earned',
    '90'
  );
  const [totalCreditsStr, setTotalCreditsStr] = useLocalStorage(
    'ctu_gpa_total',
    String(VLKT_PROGRAM_GPA_CREDITS)
  );
  const [targetGpaStr, setTargetGpaStr] = useLocalStorage('ctu_gpa_target', '3.6');
  const [creditsPerCourse, setCreditsPerCourse] = useLocalStorage(
    'ctu_gpa_credits_per_course',
    3
  );
  const [retakes, setRetakes] = useLocalStorage<RetakeCourse[]>('ctu_gpa_retakes', []);
  const [semesters, setSemesters] = useLocalStorage<SemesterRecord[]>(
    'ctu_gpa_semesters',
    []
  );
  const [timetable, setTimetable] = useLocalStorage<TimetableSession[]>(
    'ctu_gpa_timetable',
    []
  );
  const [exams, setExams] = useLocalStorage<ExamRecord[]>('ctu_gpa_exams', []);
  const [semesterStartDate, setSemesterStartDate] = useLocalStorage<string>(
    'ctu_gpa_semester_start',
    ''
  );
  const [studyPlan, setStudyPlan] = useLocalStorage<PlannedSemester[]>(
    'ctu_gpa_study_plan',
    []
  );
  const [selfStudy, setSelfStudy] = useLocalStorage<SelfStudyTopic[]>(
    'ctu_gpa_self_study',
    DEFAULT_SELF_STUDY_TOPICS
  );
  const [components, setComponents] = useLocalStorage<GradeComponentItem[]>(
    'ctu_gpa_components',
    DEFAULT_COMPONENTS
  );
  const [lastCheckDate, setLastCheckDate] = useLocalStorage<string>(
    'ctu_gpa_last_update_check_date',
    ''
  );
  const [snoozedDate, setSnoozedDate] = useLocalStorage<string>(
    'ctu_gpa_update_snoozed_date',
    ''
  );
  const [cachedRelease, setCachedRelease] = useLocalStorage<ReleaseInfo | null>(
    'ctu_gpa_cached_release',
    null
  );

  // Chỉ giữ thông báo cập nhật nếu bản lưu đệm thực sự mới hơn APP_VERSION hiện tại
  const validCachedUpdate = useMemo(() => {
    if (!cachedRelease) return null;
    return compareVersions(cachedRelease.version, APP_VERSION) > 0
      ? cachedRelease
      : null;
  }, [cachedRelease]);

  const [availableUpdate, setAvailableUpdate] = useState<ReleaseInfo | null>(
    () => validCachedUpdate
  );
  const [updateModalOpen, setUpdateModalOpen] = useState(false);

  const runUpdateCheck = useCallback(
    async (manual: boolean) => {
      const todayKey = getLocalDateKey();
      const res = await checkForAppUpdate(APP_VERSION);
      if (res.status !== 'error') {
        setLastCheckDate(todayKey);
      }

      if (res.status === 'update_available' && res.release) {
        setCachedRelease(res.release);
        setAvailableUpdate(res.release);
        if (manual || shouldShowUpdateModalToday(snoozedDate, todayKey)) {
          setUpdateModalOpen(true);
        }
      } else if (res.status === 'up_to_date') {
        setCachedRelease(null);
        setAvailableUpdate(null);
      }
      return res.status;
    },
    [setCachedRelease, setLastCheckDate, snoozedDate]
  );

  // Sync timetable to Android Home Screen Widgets whenever timetable changes
  useEffect(() => {
    void syncTimetableToWidget(timetable);
  }, [timetable]);

  // Check pending tab when opened from Android Widget
  useEffect(() => {
    const checkPendingTab = async () => {
      const pending = await consumePendingWidgetTab();
      if (pending === 'timetable') {
        setActiveTab('timetable');
      }
    };
    void checkPendingTab();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkPendingTab();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    // Dọn sạch file .apk tạm còn sót lại trong cache sau lần cập nhật trước
    void cleanupCachedUpdateApks();

    const todayKey = getLocalDateKey();
    if (shouldAutoCheckToday(lastCheckDate, todayKey)) {
      // Tự kiểm tra tối đa 1 lần / ngày khi mở app
      void runUpdateCheck(false);
    } else if (validCachedUpdate) {
      // Đã kiểm tra hôm nay và có bản mới -> giữ chấm báo trên (?) và hiện modal nếu chưa bấm "Để sau" hôm nay
      setAvailableUpdate(validCachedUpdate);
      if (shouldShowUpdateModalToday(snoozedDate, todayKey)) {
        setUpdateModalOpen(true);
      }
    } else if (cachedRelease) {
      // Đã cài bản mới -> xóa cache cũ để tắt chấm báo
      setCachedRelease(null);
      setAvailableUpdate(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const transcriptSummary = useMemo(
    () => calculateTranscriptSummary(semesters),
    [semesters]
  );

  const handleSyncTranscriptToPlan = (gpa: number, gpaCredits: number) => {
    setCurrentGpaStr(gpa.toFixed(2));
    setEarnedCreditsStr(String(gpaCredits));
    setActiveTab('plan');
  };

  const handleRestoreBackup = (data: AppBackupData) => {
    setCurrentGpaStr(data.currentGpaStr);
    setEarnedCreditsStr(data.earnedCreditsStr);
    setTotalCreditsStr(data.totalCreditsStr);
    setTargetGpaStr(data.targetGpaStr);
    setCreditsPerCourse(data.creditsPerCourse);
    setRetakes(data.retakes);
    setSemesters(data.semesters);
    setComponents(data.components);
    if (Array.isArray(data.timetable)) {
      setTimetable(data.timetable);
    }
    if (typeof data.semesterStartDate === 'string') {
      setSemesterStartDate(data.semesterStartDate);
    }
    if (Array.isArray(data.exams)) {
      setExams(data.exams);
    }
    if (Array.isArray(data.studyPlan)) {
      setStudyPlan(data.studyPlan);
    }
    if (Array.isArray(data.selfStudy)) {
      setSelfStudy(data.selfStudy);
    }
  };

  const backupData: AppBackupData = {
    currentGpaStr,
    earnedCreditsStr,
    totalCreditsStr,
    targetGpaStr,
    creditsPerCourse,
    retakes,
    semesters,
    components,
    timetable,
    semesterStartDate,
    exams,
    studyPlan,
    selfStudy,
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-backdrop)] flex justify-center transition-colors duration-200">
      <div className="safe-top safe-bottom w-full max-w-[440px] min-h-dvh bg-[var(--surface)] flex flex-col transition-colors duration-200">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-[var(--surface)] transition-colors duration-200">
          <div className="flex h-13 items-center justify-between px-4">
            <div className="w-24 flex items-center">
              <span className="rounded-md bg-[var(--surface-pill)] px-1.5 py-0.5 text-[11px] font-bold tracking-[0.02em] text-[var(--ink-strong)]">
                CTU
              </span>
            </div>

            <h1 className="text-[16.5px] font-bold tracking-[-0.02em] text-[var(--ink)]">
              GPA mục tiêu
            </h1>

            <div className="w-24 flex items-center justify-end gap-0.5">
              <button
                type="button"
                onClick={() => setSelfStudyOpen(true)}
                aria-label="Mở Góc tự học"
                title="Góc tự học"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink)] hover:bg-[var(--surface-pill)] active:scale-95 transition-all"
              >
                <BookOpen className="h-[18.5px] w-[18.5px] stroke-[1.8]" />
              </button>

              {/* Icon reflects CURRENT active theme: Sun in Light mode, Moon in Dark mode */}
              <button
                type="button"
                onClick={toggleLightDark}
                aria-label={
                  isDark
                    ? 'Đang ở chế độ tối, bấm để chuyển sang sáng'
                    : 'Đang ở chế độ sáng, bấm để chuyển sang tối'
                }
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink)] hover:bg-[var(--surface-pill)] active:scale-95 transition-all"
              >
                {isDark ? (
                  <Moon className="h-[19px] w-[19px] stroke-[1.8]" />
                ) : (
                  <Sun className="h-[19px] w-[19px] stroke-[1.8]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                aria-label={
                  availableUpdate
                    ? `Có bản cập nhật mới v${availableUpdate.version}`
                    : 'Cài đặt, sao lưu và thang điểm CTU'
                }
                className="relative flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink)] hover:bg-[var(--surface-pill)] active:scale-95 transition-all"
              >
                <HelpCircle className="h-[20px] w-[20px] stroke-[1.75]" />
                {availableUpdate && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[var(--green-ink)] ring-2 ring-[var(--surface)]"
                  />
                )}
              </button>
            </div>
          </div>

          {/* 4-Tab Bar */}
          <nav
            className="grid grid-cols-4 border-b border-[var(--border-hairline)]"
            aria-label="Chế độ tính"
          >
            {(
              [
                { id: 'plan', label: 'Kế hoạch' },
                { id: 'transcript', label: 'Bảng điểm' },
                { id: 'timetable', label: 'TKB' },
                { id: 'component', label: 'Điểm môn' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-3 text-[13px] whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'font-bold text-[var(--ink)]'
                    : 'font-medium text-[var(--ink-muted)]'
                }`}
              >
                {tab.label}
                {activeTab === tab.id && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[var(--ink)]" />
                )}
              </button>
            ))}
          </nav>
        </header>

        {/* Tab Content */}
        <main className="flex-1">
          {activeTab === 'plan' && (
            <div>
              {/* Sub-tab switcher: Mục tiêu GPA | Lộ trình học */}
              <div className="px-5 pt-4 pb-1">
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--surface-pill)] p-1">
                  <button
                    type="button"
                    onClick={() => setPlanSubTab('gpa')}
                    className={`rounded-lg py-1.5 text-[12.5px] font-semibold transition-all ${
                      planSubTab === 'gpa'
                        ? 'bg-[var(--surface-elevated)] text-[var(--ink)] shadow-xs'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    Mục tiêu GPA
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlanSubTab('roadmap')}
                    className={`rounded-lg py-1.5 text-[12.5px] font-semibold transition-all ${
                      planSubTab === 'roadmap'
                        ? 'bg-[var(--surface-elevated)] text-[var(--ink)] shadow-xs'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    Lộ trình học
                  </button>
                </div>
              </div>

              {planSubTab === 'gpa' ? (
                <GpaPlanTab
                  currentGpaStr={currentGpaStr}
                  setCurrentGpaStr={setCurrentGpaStr}
                  earnedCreditsStr={earnedCreditsStr}
                  setEarnedCreditsStr={setEarnedCreditsStr}
                  totalCreditsStr={totalCreditsStr}
                  setTotalCreditsStr={setTotalCreditsStr}
                  targetGpaStr={targetGpaStr}
                  setTargetGpaStr={setTargetGpaStr}
                  creditsPerCourse={creditsPerCourse}
                  retakes={retakes}
                  setRetakes={setRetakes}
                  transcriptGpa={transcriptSummary.overallGpa}
                  transcriptGpaCredits={transcriptSummary.overallGpaCredits}
                />
              ) : (
                <StudyPlanView
                  plan={studyPlan}
                  setPlan={setStudyPlan}
                  transcriptSemesters={semesters}
                  isDark={isDark}
                />
              )}
            </div>
          )}
          {activeTab === 'transcript' && (
            <TranscriptTab
              semesters={semesters}
              setSemesters={setSemesters}
              onSyncToPlan={handleSyncTranscriptToPlan}
            />
          )}
          {activeTab === 'timetable' && (
            <TimetableTab
              sessions={timetable}
              setSessions={setTimetable}
              exams={exams}
              setExams={setExams}
              semesterStartDate={semesterStartDate}
              onOpenSettings={() => setHelpOpen(true)}
              isDark={isDark}
            />
          )}
          {activeTab === 'component' && (
            <ComponentGradeTab items={components} setItems={setComponents} />
          )}
        </main>

        {/* Settings, Backup & CTU Scale Sheet */}
        <HelpSheet
          open={helpOpen}
          onClose={() => setHelpOpen(false)}
          creditsPerCourse={creditsPerCourse}
          onChangeCreditsPerCourse={setCreditsPerCourse}
          semesterStartDate={semesterStartDate}
          onChangeSemesterStartDate={setSemesterStartDate}
          themeMode={themeMode}
          onChangeThemeMode={setThemeMode}
          backupData={backupData}
          onRestoreBackup={handleRestoreBackup}
          onCheckUpdate={() => runUpdateCheck(true)}
          availableUpdate={availableUpdate}
          onOpenUpdateModal={() => setUpdateModalOpen(true)}
        />

        {/* Standalone Self-Study Corner */}
        <SelfStudyModal
          open={selfStudyOpen}
          onClose={() => setSelfStudyOpen(false)}
          topics={selfStudy}
          setTopics={setSelfStudy}
        />

        {/* Auto Update & Changelog Dialog */}
        <UpdateModal
          release={updateModalOpen ? availableUpdate : null}
          currentVersion={APP_VERSION}
          onDismiss={() => {
            // Nút "Để sau" hoãn hộp thoại tới ngày hôm sau, vẫn giữ chấm báo trên (?)
            setSnoozedDate(getLocalDateKey());
            setUpdateModalOpen(false);
          }}
        />
      </div>
    </div>
  );
}
