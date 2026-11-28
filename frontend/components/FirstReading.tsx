'use client';

import { useEffect, useState } from 'react';
import { rememberFirstReading, useLiveVitals } from '@/lib/useLiveVitals';

export function FirstReading({ onReady }: { onReady: () => void }) {
  const [attempt, setAttempt] = useState(0);
  return <ConnectionAttempt key={attempt} onReady={onReady} onRetry={() => setAttempt(value => value + 1)} />;
}

function ConnectionAttempt({ onReady, onRetry }: { onReady: () => void; onRetry: () => void }) {
  const [expired, setExpired] = useState(false);
  const reading = useLiveVitals();
  const { connection, lastUpdate, usingMockData, vitals } = reading;
  const actualReading = vitals.some(vital => vital.value !== null &&
    ['heart-rate', 'spo2', 'temperature'].includes(vital.id));

  useEffect(() => {
    const timer = setTimeout(() => setExpired(true), 12000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (connection !== 'live' || !lastUpdate || usingMockData || !actualReading) return;
    rememberFirstReading(reading);
    onReady();
  }, [connection, lastUpdate, usingMockData, actualReading, onReady, reading]);

  return <section className="ungu-panel wrist-guide first-reading motion-panel" aria-labelledby="first-reading-title">
    <div className="first-reading-art" aria-hidden="true">
      <img src="/ungu/auth-band.svg" alt="" width="160" height="120" />
    </div>
    <h1 id="first-reading-title">{expired ? 'Still waiting for readings' : 'Waiting for first reading'}</h1>
    <p role="status">{connection === 'stale' ? 'The last reading is delayed. Waiting for an update.'
      : connection === 'offline' ? 'Reconnecting to your JagSi Smartband…'
      : connection === 'live' ? 'Connected. Waiting for a sensor reading.'
      : 'Connecting to your JagSi Smartband…'}</p>
    {expired && <button type="button" className="landing-cta justify-self-start" onClick={onRetry}>Retry</button>}
  </section>;
}
