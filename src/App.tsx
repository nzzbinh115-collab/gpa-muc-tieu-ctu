import { useState, useEffect, useMemo } from 'react';
import { HelpCircle } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useLocalStorage } from './hooks/useLocalStorage';
import { GpaPlanTab } from './components/GpaPlanTab';
import { TranscriptTab } from './components/TranscriptTab';
import { ComponentGradeTab } from './components/ComponentGradeTab';
import { HelpSheet } from './components/HelpSheet';
import {
  calculateTranscriptSummary,
  type GradeComponentItem,
  type RetakeCourse,
  type SemesterRecord,
} from './lib/ctuGpa';
import type { AppBackupData } from './lib/backup';
import { VLKT_PROGRAM_GPA_CREDITS } from './data/vlktCurriculum';

type ActiveTab = 'plan' | 'transcript' | 'component';

const DEFAULT_COMPONENTS: GradeComponentItem[] = [
  { id: 'c1', name: 'Chuyên cần', weight: 10, score: '9' },
  { id: 'c2', name: 'Giữa kỳ', weight: 30, score: '8' },
  { id: 'c3', name: 'Cuối kỳ', weight: 60, score: '' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('plan');
  const [helpOpen, setHelpOpen] = useState(false);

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
  const [components, setComponents] = useLocalStorage<GradeComponentItem[]>(
    'ctu_gpa_components',
    DEFAULT_COMPONENTS
  );

  const transcriptSummary = useMemo(
    () => calculateTranscriptSummary(semesters),
    [semesters]
  );

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      StatusBar.setStyle({ style: Style.Light }).catch(() => {});
      StatusBar.setBackgroundColor({ color: '#FFFFFF' }).catch(() => {});
    }
  }, []);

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
  };

  return (
    <div className="min-h-dvh bg-[#F2F3F5] flex justify-center">
      <div className="safe-top safe-bottom w-full max-w-[440px] min-h-dvh bg-white flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-white">
          <div className="flex h-13 items-center justify-between px-4">
            <div className="w-11 flex items-center">
              <span className="rounded-md bg-[#F3F4F6] px-1.5 py-0.5 text-[11px] font-bold tracking-[0.02em] text-[#4B5563]">
                CTU
              </span>
            </div>
            <h1 className="text-[16.5px] font-bold tracking-[-0.02em] text-[#111315]">
              GPA mục tiêu
            </h1>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Thang điểm CTU và cài đặt"
              className="flex h-9 w-11 items-center justify-end text-[#111315] active:opacity-60 transition-opacity"
            >
              <HelpCircle className="h-[21px] w-[21px] stroke-[1.75]" />
            </button>
          </div>

          {/* 3-Tab Bar (Everytime style) */}
          <nav
            className="grid grid-cols-3 border-b border-[#ECEEF2]"
            aria-label="Chế độ tính"
          >
            {(
              [
                { id: 'plan', label: 'Kế hoạch GPA' },
                { id: 'transcript', label: 'Bảng điểm' },
                { id: 'component', label: 'Điểm môn' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-3 text-[13.5px] whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'font-bold text-[#111315]'
                    : 'font-medium text-[#9CA3AF]'
                }`}
              >
                {tab.label}
                {activeTab === tab.id && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#111315]" />
                )}
              </button>
            ))}
          </nav>
        </header>

        {/* Tab Content */}
        <main className="flex-1">
          {activeTab === 'plan' && (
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
          )}
          {activeTab === 'transcript' && (
            <TranscriptTab
              semesters={semesters}
              setSemesters={setSemesters}
              onSyncToPlan={handleSyncTranscriptToPlan}
            />
          )}
          {activeTab === 'component' && (
            <ComponentGradeTab items={components} setItems={setComponents} />
          )}
        </main>

        {/* Help & CTU Scale Sheet */}
        <HelpSheet
          open={helpOpen}
          onClose={() => setHelpOpen(false)}
          creditsPerCourse={creditsPerCourse}
          onChangeCreditsPerCourse={setCreditsPerCourse}
          backupData={backupData}
          onRestoreBackup={handleRestoreBackup}
        />
      </div>
    </div>
  );
}
