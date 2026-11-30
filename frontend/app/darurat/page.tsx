import { TopAppBar } from '@/components/TopAppBar';
import { EmergencyCallCard } from '@/components/EmergencyCallCard';
import { AlertSettingsCard } from '@/components/AlertSettingsCard';
import { LiveAlertLog } from '@/components/LiveAlertLog';
import { LiveFallStatus } from '@/components/LiveFallStatus';

export default function DaruratPage() {
  return (
    <>
      <TopAppBar title="Pusat darurat" subtitle="Status SOS dan riwayat kejadian" />

      <div className="ungu-dashboard darurat-layout">
        <div className="ungu-stack">
        <LiveFallStatus emergency />
        <EmergencyCallCard />

        <AlertSettingsCard />
        </div>

        {/* Live from the backend since Week 8 (issue #13); was mock data. */}
        <LiveAlertLog />
      </div>
    </>
  );
}
