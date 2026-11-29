'use client';

import { overallTone, formatTimestamp } from '@/lib/api';
import { useLiveVitals } from '@/lib/useLiveVitals';
import { useEffect, useState } from 'react';
import { fetchHistory, type HistoryPoint } from '@/lib/api';
import { cn } from '@/lib/utils';

import { Icon } from './Icon';
import { StatusBanner } from './StatusBanner';
import { LiveHeartTrace } from './LiveHeartTrace';
import { VitalCard } from './VitalCard';

const BANNER_TITLE = {
  normal: 'Semua Tanda Vital Normal',
  warning: 'Ada Tanda Vital yang Perlu Perhatian',
  critical: 'Tanda Vital di Luar Batas Aman',
} as const;

const CONNECTION_CHIP = {
  connecting: { label: 'Menghubungkan', style: 'bg-surface-container-high text-on-surface-variant' },
  live: { label: 'Live', style: 'bg-primary-container text-on-primary-container' },
  stale: { label: 'Tertunda', style: 'bg-amber-100 text-amber-900' },
  offline: { label: 'Data Demo', style: 'bg-surface-container-high text-on-surface-variant' },
} as const;

/**
 * The live half of the dashboard.
 *
 * Kept as a separate client component so the page around it stays a server
 * component. The connection state is shown on purpose: a caregiver must be able
 * to tell a reassuring reading from a reading that simply stopped arriving.
 */
export function LiveVitals() {
  const { connection, vitals, usingMockData, lastUpdate, deviceState, error } = useLiveVitals(true);
  const chip = CONNECTION_CHIP[connection];
  const tone = connection === 'stale' ? 'warning' : usingMockData ? 'normal' : overallTone(vitals);

  let message: string;
  if (usingMockData) {
    message = 'Backend belum terhubung. Angka di bawah adalah data contoh, bukan data perangkat.';
  } else if (connection === 'stale') {
    message = `Data terakhir ${lastUpdate ? formatTimestamp(lastUpdate) : 'tidak diketahui'}. Menunggu pembacaan terbaru.`;
  } else {
    message = `Data terakhir diperbarui ${lastUpdate ? formatTimestamp(lastUpdate) : '--:--'}`;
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

  return (
    <>
      <section className="ungu-heart">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2>Detak jantung · 2 menit</h2><small title={error ?? undefined}>{chip.label}{heart?.simulated && ' · Simulasi'}</small></div>
        <div className="live-heart-heading">
          <p className="ungu-number">
            {heart?.value == null ? <span>Belum ada data</span> : <>{heart.value} <span>bpm</span></>}
          </p>
          <svg className="live-heart-illustration" viewBox="0 0 72 28" role="img" aria-label="Ilustrasi denyut jantung">
            <path d="M1 16h15l5-4 5 4h5l4 4 6-17 6 22 5-9h19" />
          </svg>
        </div>
        <p>{heart?.statusLabel} · {lastUpdate ? formatTimestamp(lastUpdate) : 'Menunggu perangkat'}</p>
        {!usingMockData
          ? <LiveHeartTrace history={history} readingAt={lastUpdate} connected={connection === 'live'} />
          : <p className="my-6">Menunggu riwayat detak jantung.</p>}
      </section>
      <div id="tanda-vital" className="monitor-details scroll-mt-28"><StatusBanner
        tone={tone}
        title={usingMockData ? 'Mode Data Demo' : connection === 'stale' ? 'Pembacaan tertunda' : BANNER_TITLE[tone]}
        badge={usingMockData ? 'Demo' : connection === 'stale' ? 'Tertunda' : 'Terpantau'}
        message={message}
      />

      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="jagsi-display text-2xl font-semibold text-on-surface">
            Tanda vital
          </h2>
          <div className="flex items-center gap-1.5">
            {deviceState ? (
              <span className="text-[11px] text-on-surface-variant">
                Perangkat {deviceState === 'online' ? 'aktif' : 'tidak aktif'}
              </span>
            ) : null}
            <span
              title={error ?? undefined}
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
                chip.style,
              )}
            >
              <Icon
                name={connection === 'live' ? 'sensors' : 'sensors_off'}
                className="text-[12px]"
              />
              {chip.label}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 min-[375px]:grid-cols-2">
          {vitals.filter(vital => vital.id !== 'heart-rate').map((vital) => (
            <VitalCard key={vital.id} vital={vital} />
          ))}
        </div>

        <p className="pt-0.5 text-[11px] leading-snug text-on-surface-variant/80">
          Indikator, bukan diagnosis. Rentang acuan bersifat umum dan belum divalidasi klinis
          untuk lansia.
        </p>
      </section></div>
    </>
  );
}
