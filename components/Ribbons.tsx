'use client';

import { useEffect, useRef } from 'react';

/**
 * The gold foil ribbons from the pubmat, drifting around the hero. Each one floats gently and moves
 * at its own pace as the page scrolls, for a little depth. Decorative only.
 */
const RIBBONS = [
  { src: '/art/ribbon-2.webp', className: 'ribbon r-a', depth: 0.35 },
  { src: '/art/ribbon-1.webp', className: 'ribbon r-b', depth: -0.25 },
  { src: '/art/ribbon-3.webp', className: 'ribbon r-c', depth: 0.5 },
  { src: '/art/ribbon-5.webp', className: 'ribbon r-d', depth: -0.4 },
  { src: '/art/ribbon-4.webp', className: 'ribbon r-e', depth: 0.6 },
];

export default function Ribbons() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => el.style.setProperty('--scroll', String(Math.min(window.scrollY, 1600))));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <div className="ribbons" ref={ref} aria-hidden="true">
      {RIBBONS.map((r) => (
        <span key={r.src} className={r.className} style={{ '--depth': r.depth } as React.CSSProperties}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={r.src} alt="" loading="eager" decoding="async" />
        </span>
      ))}
    </div>
  );
}
