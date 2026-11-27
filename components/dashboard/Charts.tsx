'use client';

import type { ReactNode } from 'react';

const fmt = (n: number) => n.toLocaleString('en-PH');
export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

export function StatTile({
  label,
  value,
  sub,
  icon,
  tone = 'plain',
  ring,
}: {
  label: string;
  value: number | string;
  sub?: ReactNode;
  icon?: ReactNode;
  tone?: 'plain' | 'wine' | 'gold';
  /** 0–100: draws a progress ring around the icon */
  ring?: number;
}) {
  return (
    <div className={`stat stat-${tone}`}>
      {icon && (
        <span className={`stat-icon${ring !== undefined ? ' has-ring' : ''}`} style={ring !== undefined ? ({ '--p': `${ring}%` } as React.CSSProperties) : undefined}>
          {icon}
        </span>
      )}
      <div className="stat-body">
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{typeof value === 'number' ? fmt(value) : value}</strong>
        {sub && <span className="stat-sub">{sub}</span>}
      </div>
    </div>
  );
}

/** Horizontal bars, one per item, with the count and share. Clicking a bar can filter by it. */
export function BarList({
  items,
  total,
  active,
  onPick,
  secondary,
  secondaryLabel,
  empty = 'No answers yet.',
}: {
  items: { label: string; count: number; secondary?: number }[];
  total: number;
  active?: string;
  onPick?: (label: string) => void;
  secondary?: boolean;
  secondaryLabel?: string;
  empty?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  if (!items.some((i) => i.count)) return <p className="muted chart-empty">{empty}</p>;
  return (
    <ul className="bars">
      {items.map((i) => {
        const inner = (
          <>
            <span className="bar-top">
              <span className="bar-label">{i.label}</span>
              <span className="bar-num">
                {fmt(i.count)}
                <small>{pct(i.count, total)}%</small>
              </span>
            </span>
            <span className="bar-track">
              <span className="bar-fill" style={{ width: `${(i.count / max) * 100}%` }} />
              {secondary && i.secondary !== undefined && (
                <span className="bar-fill bar-fill-2" style={{ width: `${(i.secondary / max) * 100}%` }} title={`${i.secondary} ${secondaryLabel ?? ''}`} />
              )}
            </span>
            {secondary && i.secondary !== undefined && (
              <span className="bar-sub">
                {fmt(i.secondary)} {secondaryLabel}
              </span>
            )}
          </>
        );
        return (
          <li key={i.label} className={active === i.label ? 'is-active' : undefined}>
            {onPick ? (
              <button type="button" className="bar" onClick={() => onPick(i.label)} aria-pressed={active === i.label}>
                {inner}
              </button>
            ) : (
              <div className="bar">{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A two-part ring: attending vs. cannot make it. */
export function Donut({ parts, center, sub }: { parts: { label: string; count: number; color: string }[]; center: string; sub: string }) {
  const total = parts.reduce((a, p) => a + p.count, 0);
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 140 140" role="img" aria-label={parts.map((p) => `${p.label}: ${p.count}`).join(', ')}>
        <circle cx="70" cy="70" r={R} fill="none" stroke="#efe3cb" strokeWidth="16" />
        {total > 0 &&
          parts.map((p) => {
            const len = (p.count / total) * C;
            const el = (
              <circle
                key={p.label}
                cx="70"
                cy="70"
                r={R}
                fill="none"
                stroke={p.color}
                strokeWidth="16"
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 70 70)"
              />
            );
            offset += len;
            return el;
          })}
        <text x="70" y="68" textAnchor="middle" className="donut-num">
          {center}
        </text>
        <text x="70" y="88" textAnchor="middle" className="donut-sub">
          {sub}
        </text>
      </svg>
      <ul className="legend">
        {parts.map((p) => (
          <li key={p.label}>
            <i style={{ background: p.color }} />
            <span>{p.label}</span>
            <b>{fmt(p.count)}</b>
            <small>{pct(p.count, total)}%</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

const shortDay = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });

/** RSVPs per day as columns (the last 30 days that have any). */
export function ColumnChart({ days }: { days: { day: string; count: number }[] }) {
  const shown = days.slice(-30);
  if (!shown.length) return <p className="muted chart-empty">No RSVPs yet.</p>;
  const max = Math.max(1, ...shown.map((d) => d.count));
  return (
    <div className="columns" role="img" aria-label={`RSVPs per day: ${shown.map((d) => `${d.day} ${d.count}`).join(', ')}`}>
      {shown.map((d) => (
        <div key={d.day} className="col" title={`${shortDay.format(new Date(`${d.day}T12:00:00+08:00`))}: ${d.count}`}>
          <span className="col-num">{d.count || ''}</span>
          <span className="col-bar" style={{ height: `${(d.count / max) * 100}%` }} />
          <span className="col-day">{shortDay.format(new Date(`${d.day}T12:00:00+08:00`))}</span>
        </div>
      ))}
    </div>
  );
}
