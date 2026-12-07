import { useState, useEffect } from 'react';
import { HelpCircle } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useLocalStorage } from './hooks/useLocalStorage';
import { GpaPlanTab } from './components/GpaPlanTab';
import { ComponentGradeTab } from './components/ComponentGradeTab';
import { HelpSheet } from './components/HelpSheet';
import type { GradeComponentItem, RetakeCourse } from './lib/ctuGpa';

type ActiveTab = 'plan' | 'component';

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
    '105'
  );
  const [totalCreditsStr, setTotalCreditsStr] = useLocalStorage('ctu_gpa_total', '130');
  const [targetGpaStr, setTargetGpaStr] = useLocalStorage('ctu_gpa_target', '3.6');
  const [creditsPerCourse, setCreditsPerCourse] = useLocalStorage(
    'ctu_gpa_credits_per_course',
    3
  );
  const [retakes, setRetakes] = useLocalStorage<RetakeCourse[]>('ctu_gpa_retakes', []);
  const [components, setComponents] = useLocalStorage<GradeComponentItem[]>(
    'ctu_gpa_components',
    DEFAULT_COMPONENTS
  );

  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      StatusBar.setStyle({ style: Style.Light }).catch(() => {});
      StatusBar.setBackgroundColor({ color: '#FFFFFF' }).catch(() => {});
    }
  }, []);

  return (
    <div className="min-h-dvh bg-[#F2F3F5] flex justify-center">
      <div className="safe-top safe-bottom w-full max-w-[440px] min-h-dvh bg-white flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-white">
          <div className="flex h-13 items-center justify-between px-4">
            <div className="w-9 flex items-center">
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
              className="flex h-9 w-9 items-center justify-end text-[#111315] active:opacity-60 transition-opacity"
            >
              <HelpCircle className="h-[21px] w-[21px] stroke-[1.75]" />
            </button>
          </div>

          {/* 2-Tab Bar (Everytime style) */}
          <nav className="grid grid-cols-2 border-b border-[#ECEEF2]" aria-label="Chế độ tính">
            <button
              type="button"
              onClick={() => setActiveTab('plan')}
              className={`relative py-3 text-[14px] transition-colors ${
                activeTab === 'plan'
                  ? 'font-bold text-[#111315]'
                  : 'font-medium text-[#9CA3AF]'
              }`}
            >
              Kế hoạch GPA
              {activeTab === 'plan' && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#111315]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('component')}
              className={`relative py-3 text-[14px] transition-colors ${
                activeTab === 'component'
                  ? 'font-bold text-[#111315]'
                  : 'font-medium text-[#9CA3AF]'
              }`}
            >
              Điểm thành phần môn
              {activeTab === 'component' && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#111315]" />
              )}
            </button>
          </nav>
        </header>

        {/* Tab Content */}
        <main className="flex-1">
          {activeTab === 'plan' ? (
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
            />
          ) : (
            <ComponentGradeTab items={components} setItems={setComponents} />
          )}
        </main>

        {/* Help & CTU Scale Sheet */}
        <HelpSheet
          open={helpOpen}
          onClose={() => setHelpOpen(false)}
          creditsPerCourse={creditsPerCourse}
          onChangeCreditsPerCourse={setCreditsPerCourse}
        />
      </div>
    </div>
  );
}
