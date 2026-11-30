'use client';

import { useCallback, useEffect, useState } from 'react';

import { fetchHistory, formatTimestamp, overallTone, type HistoryPoint } from '@/lib/api';
import { elder } from '@/lib/mock-data';
import { useCaregiverProfile } from '@/lib/useCaregiverProfile';
import { useLiveVitals } from '@/lib/useLiveVitals';
import { setWatchLink } from '@/lib/watchLink';

import { useEmergencyAlertContext } from './EmergencyAlertsProvider';
import { Icon } from './Icon';
import { LiveHeartTrace } from './LiveHeartTrace';
import { StatusBanner } from './StatusBanner';
import { VitalCard, type ReadingState } from './VitalCard';
import { WatchOffOverlay } from './WatchOffOverlay';
import { WatchStatus } from './WatchStatus';

const BANNER_TITLE = {
  normal: 'Semua tanda vital normal',
  warning: 'Ada tanda vital yang perlu perhatian',
  critical: 'Tanda vital di luar batas aman',
} as const;

const BANNER_WORD = { normal: 'Normal', warning: 'Perhatian', critical: 'Kritis' } as const;

/** How long the watch must stay quiet before we call it removed. */
const QUIET_MS = 1200;
const DISMISS_KEY = 'jagsi-watch-off-dismissed';

function readDismissed(): string | null {
  try { return sessionStorage.getItem(DISMISS_KEY); } catch { return null; }
}
function writeDismissed(value: string) {
  try { sessionStorage.setItem(DISMISS_KEY, value); } catch { /* storage blocked: the overlay just shows again */ }
}

/**
 * The live half of the dashboard.
 *
 * A reading that stopped arriving is never shown as a number: when the watch
 * goes quiet every vital becomes "–" with "Tertunda", and a full-screen notice
 * says the wearer took the watch off. The navbar logo shows the same link state
 * and plays "JagSi terhubung" when the watch comes back.
 */
