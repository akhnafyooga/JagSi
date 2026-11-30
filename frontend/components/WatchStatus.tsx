import type { ConnectionState } from '@/lib/useLiveVitals';

function title(connection: ConnectionState, watchOff: boolean, name: string) {
  if (connection === 'live') return `${name} memakai jam`;
  if (connection === 'connecting') return 'Menghubungkan ke jam';
  if (connection === 'offline') return 'Server JagSi terputus';
  return watchOff ? `${name} sedang melepas jam` : 'Menunggu pembacaan';
}

/** The JagSi watch, drawn small, says whether it is worn. */
export function WatchStatus({ connection, watchOff, wearerName }: {
  connection: ConnectionState;
  /** True once the watch has been quiet long enough to count as removed. */
  watchOff: boolean;
  wearerName: string;
}) {
  const live = connection === 'live';
  return (
    <section className="watch-status" aria-label="Status jam">
      <svg className="watch-glyph" data-live={live} viewBox="0 0 40 56" aria-hidden="true">
        <rect className="strap" x="11" y="0" width="18" height="14" rx="4" />
        <rect className="strap" x="11" y="42" width="18" height="14" rx="4" />
        <rect className="face" x="2" y="9" width="36" height="38" rx="10" />
        {live
          ? <path className="screen" d="M8 29h6l3-7 5 13 3-6h7" />
          : [0, 1, 2, 3].map(i => (
            <rect key={i} className="wait-dot" style={{ animationDelay: `${i * 0.22}s` }} x={9 + i * 6} y="27" width="4" height="2.4" rx="1.2" />
          ))}
      </svg>
      <strong aria-live="polite">{title(connection, watchOff, wearerName)}</strong>
    </section>
  );
}
