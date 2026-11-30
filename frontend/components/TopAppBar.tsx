import Link from 'next/link';
import { BottomNav } from './BottomNav';
import { BrandMark } from './BrandMark';
import { NotificationBell } from './NotificationBell';

export function TopAppBar({ title, subtitle, wide = false }: { title: string; subtitle?: string; wide?: boolean }) {
  return (
    <>
      <header data-wide-dashboard={wide || undefined} className="sticky top-0 z-40 px-4 pt-4 md:px-8 md:pt-6">
        <div className="desktop-nav-shell flex w-fit max-w-full items-center gap-2">
          <Link href="/" className="ungu-nav-pill shrink-0" data-jagsi-brand><BrandMark /></Link>
          <BottomNav />
          <NotificationBell />
        </div>
      </header>
      <div data-wide-dashboard={wide || undefined} className="ungu-page-heading mx-auto max-w-[1440px] px-[var(--jagsi-gutter)] pb-8 pt-10 md:pb-10 md:pt-14">
        <div>
          <h1 className="jagsi-display text-4xl font-semibold tracking-tight md:text-6xl">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-on-surface-variant">{subtitle}</p>}
        </div>
      </div>
    </>
  );
}