export function LiveVitals() {
  const { connection, vitals, usingMockData, lastUpdate } = useLiveVitals(true);
  const { wearerName } = useCaregiverProfile();
  const name = wearerName ?? elder.name;
  const emergencies = useEmergencyAlertContext()?.open.length ?? 0;

  const quiet = connection === 'stale' || connection === 'offline';
  const [watchOff, setWatchOff] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(false);

  // A short stream hiccup is not a removed watch; wait before switching views.
  useEffect(() => {
    if (!quiet) return;
    const timer = setTimeout(() => setWatchOff(true), QUIET_MS);
    return () => clearTimeout(timer);
  }, [quiet]);

  useEffect(() => {
    if (watchOff && readDismissed() !== (lastUpdate ?? 'none')) setOverlayOpen(true);
  }, [watchOff, lastUpdate]);

  useEffect(() => {
    if (connection !== 'live') return;
    setWatchOff(false);
    setOverlayOpen(false);
  }, [connection]);

  // Share the link state with the navbar logo.
  useEffect(() => {
    if (connection === 'live') setWatchLink('on');
    else if (watchOff || usingMockData) setWatchLink('off');
  }, [connection, watchOff, usingMockData]);

  const closeOverlay = useCallback(() => {
    writeDismissed(lastUpdate ?? 'none');
    setOverlayOpen(false);
  }, [lastUpdate]);

  // Mock numbers are never shown; neither are numbers from a watch that went quiet.
  const pending = connection !== 'live' && (connection === 'connecting' || usingMockData || watchOff);
  const connecting = connection === 'connecting';
  const pendingLabel = connecting ? 'Menghubungkan' : 'Tertunda';
  const tone = overallTone(vitals);
  const bannerState: ReadingState = pending ? 'pending' : connection === 'stale' ? 'warning' : tone;
  const last = lastUpdate ? formatTimestamp(lastUpdate) : null;

  let title: string;
  let word: string;
  let message: string;
  if (connecting) {
    [title, word, message] = ['Menghubungkan ke jam', 'Menunggu', 'Angka muncul setelah pembacaan pertama masuk.'];
  } else if (pending && connection === 'offline') {
    [title, word, message] = ['Server JagSi terputus', 'Tertunda', 'Dashboard tidak menerima data. Angka disembunyikan sampai sambungan pulih.'];
  } else if (pending) {
    [title, word, message] = ['Tanda vital tertunda', 'Tertunda', `Data terakhir ${last ?? 'tidak diketahui'}. Angka disembunyikan sampai jam dipakai lagi.`];
  } else if (connection === 'stale') {
    [title, word, message] = ['Menunggu pembacaan berikutnya', 'Tertunda', `Data terakhir ${last ?? '--:--'}.`];
  } else {
    [title, word, message] = [BANNER_TITLE[tone], BANNER_WORD[tone], `Data terakhir diperbarui ${last ?? '--:--'}.`];
  }

  const [history, setHistory] = useState<HistoryPoint[]>([]);
  useEffect(() => {
    const request = new AbortController();
    fetchHistory(request.signal).then(result => {
      if (!request.signal.aborted) setHistory(result.points);
    }).catch(() => { if (!request.signal.aborted) setHistory([]); });
    return () => request.abort();
  }, [lastUpdate]);
  const heart = vitals.find(v => v.id === 'heart-rate');
  const heartState: ReadingState = pending ? 'pending' : heart?.tone ?? 'pending';

  return (
    <>
      <WatchStatus connection={connection} watchOff={watchOff} wearerName={name} />

      <section className="ungu-heart" data-state={heartState}>
        <div className="flex items-center justify-between gap-3">
          <h2>Detak jantung, 2 menit terakhir</h2>
          {heart?.simulated && !pending ? <span className="heart-sim" title="Nilai berasal dari simulasi Wokwi, bukan sensor sebenarnya">Sim</span> : null}
        </div>
        <div className="live-heart-heading">
          <p className="ungu-number">
            {pending || heart?.value == null
              ? <span className="vital-value-none" aria-label="Tidak ada sinyal">–</span>
              : <>{heart.value} <span>bpm</span></>}
          </p>
          {pending ? null : (
            <svg className="live-heart-illustration" viewBox="0 0 72 28" aria-hidden="true">
              <path d="M1 16h15l5-4 5 4h5l4 4 6-17 6 22 5-9h19" />
            </svg>
          )}
        </div>
        {pending
          ? <NoSignalTrace since={last} />
          : <LiveHeartTrace history={history} readingAt={lastUpdate} connected={connection === 'live'} />}
        <div className="state-band">
          <span className="state-band-word">
            <Icon name={pending ? 'sensors_off' : heartState === 'normal' ? 'check_circle' : 'warning'} filled={!pending} />
            {pending ? pendingLabel : heart?.statusLabel}
          </span>
          {!pending && last ? <span className="state-band-meta">Diperbarui {last}</span> : null}
        </div>
      </section>

      <div id="tanda-vital" className="monitor-details scroll-mt-28">
        <StatusBanner state={bannerState} word={word} title={title} message={message} />

        <section className="space-y-5">
          <h2 className="jagsi-display text-2xl font-semibold text-on-surface">Tanda vital</h2>

          <div className="vital-grid grid grid-cols-1 gap-4 min-[375px]:grid-cols-2">
            {vitals.filter(vital => vital.id !== 'heart-rate').map((vital) => (
              <VitalCard key={vital.id} vital={vital} pending={pending} pendingLabel={pendingLabel} />
            ))}
          </div>

          <p className="pt-0.5 text-[11px] leading-snug text-on-surface-variant/80">
            Indikator, bukan diagnosis. Rentang acuan bersifat umum dan belum divalidasi klinis
            untuk lansia.
          </p>
        </section>
      </div>

      {overlayOpen && emergencies === 0 ? (
        <WatchOffOverlay wearerName={name} lastUpdate={lastUpdate} serverDown={connection === 'offline'} onClose={closeOverlay} />
      ) : null}
    </>
  );
}

function NoSignalTrace({ since }: { since: string | null }) {
  return (
    <figure className="no-signal-trace">
      <svg viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label="Tidak ada sinyal detak jantung">
        <path d="M6 60H594" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption>{since ? `Tidak ada sinyal sejak ${since}` : 'Belum ada sinyal'}</figcaption>
    </figure>
  );
}
