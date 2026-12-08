'use client';

import { useEffect, useRef, useState } from 'react';
import { AFFILIATIONS } from '@/lib/config';
import { Alert, Check, Download, Mail, Send, Upload, X } from '../Icons';

// ---------------------------------------------------------------- types

interface PreviewRow {
  line: number;
  name: string;
  firstName: string;
  middleInitial: string;
  lastName: string;
  email: string;
  contact: string;
  batch: string;
  affiliations: string[];
  attending: boolean;
  status: 'new' | 'existing' | 'repeat';
  existingRef: string;
}

interface Preview {
  file: string;
  sheet: string;
  columns: Record<string, string>;
  rows: PreviewRow[];
  problems: { line: number; name: string; email: string; problem: string }[];
}

export interface InviteTarget {
  id: string;
  name: string;
  email: string;
}

interface Created extends InviteTarget {
  ref: string;
  attending: boolean;
}

const fmt = (n: number) => n.toLocaleString('en-PH');
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

const FIELD_LABELS: Record<string, string> = {
  name: 'Name',
  firstName: 'First name',
  middleInitial: 'Middle initial',
  lastName: 'Last name',
  email: 'Email',
  contact: 'Contact no.',
  batch: 'Batch',
  affiliation: 'Affiliation',
  attending: 'Attending',
};

const TEMPLATE = 'Name,Email,Contact No.,Batch,Affiliation\r\nJuan A. Dela Cruz,juan.delacruz@up.edu.ph,0917 123 4567,Batch 2024 (1st Sem),Alumni\r\n';

// ---------------------------------------------------------------- the modal shell

function Modal({ title, kicker, onClose, locked, children }: { title: string; kicker: string; onClose: () => void; locked?: boolean; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !locked && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, locked]);
  return (
    <div className="modal-wrap" role="presentation" onClick={() => !locked && onClose()}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div>
            <p className="modal-kicker">{kicker}</p>
            <h2 id="modal-title">{title}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} disabled={locked} aria-label="Close">
            <X />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- emailing invitations

type SendState = {
  running: boolean;
  finished: boolean;
  done: number;
  sent: number;
  skipped: number;
  failed: { name: string; email: string; message: string }[];
  stopped?: string;
};

/**
 * Sends each guest's invitation (QR code and calendar invite) one at a time through the same
 * endpoint as "Resend email", so every send is its own short request and the progress is live.
 * Guests already emailed are skipped, so starting again never doubles up.
 */
