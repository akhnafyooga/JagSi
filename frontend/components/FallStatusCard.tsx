import { Icon } from './Icon';
import { CardScene } from './PageScene';

export type FallTone = 'normal' | 'critical' | 'unknown';

interface FallStatusCardProps {
  status: string;
  label: string;
  note: string;
  /** Week 8: the card now reflects live alerts instead of always showing "Normal". */
  tone?: FallTone;
  emergency?: boolean;
}

const BAND: Record<FallTone, { state: 'normal' | 'critical' | 'pending'; word: string; glyph: string }> = {
  normal: { state: 'normal', word: 'Terpantau', glyph: 'shield' },
  critical: { state: 'critical', word: 'Darurat', glyph: 'emergency' },
  unknown: { state: 'pending', word: 'Belum diketahui', glyph: 'help' },
};

/** Movement and fall state, with the state joined to the bottom of the card. */
export function FallStatusCard({ status, label, note, tone = 'normal', emergency = false }: FallStatusCardProps) {
  const band = BAND[tone];
  return (
    <article className={emergency ? 'ungu-heart ungu-stack' : 'ungu-panel'} data-state={band.state} aria-label={label}>
      <h2 className={tone === 'critical' ? 'text-error' : ''}>{status}</h2>
      <p>{note}</p>
      <a className="ungu-action" href={emergency ? '#log-kejadian' : '/darurat'}>{emergency ? 'Lihat log kejadian' : 'Lihat peringatan'}</a>
      {emergency ? <CardScene name="darurat" /> : null}
      <div className="state-band">
        <span className="state-band-word"><Icon name={band.glyph} filled={band.state !== 'pending'} />{band.word}</span>
        <span className="state-band-meta">Gerak dan jatuh</span>
      </div>
    </article>
  );
}
