'use client';

import { useEffect, useRef, useState } from 'react';
import { EVENT } from '@/lib/config';
import Fellowship from './Fellowship';

const SEEN_KEY = 'tmc-fellowship-splash';
const DURATION = 3900;

/**
 * Opening curtain: the seals, the university's name, the gold script written across the screen with a spark of
 * light, a shower of gold — then the velvet curtains part onto the page. Plays once per visit (tap or
 * press any key to skip); skipped entirely for reduced motion.
 */
export default function Splash() {
  const [phase, setPhase] = useState<'show' | 'leaving' | 'gone'>('show');
  // Decided once per page load (development runs effects twice; the second run must not skip it).
  const decision = useRef<'play' | 'skip' | null>(null);

  useEffect(() => {
    if (decision.current === null) {
      let seen = false;
      try {
        seen = sessionStorage.getItem(SEEN_KEY) === '1';
        sessionStorage.setItem(SEEN_KEY, '1');
      } catch {
        /* storage blocked */
      }
      decision.current = seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'skip' : 'play';
    }
    if (decision.current === 'skip') {
      setPhase('gone');
      return;
    }
    document.documentElement.classList.add('splash-open');
    const leave = window.setTimeout(() => setPhase('leaving'), DURATION);
    const skip = () => setPhase('leaving');
    window.addEventListener('keydown', skip, { once: true });
    return () => {
      window.clearTimeout(leave);
      window.removeEventListener('keydown', skip);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'leaving') return;
    const t = window.setTimeout(() => setPhase('gone'), 1300);
    return () => window.clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase === 'gone') document.documentElement.classList.remove('splash-open');
  }, [phase]);

  if (phase === 'gone') return null;

  return (
    <div className={`splash${phase === 'leaving' ? ' is-leaving' : ''}`} onClick={() => setPhase('leaving')} role="presentation">
      <div className="curtain curtain-l" />
      <div className="curtain curtain-r" />
      <div className="splash-stage" aria-hidden="true">
        <div className="splash-seals">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/up-seal.png" alt="" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/tmc-logo.png" alt="" />
        </div>
        <p className="splash-kicker">
          <span>{EVENT.university}</span>
          <span>{EVENT.center}</span>
        </p>
        <div className="splash-script">
          <Fellowship className="splash-fellowship" shine={false} />
          <span className="splash-pen" />
        </div>
        <p className="splash-tagline">{EVENT.taglineLower}</p>
        <div className="splash-burst">
          {Array.from({ length: 14 }, (_, i) => (
            <i key={i} style={{ '--a': `${i * (360 / 14)}deg`, '--r': `${120 + (i % 3) * 60}px` } as React.CSSProperties} />
          ))}
        </div>
      </div>
      <button type="button" className="splash-skip" onClick={() => setPhase('leaving')}>
        Skip intro
      </button>
    </div>
  );
}
