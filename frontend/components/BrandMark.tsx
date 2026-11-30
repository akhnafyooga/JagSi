'use client';

import { useEffect, useState } from 'react';

import { useWatchLink } from '@/lib/watchLink';

const PULSE = 'M5 14.5H9.2L11.5 9.5L15.9 19.5L18.2 14.5H23';
const FLAT = 'M6 14H22';
const CHECK = 'M8.6 14.6l3.6 3.6 7.2-7.8';

type Phase = 'idle' | 'pulse' | 'done';

/**
 * The JagSi mark in the navbar doubles as the watch link indicator:
 * a flat dashed line while the watch is not connected, and on reconnect the
 * pulse draws in, turns into a check with "JagSi terhubung", then settles.
 */
export function BrandMark() {
  const { state, reconnects } = useWatchLink();
  const [phase, setPhase] = useState<Phase>('idle');

  useEffect(() => {
    if (reconnects === 0) return;
    setPhase('pulse');
    const toDone = setTimeout(() => setPhase('done'), 1000);
    const toIdle = setTimeout(() => setPhase('idle'), 3400);
    return () => { clearTimeout(toDone); clearTimeout(toIdle); };
  }, [reconnects]);

  const off = state === 'off' && phase === 'idle';
  const path = phase === 'done' ? CHECK : off ? FLAT : PULSE;

  return (
    <span className="ungu-brand brand-link" data-off={off || undefined} data-phase={phase}>
      <svg className="brand-mark" viewBox="0 0 28 28" aria-hidden="true">
        <rect width="28" height="28" rx="8" />
        <path key={`${phase}-${off}`} d={path} pathLength={off ? undefined : 1} />
      </svg>
      <span>{phase === 'done' ? 'JagSi terhubung' : 'JagSi'}</span>
      {off ? <span className="sr-only">, jam tidak terhubung</span> : null}
      <span className="sr-only" role="status">{phase === 'done' ? 'Jam terhubung kembali' : ''}</span>
    </span>
  );
}
