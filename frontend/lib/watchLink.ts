'use client';

import { useSyncExternalStore } from 'react';

/**
 * Whether the watch is sending readings, shared with the navbar logo.
 *
 * The dashboard's live-vitals hook owns the connection; this store only carries
 * its outcome so the logo on every page can show it without a second stream.
 */
export type WatchLinkState = 'unknown' | 'off' | 'on';

interface Snapshot {
  state: WatchLinkState;
  /** Increments each time the watch comes back after being off. */
  reconnects: number;
}

let snapshot: Snapshot = { state: 'unknown', reconnects: 0 };
const listeners = new Set<() => void>();

export function setWatchLink(state: WatchLinkState) {
  if (state === snapshot.state) return;
  const reconnected = state === 'on' && snapshot.state === 'off';
  snapshot = { state, reconnects: snapshot.reconnects + (reconnected ? 1 : 0) };
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const serverSnapshot: Snapshot = { state: 'unknown', reconnects: 0 };

export function useWatchLink(): Snapshot {
  return useSyncExternalStore(subscribe, () => snapshot, () => serverSnapshot);
}
