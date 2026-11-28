import { Icon } from './Icon';
import Link from 'next/link';

interface AiHealthSummaryProps {
  text: string;
  /** Where the text came from, e.g. "Gemini · gemini-3.8-flash" or "Data demo". */
  model: string;
  updatedAt: string;
  updateKey?: string;
  failed?: boolean;
  loading?: boolean;
  /** Shows a short note that some numbers behind the summary are simulated. */
  simulated?: boolean;
  onRefresh?: () => void;
}

export function AiHealthSummary({
  text,
  model,
  updatedAt,
  updateKey,
  failed,
  loading = false,
  simulated = false,
  onRefresh,
}: AiHealthSummaryProps) {
  return (
    <section id="ringkasan-ai" className="ungu-panel ungu-insight scroll-mt-28" aria-busy={loading}>
      <h2 className="ungu-panel-title"><Icon name="auto_awesome" />Ringkasan AI</h2>
            {text.startsWith('- **') ? (
        <ul key={updateKey} className="motion-panel ungu-insight-copy list-disc space-y-2 pl-5" aria-live="polite">
          {text.split('\n').map((line, index) => {
            const match = /^- \*\*(.*?)\*\* (.*)$/.exec(line);
            return <li key={index}>{match ? <><strong>{match[1]}</strong> {match[2]}</> : line}</li>;
          })}
        </ul>
      ) : <p key={updateKey} className="motion-panel ungu-insight-copy" aria-live="polite">{text}</p>}
      <small key={updateKey} className={updateKey ? "summary-timestamp" : undefined}>{model}{simulated && ' · Simulasi'} {updatedAt}</small>
      {failed && <p role="status" className="text-sm">Ringkasan gagal diperbarui. Silakan coba lagi.</p>}
      <div className="flex flex-wrap gap-3">
      {onRefresh && <button className="ungu-action" onClick={onRefresh} disabled={loading}>{loading ? "Memperbarui…" : failed ? "Coba lagi" : "Perbarui ringkasan"}</button>}
      <Link className="ungu-action" href="/riwayat">Lihat riwayat</Link>
      </div>
    </section>
  );
}
