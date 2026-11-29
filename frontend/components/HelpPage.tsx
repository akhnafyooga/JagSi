import Link from 'next/link';
import type { ReactNode } from 'react';

export function HelpPage({ current, title, introduction, children }: {
  current: 'faq' | 'terms';
  title: string;
  introduction: string;
  children: ReactNode;
}) {
  return <>
    <header className="help-header landing-container">
      <Link href="/" className="ungu-brand"><img src="/ungu/brand.svg" alt="" width={28} height={28} />JagSi</Link>
      <nav aria-label="Bantuan JagSi">
        <Link href="/faq" aria-current={current === 'faq' ? 'page' : undefined}>FAQ</Link>
        <Link href="/terms" aria-current={current === 'terms' ? 'page' : undefined}>Ketentuan</Link>
      </nav>
    </header>
    <article className="help-page">
      <h1>{title}</h1>
      <p className="help-intro">{introduction}</p>
      {children}
    </article>
  </>;
}
