'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchDailyBrief } from './dailyBrief';
import { formatTimestamp } from './api';
import { profileText, useProfileData } from './profileStore';


// Scheduled refresh windows (Jakarta): 00.00, 09.00, 15.00, 19.00.
// The brief only auto-refreshes when the window flips while the page is
// open; there is no per-minute polling. The button is the manual override.
const WINDOW_STARTS = [0, 9, 15, 19];

function currentWindow(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false,
  }).formatToParts(now);
  const get = (type: string) => parts.find(part => part.type === type)?.value ?? '';
  const day = `${get('year')}-${get('month')}-${get('day')}`;
  const hour = Number(get('hour')) % 24;
  let slot = 0;
  for (let index = 0; index < WINDOW_STARTS.length; index++) {
    if (hour >= WINDOW_STARTS[index]) slot = index;
  }
  return `${day}#${slot}`;
}

export function useAiSummary() {
  const profile = useProfileData();
  const wearerName = profileText(profile.data, 'wearer_name') || null;
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof fetchDailyBrief>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<string>();
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 75000);
    setLoading(true);
    try {
      const next = await fetchDailyBrief(controller.signal, wearerName);
      if (request.current === controller) {
        setSummary(next);
        setUpdatedAt(new Date().toISOString());
        setFailed(false);
      }
    } catch {
      if (request.current === controller) {
        setFailed(true);
      }
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }, [wearerName]);

  useEffect(() => {
    // Wait for the profile so the first brief already uses the wearer's name.
    if (!profile.ready) return;
    void refresh();
    // No polling: the page re-reads the brief only when the Jakarta window
    // flips (00.00/09.00/15.00/19.00) while open. Manual refresh stays on
    // the "Perbarui ringkasan" button.
    let windowId = currentWindow();
    const timer = setInterval(() => {
      const next = currentWindow();
      if (next !== windowId) {
        windowId = next;
        void refresh();
      }
    }, 30000);
    return () => {
      clearInterval(timer);
      request.current?.abort();
      request.current = null;
    };
  }, [refresh, profile.ready]);

  return {
    text: summary?.text ?? (failed ? 'Ringkasan harian belum tersedia.' : 'Memuat pembacaan…'),
    badge: summary ? (summary.source === 'rules' ? 'Ringkasan otomatis' : summary.model) : 'Status pembacaan',
    updatedAt: updatedAt ? '· ' + formatTimestamp(updatedAt) : '',
    updateKey: updatedAt,
    failed,
    simulated: false,
    loading,
    refresh,
  };
}
