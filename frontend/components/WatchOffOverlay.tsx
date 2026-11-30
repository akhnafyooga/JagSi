'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { formatTimestamp } from '@/lib/api';

/**
 * Shown when the watch stops sending: the wearer most likely took it off.
 * It covers the screen once, then the caregiver can look at the dashboard,
 * where every reading stays "–" and "Tertunda" until the watch is back.
 */
export function WatchOffOverlay({ wearerName, lastUpdate, serverDown, onClose }: {
  wearerName: string;
  lastUpdate: string | null;
  /** The backend itself is unreachable, so we cannot say the watch was removed. */
  serverDown: boolean;
  onClose(): void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    const previous = document.activeElement as HTMLElement | null;
    const shell = document.querySelector<HTMLElement>('.site-shell');
    shell?.setAttribute('inert', '');
    document.documentElement.style.overflow = 'hidden';
    button.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      shell?.removeAttribute('inert');
      document.documentElement.style.overflow = '';
      previous?.focus?.({ preventScroll: true });
    };
  }, [mounted, onClose]);

  const last = lastUpdate ? formatTimestamp(lastUpdate) : null;

  if (!mounted) return null;
  // Portalled to <body>: the dashboard panels animate with transforms, which
  // would otherwise turn this fixed layer into a box inside the panel.
  return createPortal(
    <div className="watch-off">
      <div className="watch-off-card" role="dialog" aria-modal="true" aria-labelledby="watch-off-title" aria-describedby="watch-off-body">
        <WatchOffArt />
        <div className="watch-off-body">
          <h2 id="watch-off-title">
            {serverDown ? 'JagSi belum tersambung' : `${wearerName} sedang melepas jam`}
          </h2>
          <p id="watch-off-body">
            {serverDown
              ? 'Dashboard tidak menerima data dari server. Angka tanda vital disembunyikan sampai sambungan pulih.'
              : `Jam tidak mengirim data${last ? ` sejak ${last}` : ''}. Angka tanda vital disembunyikan sampai jam dipakai lagi.`}
          </p>
          <div className="watch-off-actions">
            <button ref={button} type="button" onClick={onClose}>Lihat dashboard</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** The wearer resting with tea; the JagSi watch lies on the side table. */
function WatchOffArt() {
  return (
    <svg className="watch-off-art" viewBox="0 0 600 330" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path fill="#302045" d="M0 0h600v330H0z" />
      <circle cx="470" cy="110" r="128" fill="#3d2a58" />
      <path d="M0 290q160-40 300 4t300 2v34H0z" fill="#261a38" />

      {/* armchair */}
      <path d="M58 330v-96q0-30 30-30h70v60h118q24 0 24 26v40z" fill="#674e83" />
      <path d="M40 330v-70q0-18 18-18h22v88z" fill="#5a4374" />

      {/* legs */}
      <path d="m186 272 86 20 28 38m-82-52 72 8 40 44" fill="none" stroke="#21162e" strokeWidth="24" strokeLinecap="round" strokeLinejoin="round" />
      {/* body: cardigan */}
      <path d="M118 292v-44q7-60 64-58l40 20 32 80-58 10z" fill="#a183c5" />
      <path d="m168 196 18 74" stroke="#8c6db3" strokeWidth="4" strokeLinecap="round" />

      {/* head with grey hair, resting */}
      <g className="elder-head">
        <path d="M178 170q-6-28 14-39 27-14 43 8l5 23q2 32-28 37-24 3-34-29" fill="#d39471" />
        <path d="M174 170q-16-30 6-44 24-14 50 0l10 18q-26-16-50 2l-8 26z" fill="#e7e1ec" />
        <path d="M222 164q4 4 10 2" stroke="#7a4b3a" strokeWidth="3" strokeLinecap="round" fill="none" />
      </g>

      {/* arm holding a cup; bare wrist, no watch */}
      <path d="m196 214 34 40 40-6" fill="none" stroke="#d39471" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M262 232h30v18q0 12-15 12t-15-12z" fill="#f4eeff" />
      <path d="M292 238q10 0 10 7t-10 7" fill="none" stroke="#f4eeff" strokeWidth="4" />
      <path className="tea-steam" d="M270 224q-6-8 0-16t0-16" />
      <path className="tea-steam" style={{ animationDelay: '1.5s' }} d="M284 224q-6-8 0-16t0-16" />

      {/* side table with the JagSi watch */}
      <path d="M392 248h150" stroke="#8a72aa" strokeWidth="10" strokeLinecap="round" />
      <path d="M410 252v78M524 252v78" stroke="#5a4374" strokeWidth="9" strokeLinecap="round" />
      <path d="M432 241q-2-14 12-14h52q14 0 12 14" fill="#f56e36" />
      <rect x="448" y="212" width="44" height="34" rx="9" fill="#211337" stroke="#bc9eff" strokeWidth="3" />
      <path d="M458 229h24" stroke="#8f7ab0" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 5" />
      <path className="signal-arc" d="M455 196q15-12 30 0" />
      <path className="signal-arc" style={{ animationDelay: '.3s' }} d="M445 182q25-22 50 0" />
      <path className="signal-arc" style={{ animationDelay: '.6s' }} d="M435 168q35-32 70 0" />
    </svg>
  );
}
