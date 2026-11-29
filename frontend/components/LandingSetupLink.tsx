'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

export function LandingSetupLink() {
  const anchor = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLAnchorElement>(null);
  const [floating, setFloating] = useState(false);
  const [surface, setSurface] = useState<'light' | 'dark'>('dark');

  useEffect(() => {
    const position = anchor.current;
    if (!position) return;
    let frame = 0;

    const measure = () => {
      const isFloating = position.getBoundingClientRect().bottom <= 0;
      setFloating(isFloating);
      if (!isFloating) return;

      const height = button.current?.offsetHeight ?? 46;
      const bottomInset = parseFloat(getComputedStyle(button.current ?? position).bottom);
      const center = window.innerHeight - (Number.isFinite(bottomInset) ? bottomInset : 16) - height / 2;
      const dark = Array.from(document.querySelectorAll('[data-setup-surface="dark"]')).some(section => {
        const { top, bottom } = section.getBoundingClientRect();
        return top <= center && center < bottom;
      });
      setSurface(dark ? 'dark' : 'light');
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(document.body);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return <span className="landing-setup-anchor" ref={anchor}>
    <Link ref={button} href="/setup" className="landing-cta landing-setup-link" data-floating={floating} data-surface={surface}>
      Set up JagSi <span aria-hidden="true">→</span>
    </Link>
  </span>;
}
