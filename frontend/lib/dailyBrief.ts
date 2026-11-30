import { API_BASE, DEVICE_ID } from './api';

import { readReviewedMcu } from './reviewedMcu';

export async function fetchDailyBrief(signal: AbortSignal, wearerName?: string | null) {
  // The onboarding preview is single-device and keeps reviewed labs in this tab.
  const report = readReviewedMcu();
  const payload = {
    ...(report ? {
      lab_date: report.lab_date,
      reviewed_rows: report.reviewed_rows.map(({ label, value, unit, flag }) => ({ label, value, unit, flag })),
    } : {}),
    // The brief greets the wearer from the caregiver's profile, not a server default.
    ...(wearerName ? { wearer_name: wearerName } : {}),
  };
  const response = await fetch(API_BASE + '/api/devices/' + encodeURIComponent(DEVICE_ID) + '/daily-brief', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload), signal, cache: 'no-store',
  });
  if (!response.ok) throw new Error('Ringkasan belum tersedia.');
  return await response.json() as { text: string; model: string; source: 'rules' | 'local_llm' };
}
