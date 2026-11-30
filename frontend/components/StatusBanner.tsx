import { Icon } from './Icon';
import type { ReadingState } from './VitalCard';

const GLYPH: Record<ReadingState, string> = {
  normal: 'verified_user',
  warning: 'warning',
  critical: 'emergency',
  pending: 'watch_off',
};

interface StatusBannerProps {
  state: ReadingState;
  /** Short state word shown in the coloured block, e.g. "Normal" or "Tertunda". */
  word: string;
  title: string;
  message?: string;
}

/** Overall reading state: a coloured state block joined to its explanation. */
export function StatusBanner({ state, word, title, message }: StatusBannerProps) {
  return (
    <section className="state-banner" data-state={state} aria-live="polite">
      <div className="state-banner-block" data-state={state}>
        <Icon name={GLYPH[state]} filled={state !== 'pending'} />
        <strong>{word}</strong>
      </div>
      <div className="state-banner-copy">
        <h2>{title}</h2>
        {message ? <p>{message}</p> : null}
      </div>
    </section>
  );
}
