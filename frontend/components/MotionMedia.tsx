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

export function GuideVideo({ name, title }: { name: string; title: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || !('IntersectionObserver' in window)) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let failed = false;
    const sync = () => {
      if (visible && !document.hidden && !motion.matches && !failed) {
        if (!video.src) video.src = `/jagsi-guides/${name}.mp4`;
        void video.play().catch(() => {});
      } else {
        video.pause();
      }
    };
    const onError = () => {
      failed = true;
      video.removeAttribute('src');
      video.load();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }, { threshold: .2 });
    observer.observe(video);
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    video.addEventListener('error', onError);
    return () => {
      observer.disconnect();
      video.pause();
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      video.removeEventListener('error', onError);
    };
  }, [name]);
  return <div className="guide-video">
    <img src={`/jagsi-guides/${name}.jpg`} alt="" loading="lazy" width="480" height="360" />
    <video ref={ref} aria-label={title} poster={`/jagsi-guides/${name}.jpg`}
      preload="none" muted loop playsInline disablePictureInPicture disableRemotePlayback />
  </div>;
}
