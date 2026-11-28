'use client';

import { useState } from 'react';
import { EVENT } from '@/lib/config';
import Fellowship from '../Fellowship';
import { Alert, ArrowRight, Eye, EyeOff, Lock } from '../Icons';

const COPY = {
  dashboard: { kicker: 'Organizers', lead: 'RSVP dashboard', label: 'Dashboard password' },
  checkin: { kicker: 'At the door', lead: 'Check-in desk', label: 'Desk password' },
};

export default function LoginForm({ configured, area = 'dashboard' }: { configured: boolean; area?: 'dashboard' | 'checkin' }) {
  const copy = COPY[area];
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!password || busy) return;
    // Hide it again while signing in, so it isn't left on screen at a shared desk.
    setShown(false);
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, area }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || 'Sign-in failed.');
      if (json.next) window.location.assign(json.next);
      else window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
      setBusy(false);
    }
  }

  return (
    <section className="login-card">
      <div className="login-seals">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/up-seal.png" alt="University of the Philippines" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/tmc-logo.png" alt="UP Technology Management Center" />
      </div>
      <p className="eyebrow">{copy.kicker}</p>
      <p className="login-kicker">
        <span>{EVENT.university}</span>
        <span>{EVENT.center}</span>
      </p>
      <h1 className="login-title">
        <span className="sr-only">{EVENT.name}</span>
        <Fellowship className="login-script" tone="wine" />
      </h1>
      <p className="login-lead">{copy.lead}</p>

      {configured ? (
        <form onSubmit={submit} noValidate>
          <label htmlFor="dash-password" className="login-label">
            {copy.label}
          </label>
          <div className={`login-control${error ? ' has-error' : ''}`}>
            <Lock width={18} height={18} />
            <input
              id="dash-password"
              type={shown ? 'text' : 'password'}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'dash-password-err' : undefined}
              autoFocus
            />
            <button
              type="button"
              className="reveal-btn"
              onClick={() => setShown((v) => !v)}
              onMouseDown={(e) => e.preventDefault()}
              aria-label={shown ? 'Hide password' : 'Show password'}
              aria-pressed={shown}
            >
              {shown ? <EyeOff /> : <Eye />}
            </button>
          </div>
          {error && (
            <p className="login-error" id="dash-password-err" role="alert">
              <Alert width={16} height={16} />
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-gold login-btn" disabled={busy || !password}>
            {busy ? <span className="spinner" aria-hidden="true" /> : null}
            {busy ? 'Signing in…' : 'Sign in'}
            {!busy && <ArrowRight width={18} height={18} />}
          </button>
        </form>
      ) : (
        <p className="login-error">
          <Alert />
          <span>The dashboard is not set up yet. Add a DASHBOARD_PASSWORD environment variable in Vercel (Project → Settings → Environment Variables), then redeploy.</span>
        </p>
      )}
      <p className="login-back">
        <a href="/">← Back to the RSVP form</a>
      </p>
    </section>
  );
}
