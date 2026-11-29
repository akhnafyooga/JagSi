'use client';

import { useEffect, useRef, useState } from 'react';

const idlePoster = '/ungu/jagsi-watch-idle.png';
const readingsPoster = '/ungu/jagsi-watch-hold.png';

export function LandingWatchReveal() {
  const panel = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  const [allowsMotion, setAllowsMotion] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = panel.current;
    if (!node) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setAllowsMotion(!motion.matches);
    syncMotion();
    motion.addEventListener('change', syncMotion);

    const observer = 'IntersectionObserver' in window
      ? new IntersectionObserver(([entry]) => setInView(entry.intersectionRatio >= 0.15), { threshold: 0.15 })
      : null;
    if (observer) observer.observe(node);
    else setInView(true);

    return () => {
      observer?.disconnect();
      motion.removeEventListener('change', syncMotion);
    };
  }, []);

  const playing = inView && allowsMotion === true && !failed;
  const showReadings = failed || allowsMotion === false;
  const description = playing
    ? 'Simulasi pembacaan sensor JagSi Watch dan notifikasi SOS untuk keluarga'
    : showReadings
      ? 'Simulasi pembacaan detak jantung, oksigen darah, dan suhu dari JagSi Watch'
      : 'Ilustrasi JagSi Watch dengan tali oranye';

  useEffect(() => {
    if (!playing) return;
    let active = true;
    video.current?.play().catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [playing]);

  return (
    <div ref={panel} className="landing-reveal">
      <div role="img" aria-label={description}>
        {playing ? (
          <video
            ref={video}
            src="/ungu/jagsi-watch-reveal.mp4"
            poster={idlePoster}
            loop
            muted
            playsInline
            aria-hidden="true"
            onError={() => setFailed(true)}
          />
        ) : (
          <img src={showReadings ? readingsPoster : idlePoster} width={1920} height={1080} alt="" fetchPriority="high" />
        )}
      </div>
    </div>
  );
}
