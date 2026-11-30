'use client';

import { McuResults } from '@/components/McuResults';
import { TopAppBar } from '@/components/TopAppBar';
import { LiveVitals } from '@/components/LiveVitals';
import { AlertSettingsCard } from '@/components/AlertSettingsCard';
import { LiveAiSummary } from '@/components/LiveAiSummary';
import { ChatAssistant } from '@/components/ChatAssistant';
import { elder } from '@/lib/mock-data';
import { useCaregiverProfile } from '@/lib/useCaregiverProfile';

export default function HomePage() {
  const { wearerName } = useCaregiverProfile();
  return (
    <>
      <TopAppBar title="Ringkasan hari ini" subtitle={wearerName ?? elder.name} wide />

      <div className="ungu-dashboard desktop-overview motion-panel">
        <div className="overview-main">
          <div className="min-w-0"><LiveVitals /></div>
          <McuResults />
        </div>
        <aside className="ungu-stack overview-aside">
          <LiveAiSummary />
          <ChatAssistant />
          <AlertSettingsCard compact />
        </aside>
      </div>
    </>
  );
}

