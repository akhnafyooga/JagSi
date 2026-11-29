'use client';

import { useEffect, useRef, type ReactNode } from 'react';

export function MotionRegion({ className, children, reveal = false }: {
  className?: string;
  children: ReactNode;
  reveal?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || !('IntersectionObserver' in window)) return;
    let seen = false;
    node.dataset.visible = 'false';
    const observer = new IntersectionObserver(([entry]) => {
      node.dataset.visible = String(entry.isIntersecting);
      if (!seen && entry.isIntersecting) {
        node.dataset.entered = 'true';
        seen = true;
      }
    }, { threshold: 0.08 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className={className} data-motion-region data-reveal={reveal}>{children}</div>;
}
