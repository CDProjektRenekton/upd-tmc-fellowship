import { useId } from 'react';
import { FELLOWSHIP_VIEWBOX, GLYPHS, LETTERS } from './fellowship-glyphs';

/**
 * The gold script "fellowship" from the pubmat, as live vector art: a foil gradient, a soft light
 * that sweeps across it every few seconds, and a shadow so it lifts off the wine background.
 * `tone="wine"` draws it in wine for light backgrounds.
 */
export default function Fellowship({
  className,
  tone = 'gold',
  shine = true,
  title = 'fellowship',
}: {
  className?: string;
  tone?: 'gold' | 'wine';
  shine?: boolean;
  title?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const used = [...new Set(LETTERS.map((l) => l.glyph))];
  const letters = (fill: string) =>
    LETTERS.map((l, i) => <use key={i} href={`#${id}-${l.glyph}`} transform={`matrix(${l.m.join(' ')})`} fill={fill} />);

  return (
    <svg className={className} viewBox={FELLOWSHIP_VIEWBOX} role="img" aria-label={title} preserveAspectRatio="xMidYMid meet">
      <defs>
        {used.map((g) => (
          <path key={g} id={`${id}-${g}`} d={GLYPHS[g]} />
        ))}
        {tone === 'gold' ? (
          <linearGradient id={`${id}-foil`} x1="0" y1="0" x2="1" y2="0.18">
            <stop offset="0" stopColor="#9c6f1c" />
            <stop offset="0.16" stopColor="#e9c66a" />
            <stop offset="0.3" stopColor="#fbeeb5" />
            <stop offset="0.46" stopColor="#d4a62a" />
            <stop offset="0.62" stopColor="#f6e39a" />
            <stop offset="0.8" stopColor="#c08c2a" />
            <stop offset="1" stopColor="#f3d891" />
          </linearGradient>
        ) : (
          <linearGradient id={`${id}-foil`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#5e0b18" />
            <stop offset="0.5" stopColor="#9e1c2c" />
            <stop offset="1" stopColor="#5e0b18" />
          </linearGradient>
        )}
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="0" gradientUnits="objectBoundingBox">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fffbe8" stopOpacity="0.85" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
          <animateTransform attributeName="gradientTransform" type="translate" values="-1 0; -1 0; 1 0" keyTimes="0; 0.55; 1" dur="7s" repeatCount="indefinite" />
        </linearGradient>
      </defs>
      <g>{letters(`url(#${id}-foil)`)}</g>
      {shine && tone === 'gold' && (
        <g className="fellowship-shine" style={{ mixBlendMode: 'soft-light' }}>
          {letters(`url(#${id}-shine)`)}
        </g>
      )}
    </svg>
  );
}