export function EmailInvites({
  targets,
  emailReady,
  onSent,
  onRunning,
}: {
  targets: InviteTarget[];
  emailReady: boolean;
  onSent: (id: string, emailedAt: string) => void;
  onRunning?: (running: boolean) => void;
}) {
  const [s, setS] = useState<SendState>({ running: false, finished: false, done: 0, sent: 0, skipped: 0, failed: [] });
  const [confirm, setConfirm] = useState(false);
  const stop = useRef(false);

  async function run() {
    stop.current = false;
    onRunning?.(true);
    const next: SendState = { running: true, finished: false, done: 0, sent: 0, skipped: 0, failed: [] };
    setS({ ...next });
    for (const t of targets) {
      if (stop.current) {
        next.stopped = 'Stopped. Start again to email the rest — anyone already emailed is skipped.';
        break;
      }
      try {
        const res = await fetch('/api/email/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: t.id, onlyIfNotSent: true }),
        });
        const json = await res.json().catch(() => ({}));
        if (res.status === 401) {
          next.stopped = 'You were signed out. Sign in again and press “Email invitations” to finish.';
          break;
        }
        if (!res.ok) {
          next.failed.push({ name: t.name, email: t.email, message: json.message || 'Could not send.' });
          // No point carrying on when the mail account itself is the problem.
          if (res.status === 503 || /sending limit|rejected the sign-in|could not reach/i.test(json.message ?? '')) {
            next.stopped = json.message;
            break;
          }
        } else if (json.skipped) next.skipped++;
        else {
          next.sent++;
          onSent(t.id, json.emailedAt || new Date().toISOString());
        }
      } catch {
        next.failed.push({ name: t.name, email: t.email, message: 'No connection.' });
      }
      next.done++;
      setS({ ...next, failed: [...next.failed] });
      await pause(300);
    }
    setS({ ...next, running: false, finished: true, failed: [...next.failed] });
    onRunning?.(false);
  }

  if (!emailReady) {
    return (
      <p className="note note-bad">
        Email is not set up on this site (SMTP_USER / SMTP_PASS), so invitations can&rsquo;t be sent from here yet.
      </p>
    );
  }

  const pct = targets.length ? Math.round((s.done / targets.length) * 100) : 0;
  return (
    <div className="invites">
      {!s.running && !s.finished && !confirm && (
        <div className="btn-row">
          <button type="button" className="dbtn dbtn-wine" onClick={() => setConfirm(true)} disabled={!targets.length}>
            <Send width={16} height={16} /> Email {plural(targets.length, 'invitation')}
          </button>
        </div>
      )}
      {confirm && !s.running && !s.finished && (
        <div className="confirm-box" role="alertdialog" aria-labelledby="confirm-text">
          <p id="confirm-text">
            <b>Send now?</b> {plural(targets.length, 'guest')} will each get their invitation email with their QR code and calendar invite. This can&rsquo;t be undone.
          </p>
          <div className="btn-row">
            <button type="button" className="dbtn dbtn-wine" onClick={() => void run()}>
              <Send width={16} height={16} /> Yes, send {plural(targets.length, 'email')}
            </button>
            <button type="button" className="dbtn" onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {(s.running || s.finished) && (
        <div className="progress" aria-live="polite">
          <div className="progress-top">
            <b>{s.running ? `Sending ${fmt(Math.min(s.done + 1, targets.length))} of ${fmt(targets.length)}…` : 'Finished'}</b>
            <span>{pct}%</span>
          </div>
          <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={targets.length} aria-valuenow={s.done}>
            <i style={{ width: `${pct}%` }} />
          </div>
          <p className="progress-counts">
            <span className="ok">
              <Check width={14} height={14} /> {plural(s.sent, 'sent', 'sent')}
            </span>
            {s.skipped > 0 && <span>{fmt(s.skipped)} already emailed</span>}
            {s.failed.length > 0 && <span className="bad">{fmt(s.failed.length)} failed</span>}
          </p>
          {s.running && (
            <button type="button" className="dbtn" onClick={() => (stop.current = true)}>
              Stop
            </button>
          )}
          {s.stopped && <p className="note note-bad">{s.stopped}</p>}
          {s.failed.length > 0 && (
            <ul className="fail-list">
              {s.failed.map((f, i) => (
                <li key={i}>
                  <b>{f.name}</b> <span className="muted">{f.email}</span> — {f.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** Banner action: email everyone imported who hasn't had their invitation yet. */
export function EmailDialog({
  targets,
  emailReady,
  onClose,
  onSent,
}: {
  targets: InviteTarget[];
  emailReady: boolean;
  onClose: () => void;
  onSent: (id: string, emailedAt: string) => void;
}) {
  const [running, setRunning] = useState(false);
  // Freeze the list when the dialog opens, so it doesn't shrink as each guest is emailed.
  const [list] = useState(targets);
  return (
    <Modal kicker="Imported guests" title="Email their invitations" onClose={onClose} locked={running}>
      <p className="modal-lead">
        {plural(list.length, 'guest')} {list.length === 1 ? 'was' : 'were'} imported but {list.length === 1 ? 'hasn’t' : 'haven’t'} been emailed yet. Each gets the same
        invitation email as a form RSVP: their QR code for the door and a calendar invite.
      </p>
      <ul className="target-list">
        {list.slice(0, 200).map((t) => (
          <li key={t.id}>
            <b>{t.name}</b>
            <span>{t.email}</span>
          </li>
        ))}
      </ul>
      <EmailInvites targets={list} emailReady={emailReady} onSent={onSent} onRunning={setRunning} />
    </Modal>
  );
}

// ---------------------------------------------------------------- importing

const STATUS: Record<PreviewRow['status'], { label: string; cls: string }> = {
  new: { label: 'New', cls: 'badge-yes' },
  existing: { label: 'Already registered', cls: 'badge-no' },
  repeat: { label: 'Listed twice', cls: 'badge-warn' },
};

export function ImportDialog({
  emailReady,
  onClose,
  onImported,
  onSent,
}: {
  emailReady: boolean;
  onClose: () => void;
  onImported: () => void;
  onSent: (id: string, emailedAt: string) => void;
}) {
  const [stage, setStage] = useState<'pick' | 'preview' | 'done'>('pick');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [affiliation, setAffiliation] = useState('');
  const [result, setResult] = useState<{ created: Created[]; skipped: { line: number; name: string; email: string; reason: string }[] } | null>(null);
  const [sending, setSending] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function read(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/import/preview', { method: 'POST', body: form });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) return window.location.reload();
      if (!res.ok) throw new Error(json.message || 'That file could not be read.');
      setPreview(json as Preview);
      setStage('preview');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That file could not be read.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  const fresh = preview?.rows.filter((r) => r.status === 'new') ?? [];
  const existing = preview?.rows.filter((r) => r.status === 'existing') ?? [];
  const repeats = preview?.rows.filter((r) => r.status === 'repeat') ?? [];
  const noAffiliation = fresh.filter((r) => !r.affiliations.length).length;

  async function commit() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/import/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: fresh, affiliation }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) return window.location.reload();
      if (!res.ok) throw new Error(`${json.message || 'The import could not be finished.'} Some guests may already be saved — import the same file again and anyone already saved is skipped.`);
      setResult({ created: json.created, skipped: json.skipped });
      setStage('done');
      onImported();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The import could not be finished.');
      onImported();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal kicker="Bulk registration" title="Import guests" onClose={onClose} locked={busy || sending}>
      {stage === 'pick' && (
        <>
          <p className="modal-lead">
            Upload an Excel (.xlsx) or CSV file with a <b>Name</b> and an <b>Email</b> column. <b>Contact No.</b>, <b>Batch</b>, <b>Affiliation</b> and <b>Attending</b> are
            picked up too when the sheet has them. You&rsquo;ll see every row before anything is saved.
          </p>
          <label
            className={`file-drop${over ? ' is-over' : ''}${busy ? ' is-busy' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              void read(e.dataTransfer.files[0]);
            }}
          >
            <input ref={input} type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => void read(e.target.files?.[0])} />
            {busy ? <span className="spinner" aria-hidden="true" /> : <Upload width={28} height={28} />}
            <b>{busy ? 'Reading the sheet…' : 'Choose a file or drop it here'}</b>
            <small>.xlsx or .csv · up to 1,000 guests</small>
          </label>
          <a className="template-link" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="TMC-Fellowship-guest-import-template.csv">
            <Download width={15} height={15} /> Download a template (CSV)
          </a>
        </>
      )}

      {stage === 'preview' && preview && (
        <>
          <p className="modal-lead">
            <b>{preview.file}</b>
            {preview.sheet !== preview.file && <> · sheet “{preview.sheet}”</>} · columns used:{' '}
            {Object.entries(preview.columns)
              .map(([k, h]) => `${h} → ${FIELD_LABELS[k] ?? k}`)
              .join(', ')}
          </p>
          <div className="import-chips">
            <span className="chip-ok">
              <Check width={14} height={14} /> {plural(fresh.length, 'new guest')}
            </span>
            {existing.length > 0 && <span>{fmt(existing.length)} already registered · skipped</span>}
            {repeats.length > 0 && <span>{fmt(repeats.length)} listed twice · skipped</span>}
            {preview.problems.length > 0 && <span className="chip-bad">{plural(preview.problems.length, 'row')} can&rsquo;t be imported</span>}
          </div>

          {noAffiliation > 0 && (
            <label className="import-option">
              <span>
                Affiliation for the {plural(noAffiliation, 'guest')} without one
                <small>The sheet doesn&rsquo;t say; you can also leave it blank.</small>
              </span>
              <select value={affiliation} onChange={(e) => setAffiliation(e.target.value)}>
                <option value="">Leave blank</option>
                {AFFILIATIONS.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
          )}

          <div className="import-table">
            <table>
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Guest</th>
                  <th>Email</th>
                  <th>Contact</th>
                  <th>Batch</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r) => (
                  <tr key={r.line} className={r.status === 'new' ? '' : 'is-skip'}>
                    <td className="muted">{r.line}</td>
                    <td>
                      <b>{r.name}</b>
                      <span className="cell-sub">
                        {[r.firstName, r.middleInitial && `${r.middleInitial}.`, r.lastName].filter(Boolean).join(' · ')}
                        {!r.attending && ' · can’t make it'}
                      </span>
                    </td>
                    <td>{r.email}</td>
                    <td className="nowrap">{r.contact || <span className="muted">—</span>}</td>
                    <td>{r.batch || <span className="muted">—</span>}</td>
                    <td>
                      <span className={`badge ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
                      {r.existingRef && <span className="cell-sub mono">{r.existingRef}</span>}
                    </td>
                  </tr>
                ))}
                {preview.problems.map((p) => (
                  <tr key={`p${p.line}`} className="is-skip">
                    <td className="muted">{p.line}</td>
                    <td>
                      <b>{p.name || '—'}</b>
                    </td>
                    <td>{p.email || '—'}</td>
                    <td />
                    <td />
                    <td>
                      <span className="badge badge-warn">{p.problem}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="muted import-note">
            Each new guest gets a reference number and a QR code for the door, and is marked <b>attending</b>
            {fresh.some((r) => !r.attending) && ' (unless the sheet says otherwise)'}. No emails are sent yet &mdash; you choose that next.
          </p>
          {error && (
            <p className="note note-bad">
              <Alert width={15} height={15} /> {error}
            </p>
          )}
          <div className="btn-row modal-actions">
            <button type="button" className="dbtn dbtn-wine" onClick={() => void commit()} disabled={busy || !fresh.length}>
              {busy ? <span className="spinner" /> : <Upload width={16} height={16} />}
              {busy ? 'Importing…' : fresh.length ? `Import ${plural(fresh.length, 'guest')}` : 'Nothing new to import'}
            </button>
            <button
              type="button"
              className="dbtn"
              disabled={busy}
              onClick={() => {
                setPreview(null);
                setStage('pick');
                setError('');
              }}
            >
              Choose another file
            </button>
          </div>
        </>
      )}

      {stage === 'done' && result && (
        <>
          <div className="import-done">
            <span className="import-done-icon" aria-hidden="true">
              <Check width={22} height={22} />
            </span>
            <div>
              <b>
                {plural(result.created.length, 'guest')} imported{result.skipped.length > 0 && `, ${fmt(result.skipped.length)} skipped`}.
              </b>
              <span>They&rsquo;re in the guest list with their reference numbers, and the check-in desk can scan their QR codes.</span>
            </div>
          </div>
          {result.skipped.length > 0 && (
            <ul className="fail-list">
              {result.skipped.map((s, i) => (
                <li key={i}>
                  Row {s.line}: <b>{s.name}</b> <span className="muted">{s.email}</span> — {s.reason}
                </li>
              ))}
            </ul>
          )}
          {result.created.length > 0 && (
            <section className="import-email">
              <h3>
                <Mail width={18} height={18} /> Email their invitations?
              </h3>
              <p className="muted">
                Each guest gets the invitation email with their QR code and a calendar invite. You can also do this later from the dashboard.
              </p>
              <EmailInvites targets={result.created} emailReady={emailReady} onSent={onSent} onRunning={setSending} />
            </section>
          )}
          <div className="btn-row modal-actions">
            <button type="button" className="dbtn" onClick={onClose} disabled={sending}>
              Done
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
