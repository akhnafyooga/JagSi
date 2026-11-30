import { formatTimestamp, type HistoryPoint } from '@/lib/api';

const HORIZON = 120_000;
const MAX_GAP = 10_000;

export function LiveHeartTrace({ history, readingAt, connected }: {
  history: HistoryPoint[];
  readingAt: string | null;
  connected: boolean;
}) {
  const end = Date.parse(readingAt ?? '');
  if (!Number.isFinite(end)) return <p className="my-6">Menunggu riwayat detak jantung.</p>;

  const start = end - HORIZON;
  const samples = history.map(point => ({ time: Date.parse(point.received_at), value: point.heart_rate }))
    .filter(point => point.time >= start && point.time <= end).sort((a, b) => a.time - b.time);
  const values = samples.flatMap(point => point.value === null ? [] : [point.value]);
  if (values.length === 0) return <p className="my-6">Menunggu riwayat detak jantung.</p>;

  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  // Round to five BPM, with a 20 BPM minimum span to keep ordinary variation readable.
  const low = Math.max(0, Math.floor(Math.min(minimum - 2, (minimum + maximum) / 2 - 10) / 5) * 5);
  const high = Math.max(low + 20, Math.ceil((maximum + 2 - low) / 10) * 10 + low);
  const ticks = [high, (low + high) / 2, low];
  const x = (time: number) => 6 + (time - start) / HORIZON * 588;
  const y = (value: number) => 114 - (value - low) / (high - low) * 108;
  let previous = Number.NEGATIVE_INFINITY;
  const trace = samples.map(({ time, value }) => {
    if (value === null) {
      previous = Number.NEGATIVE_INFINITY;
      return '';
    }
    const command = time - previous <= MAX_GAP ? 'L' : 'M';
    previous = time;
    return `${command} ${x(time)} ${y(value)}`;
  }).join(' ');
  const latest = samples.at(-1);
  const dot = latest?.value != null && connected ? { x: x(latest.time), y: y(latest.value) } : null;

  return <figure className="live-trace-reveal">
    <div className="live-chart-layout">
    <div className="live-chart-axis" aria-hidden="true">{ticks.map(tick => <span key={tick}>{tick}</span>)}</div>
    <svg viewBox="0 0 600 120" preserveAspectRatio="none" role="img" aria-label={`Tren detak jantung dua menit terakhir, skala ${low} sampai ${high} bpm`}>
      <path d="M6 6H594 M6 60H594 M6 114H594" className="history-grid" />
      <path d={trace} fill="none" stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      {dot && <circle className="live-chart-dot" cx={dot.x} cy={dot.y} r="4.5" fill="#e9d9ff" />}
    </svg>
    </div>
    <figcaption>{formatTimestamp(new Date(start).toISOString())} sampai {formatTimestamp(readingAt!)}</figcaption>
  </figure>;
}
