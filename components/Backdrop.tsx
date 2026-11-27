/**
 * The page's backdrop: deep wine velvet with a soft crimson glow, a fine grain, and a scatter of
 * twinkling gold sparkles. Fixed behind everything; purely decorative.
 */

// Fixed positions (no randomness) so the server and browser draw the same sky.
const SPARKS = [
  [6, 12, 1.2, 0],
  [14, 64, 0.8, 2.1],
  [22, 30, 1, 4.2],
  [31, 82, 0.7, 1.3],
  [38, 8, 0.9, 3.4],
  [47, 46, 0.6, 5.1],
  [55, 90, 1.1, 0.6],
  [63, 22, 0.8, 2.8],
  [71, 58, 1.3, 4.6],
  [79, 6, 0.7, 1.9],
  [86, 38, 1, 3.7],
  [93, 74, 0.8, 0.2],
  [9, 92, 0.9, 5.6],
  [27, 54, 0.6, 2.4],
  [44, 70, 1, 4.9],
  [67, 86, 0.7, 1.1],
  [83, 18, 0.9, 3.1],
  [97, 52, 0.7, 4.3],
] as const;

export default function Backdrop({ calm = false }: { calm?: boolean }) {
  return (
    <div className={`backdrop${calm ? ' is-calm' : ''}`} aria-hidden="true">
      <div className="backdrop-glow" />
      <div className="backdrop-grain" />
      <div className="backdrop-sparks">
        {SPARKS.map(([x, y, s, d], i) => (
          <span key={i} style={{ left: `${x}%`, top: `${y}%`, '--s': s, '--d': `${d}s` } as React.CSSProperties} />
        ))}
      </div>
    </div>
  );
}
