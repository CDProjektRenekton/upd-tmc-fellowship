/**
 * The pubmat's scatter of little gold stars around the title. Fixed positions (no randomness) so the
 * server and browser draw the same sky; each one twinkles on its own beat. Purely decorative.
 */

// [left %, top %, size px, delay s] — denser along the top and the right, like the pubmat.
const STARS = [
  [16, 3, 14, 0],
  [83, 2, 15, 1.8],
  [96.5, 1, 12, 3.1],
  [89, 6, 10, 0.7],
  [2.5, 10, 11, 2.4],
  [10, 6, 9, 4.2],
  [21, 17, 17, 1.2],
  [4.5, 22, 13, 3.6],
  [11.5, 26, 11, 0.4],
  [25.5, 22, 12, 2.9],
  [78, 16, 16, 4.8],
  [95, 17, 18, 0.9],
  [83, 28, 11, 2.2],
  [95.5, 27, 12, 3.9],
  [98, 35, 10, 1.5],
  [89, 34, 14, 4.4],
  [52.5, 36, 13, 2.6],
  [58.5, 41, 10, 0.2],
  [68, 39, 9, 3.3],
  [33, 44, 8, 1.9],
] as const;

const STAR = 'M12 1.6c.4 0 .7.2.9.6l2.6 5.6 6.1.7c.9.1 1.2 1.2.6 1.8l-4.6 4.2 1.3 6c.2.9-.8 1.6-1.6 1.1L12 18.6l-5.3 3c-.8.5-1.8-.2-1.6-1.1l1.3-6L1.8 10.3c-.6-.6-.3-1.7.6-1.8l6.1-.7 2.6-5.6c.2-.4.5-.6.9-.6Z';

export default function Stars() {
  return (
    <div className="stars" aria-hidden="true">
      <svg width="0" height="0" className="stars-defs" focusable="false">
        <defs>
          <linearGradient id="tmc-star-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff3c4" />
            <stop offset="0.45" stopColor="#e7c060" />
            <stop offset="1" stopColor="#b5832a" />
          </linearGradient>
        </defs>
      </svg>
      {STARS.map(([x, y, s, d], i) => (
        <svg
          key={i}
          className="star"
          viewBox="0 0 24 24"
          width={s}
          height={s}
          style={{ left: `${x}%`, top: `${y}%`, '--d': `${d}s` } as React.CSSProperties}
          focusable="false"
        >
          <path d={STAR} fill="url(#tmc-star-gold)" />
        </svg>
      ))}
    </div>
  );
}
