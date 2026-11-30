import type { Vital } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Icon } from './Icon';

export type ReadingState = Vital['tone'] | 'pending';

const STATE_ICON: Record<ReadingState, string> = {
  normal: 'check_circle',
  warning: 'warning',
  critical: 'emergency',
  pending: 'sensors_off',
};

const iconTint: Record<ReadingState, string> = {
  normal: 'bg-primary-container text-primary',
  warning: 'bg-[#ffe4d6] text-[#a8400f]',
  critical: 'bg-[#21123a] text-[#f56e36]',
  pending: 'bg-surface-container-high text-on-surface-variant',
};

/**
 * One vital reading. The state sits in a block joined to the bottom of the
 * card, so the caregiver reads "what it is" and "is it okay" as one piece.
 *
 * `pending` replaces the value with a dash and the state with "Tertunda": a
 * number that is not arriving any more must never read as "Normal".
 */
export function VitalCard({ vital, pending = false, pendingLabel = 'Tertunda' }: {
  vital: Vital;
  pending?: boolean;
  pendingLabel?: string;
}) {
  const state: ReadingState = pending ? 'pending' : vital.tone;
  return (
    <article className="ungu-panel ungu-reading min-w-0" data-state={state}>
      <div className="flex items-center gap-2.5">
        <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', iconTint[state])}>
          <Icon name={vital.icon} className="text-[20px]" />
        </div>
        {/* Break between words, not inside them: the panel allows breaks anywhere. */}
        <span className="min-w-0 text-sm font-medium text-on-surface-variant [overflow-wrap:break-word]">{vital.label}</span>
      </div>
      {/* Numbers never break; the badge wraps under them when the card is narrow. */}
      <div className="flex flex-wrap items-baseline gap-x-1 gap-y-1 [overflow-wrap:normal]">
        {pending || vital.value === null ? (
          <span className="jagsi-display vital-value-none text-3xl font-semibold" aria-label="Tidak ada sinyal">–</span>
        ) : (
          <span className="jagsi-display whitespace-nowrap text-3xl font-semibold tracking-tight text-on-surface">{vital.value}</span>
        )}
        <span className="text-sm font-medium text-on-surface-variant">{vital.unit}</span>
        {/* In the value row, not the header: next to a long label in a narrow
            card the badge was squeezed into one letter per line. */}
        {vital.simulated && !pending ? (
          <span
            title="Nilai berasal dari simulasi Wokwi, bukan sensor sebenarnya"
            className="ml-auto shrink-0 self-center whitespace-nowrap rounded border border-on-surface-variant/30 px-1 text-[9px] font-semibold uppercase tracking-wider text-on-surface-variant"
          >
            Sim
          </span>
        ) : null}
      </div>
      <p className="text-[11px] text-on-surface-variant/80">{vital.note}</p>
      <div className="state-band" data-vital-highlight key={state}>
        <span className="state-band-word">
          <Icon name={STATE_ICON[state]} filled={state !== 'pending'} />
          {pending ? pendingLabel : vital.statusLabel}
        </span>
      </div>
    </article>
  );
}
