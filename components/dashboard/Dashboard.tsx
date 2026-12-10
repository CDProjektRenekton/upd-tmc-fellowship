'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AFFILIATIONS, DIETARY, EVENT, isAttending } from '@/lib/config';
import { describeChanges, type EditKey } from '@/lib/edit';
import { SOURCES } from '@/lib/fields';
import {
  affiliationLabel,
  applyFilters,
  computeStats,
  describeFilters,
  dietarySummary,
  duplicateKey,
  EMPTY_FILTERS,
  filtersToParams,
  findDuplicates,
  formatDateTime,
  RANGE_LABELS,
  rsvpShort,
  type Filters,
  type RangeKey,
} from '@/lib/stats';
import type { Registration, SchemaStatus } from '@/lib/types';
import {
  Alert,
  Check,
  ChevronDown,
  Copy,
  Database,
  Download,
  Heart,
  ImageIcon,
  LogOut,
  Mail,
  Refresh,
  ScanQr,
  Search,
  Users,
  Utensils,
  X,
  External,
  Receipt,
  Send,
  Upload,
  Pencil,
} from '../Icons';
import { BarList, ColumnChart, Donut, pct, StatTile } from './Charts';
import { EditGuest } from './EditGuest';
import { EmailDialog, ImportDialog } from './ImportGuests';

interface Payload {
  records: Registration[];
  schema: SchemaStatus;
  email: boolean;
  fetchedAt: string;
}

const REFRESH_MS = 60_000;
const fmt = (n: number) => n.toLocaleString('en-PH');
const timeFmt = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' });

// ---------------------------------------------------------------- one guest

function GuestDrawer({
  r,
  duplicate,
  emailReady,
  onClose,
  onChanged,
}: {
  r: Registration;
  duplicate: boolean;
  emailReady: boolean;
  onClose: () => void;
  onChanged: (r: Partial<Registration> & { id: string }) => void;
}) {
  const [mail, setMail] = useState<{ busy: boolean; message: string; ok?: boolean }>({ busy: false, message: '' });
  const [desk, setDesk] = useState<{ busy: boolean; message: string }>({ busy: false, message: '' });
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState('');
  const yes = isAttending(r);

  const confirmDiscard = useCallback(() => !dirty || window.confirm('Discard your changes to this guest’s details?'), [dirty]);
  const stopEditing = useCallback(() => {
    if (!confirmDiscard()) return;
    setEditing(false);
    setDirty(false);
  }, [confirmDiscard]);
  const requestClose = useCallback(() => {
    if (editing && !confirmDiscard()) return;
    onClose();
  }, [editing, confirmDiscard, onClose]);

  useEffect(() => {
    // Escape leaves the edit form first, then closes the drawer.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (editing ? stopEditing() : onClose());
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, stopEditing, onClose]);

  function onSaved(record: Registration, changed: EditKey[]) {
    let note = changed.length ? `Saved: updated ${describeChanges(changed)}.` : 'Saved.';
    // The invitation already sent carries the old details (all but the contact number).
    if (r.emailedAt && changed.includes('email')) note += ` Their invitation went to the old address; Resend email below sends it to ${record.email}.`;
    else if (r.emailedAt && changed.some((k) => k !== 'contact')) note += ' The invitation they already have shows the old details; Resend email below sends an updated one.';
    onChanged(record);
    setEditing(false);
    setDirty(false);
    setSaved(note);
    setMail({ busy: false, message: '' });
  }

  async function resend() {
    setMail({ busy: true, message: '' });
    try {
      const res = await fetch('/api/email/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: r.id }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || 'The email could not be sent.');
      setMail({ busy: false, ok: true, message: `Sent to ${json.to}.` });
      if (json.emailedAt) onChanged({ id: r.id, emailedAt: json.emailedAt });
    } catch (e) {
      setMail({ busy: false, ok: false, message: e instanceof Error ? e.message : 'The email could not be sent.' });
    }
  }

  async function attendance(action: 'checkin' | 'undo') {
    setDesk({ busy: true, message: '' });
    try {
      const res = await fetch('/api/checkin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: r.id, action }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || 'Could not update attendance.');
      onChanged({ id: r.id, attended: json.record.attended, checkedInAt: json.record.checkedInAt });
      setDesk({ busy: false, message: '' });
    } catch (e) {
      setDesk({ busy: false, message: e instanceof Error ? e.message : 'Could not update attendance.' });
    }
  }

  const rows: [string, React.ReactNode][] = [
    ['Email', r.email ? <a href={`mailto:${r.email}`}>{r.email}</a> : '—'],
    ...(r.contact ? ([['Contact no.', <a key="c" href={`tel:${r.contact.replace(/\s+/g, '')}`}>{r.contact}</a>]] as [string, React.ReactNode][]) : []),
    ['Affiliation', affiliationLabel(r) || '—'],
    ['Graduation / batch', r.batch || '—'],
    ['Attending', rsvpShort(r)],
    ['Dietary', yes ? dietarySummary(r) || 'None' : '—'],
    ['Photos link', r.photosLink ? (
      <a href={r.photosLink} target="_blank" rel="noopener noreferrer" className="link-ext">
        Open link <External width={14} height={14} />
      </a>
    ) : '—'],
    ['Contribution', r.receipts.length ? `Receipt attached${r.receipts.length > 1 ? ` (${r.receipts.length})` : ''}` : '—'],
    [r.source === SOURCES.imported ? 'Imported' : 'Submitted', formatDateTime(r.submittedAt)],
    ['Invitation emailed', r.emailedAt ? formatDateTime(r.emailedAt) : r.source === SOURCES.imported ? 'Not yet' : '—'],
    ['Data privacy consent', r.consent || (r.source === SOURCES.imported ? '— (imported)' : '—')],
  ];

  return (
    <div className="drawer-wrap" role="presentation" onClick={requestClose}>
      <aside className={`drawer${editing ? ' is-editing' : ''}`} role="dialog" aria-modal="true" aria-labelledby="drawer-title" onClick={(e) => e.stopPropagation()}>
        <header className="drawer-head">
          <div>
            <p className="drawer-ref mono">{r.ref}</p>
            <h2 id="drawer-title">{r.name || '—'}</h2>
            <p className="drawer-badges">
              <span className={`badge ${yes ? 'badge-yes' : 'badge-no'}`}>{rsvpShort(r)}</span>
              {r.attended && (
                <span className="badge badge-in">
                  <Check width={12} height={12} /> Checked in {timeFmt.format(new Date(r.checkedInAt || Date.now()))}
                </span>
              )}
              {duplicate && <span className="badge badge-warn">Same email RSVP’d more than once</span>}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={requestClose} aria-label="Close">
            <X />
          </button>
        </header>

        {editing ? (
          <>
            <p className="drawer-tools">
              <span className="drawer-editing">
                <Pencil width={15} height={15} /> Editing details
              </span>
            </p>
            <EditGuest r={r} onSaved={onSaved} onCancel={stopEditing} onDirty={setDirty} />
          </>
        ) : (
          <>
            <div className="drawer-tools">
              <button
                type="button"
                className="dbtn"
                onClick={() => {
                  setSaved('');
                  setEditing(true);
                }}
              >
                <Pencil width={16} height={16} /> Edit details
              </button>
            </div>
            {saved && (
              <p className="note note-ok drawer-saved" role="status">
                {saved}
              </p>
            )}

            <dl className="drawer-list">
              {rows.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>

            {r.receipts.length > 0 && (
              <section className="drawer-actions">
                <h3>Contribution receipt</h3>
                <div className="receipts">
                  {r.receipts.map((x, i) => (
                    <a key={i} href={x.url} target="_blank" rel="noopener noreferrer" title={x.filename}>
                      {x.thumb || x.type.startsWith('image/') ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={x.thumb || x.url} alt={`Receipt ${i + 1}`} />
                      ) : (
                        <span className="receipt-file">
                          <Receipt width={20} height={20} /> {x.filename}
                        </span>
                      )}
                    </a>
                  ))}
                </div>
              </section>
            )}

            {r.memory && (
              <figure className="drawer-memory">
                <blockquote>“{r.memory}”</blockquote>
                <figcaption>TMC memory</figcaption>
              </figure>
            )}

            <section className="drawer-actions">
              <h3>Email</h3>
              <p className="muted">
                {yes ? 'The invitation with the QR code and calendar invite.' : 'The thank-you note for guests who can’t make it.'}
                {!emailReady && ' Email is not set up on this site yet (SMTP_USER / SMTP_PASS).'}
              </p>
              <div className="btn-row">
                <button type="button" className="dbtn dbtn-wine" disabled={mail.busy || !r.email || !emailReady} onClick={() => void resend()}>
                  {mail.busy ? <span className="spinner" /> : <Mail width={16} height={16} />}
                  {mail.busy ? 'Sending…' : 'Resend email'}
                </button>
                <a className="dbtn" href={`/api/email/preview?id=${r.id}`} target="_blank" rel="noopener noreferrer">
                  Preview email <External width={14} height={14} />
                </a>
              </div>
              {mail.message && <p className={`note ${mail.ok ? 'note-ok' : 'note-bad'}`}>{mail.message}</p>}

              <h3>At the door</h3>
              <div className="btn-row">
                {r.attended ? (
                  <button type="button" className="dbtn" disabled={desk.busy} onClick={() => void attendance('undo')}>
                    Undo check-in
                  </button>
                ) : (
                  <button type="button" className="dbtn dbtn-gold" disabled={desk.busy} onClick={() => void attendance('checkin')}>
                    <Check width={16} height={16} /> Check in now
                  </button>
                )}
                <button
                  type="button"
                  className="dbtn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(r.ref);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 2000);
                    } catch {
                      /* blocked */
                    }
                  }}
                >
                  {copied ? <Check width={16} height={16} /> : <Copy width={16} height={16} />}
                  {copied ? 'Copied' : 'Copy reference'}
                </button>
              </div>
              {desk.message && <p className="note note-bad">{desk.message}</p>}
            </section>
          </>
        )}
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------- memory wall

function MemoryWall({ rows }: { rows: Registration[] }) {
  const [all, setAll] = useState(false);
  const withMemory = rows.filter((r) => r.memory);
  const photos = rows.filter((r) => r.photosLink);
  if (!withMemory.length && !photos.length) return <p className="muted chart-empty">Memories and photo links will appear here as RSVPs come in.</p>;
  const shown = all ? withMemory : withMemory.slice(0, 9);
  return (
    <>
      <div className="memories">
        {shown.map((r) => (
          <figure key={r.id} className="memory">
            <blockquote>{r.memory}</blockquote>
            <figcaption>
              <b>{r.name}</b>
              <span>{[affiliationLabel(r), r.batch].filter(Boolean).join(' · ')}</span>
              {r.photosLink && (
                <a href={r.photosLink} target="_blank" rel="noopener noreferrer">
                  <ImageIcon width={14} height={14} /> Photos
                </a>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
      {withMemory.length > 9 && (
        <button type="button" className="dbtn more-btn" onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer' : `Show all ${fmt(withMemory.length)} memories`}
        </button>
      )}
      {photos.length > 0 && (
        <details className="photo-links">
          <summary>
            <ImageIcon width={16} height={16} /> {fmt(photos.length)} photo {photos.length === 1 ? 'link' : 'links'} for the slideshow
            <ChevronDown width={16} height={16} />
          </summary>
          <ul>
            {photos.map((r) => (
              <li key={r.id}>
                <span>{r.name}</span>
                <a href={r.photosLink} target="_blank" rel="noopener noreferrer">
                  {r.photosLink.replace(/^https?:\/\//, '').slice(0, 60)}
                  {r.photosLink.replace(/^https?:\/\//, '').length > 60 ? '…' : ''}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

// ---------------------------------------------------------------- dashboard

export default function Dashboard() {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [setup, setSetup] = useState<{ busy: boolean; message: string; ok?: boolean }>({ busy: false, message: '' });
  const [openId, setOpenId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [limit, setLimit] = useState(50);
  const [dialog, setDialog] = useState<'import' | 'email' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/responses', { cache: 'no-store' });
      if (res.status === 401) return window.location.reload();
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Could not load the RSVPs.');
      setPayload(json as Payload);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the RSVPs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible' && !openId && !dialog) void load();
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [load, openId, dialog]);

  const records = useMemo(() => payload?.records ?? [], [payload]);
  const filtered = useMemo(() => applyFilters(records, filters), [records, filters]);
  const stats = useMemo(() => computeStats(filtered), [filtered]);
  const dupKeys = useMemo(() => findDuplicates(records), [records]);
  const open = openId ? records.find((r) => r.id === openId) : undefined;
  // Imported guests get their invitation only when an organizer sends it.
  const notEmailed = useMemo(() => records.filter((r) => r.source === SOURCES.imported && !r.emailedAt && r.email), [records]);
  const contributions = useMemo(() => filtered.filter((r) => r.receipts.length).length, [filtered]);

  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setLimit(50);
    setFilters((f) => ({ ...f, [key]: value }));
  };
  const toggle = <K extends 'affiliation' | 'dietary'>(key: K, value: string) => setFilter(key, (filters[key] === value ? '' : value) as Filters[K]);
  const hasFilters = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  const exportHref = (format: string) => {
    const p = filtersToParams(filters);
    p.set('format', format);
    return `/api/export?${p}`;
  };

  async function runSetup() {
    setSetup({ busy: true, message: '' });
    try {
      const res = await fetch('/api/admin/setup', { method: 'POST' });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.message || 'Setup failed.');
      const r = json.report as { createdFields: string[]; tableName: string; createdTable: boolean };
      setSetup({
        busy: false,
        ok: true,
        message: r.createdTable ? `Created the “${r.tableName}” table in Airtable.` : r.createdFields.length ? `Added ${r.createdFields.length} columns to “${r.tableName}”.` : 'Everything is already set up.',
      });
      void load();
    } catch (e) {
      setSetup({ busy: false, ok: false, message: e instanceof Error ? e.message : 'Setup failed.' });
    }
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.reload();
  }

  function patch(change: Partial<Registration> & { id: string }) {
    setPayload((p) => (p ? { ...p, records: p.records.map((r) => (r.id === change.id ? { ...r, ...change } : r)) } : p));
  }

  const schemaMissing = payload && !payload.schema.ok && payload.schema.missing.length > 0;

  return (
    <div className="dash">
      <header className="dash-head">
        <div className="dash-brand">
          <div className="dash-seals">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/up-seal.png" alt="University of the Philippines" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/tmc-logo.png" alt="UP Technology Management Center" />
          </div>
          <div>
            <p className="dash-kicker">RSVP dashboard</p>
            <h1>{EVENT.name}</h1>
            <p className="dash-when">
              {EVENT.weekday}, {EVENT.dateEn} · {EVENT.time} · {EVENT.venue}
            </p>
          </div>
        </div>
        <nav className="dash-actions">
          <button type="button" className="hbtn" onClick={() => setDialog('import')}>
            <Upload width={18} height={18} /> Import guests
          </button>
          <a className="hbtn" href="/checkin">
            <ScanQr width={18} height={18} /> Check-in desk
          </a>
          <a className="hbtn" href="/" target="_blank" rel="noopener noreferrer">
            RSVP form <External width={14} height={14} />
          </a>
          <div className="export">
            <button type="button" className="hbtn hbtn-gold" onClick={() => setExportOpen((v) => !v)} aria-expanded={exportOpen}>
              <Download width={18} height={18} /> Export <ChevronDown width={16} height={16} />
            </button>
            {exportOpen && (
              <div className="export-menu" onMouseLeave={() => setExportOpen(false)}>
                <p>{describeFilters(filters)}</p>
                <a href={exportHref('xlsx')}>
                  <b>Excel workbook</b>
                  <small>Summary, RSVPs, attendance sheet, catering, memories</small>
                </a>
                <a href={exportHref('csv')}>
                  <b>All answers (CSV)</b>
                  <small>One row per RSVP</small>
                </a>
                <a href={exportHref('attendance-csv')}>
                  <b>Attendance sheet (CSV)</b>
                  <small>Attending guests A–Z, with a signature column</small>
                </a>
                <a href={exportHref('catering-csv')}>
                  <b>Catering list (CSV)</b>
                  <small>Dietary restrictions and allergies</small>
                </a>
                <a href={exportHref('memories-csv')}>
                  <b>Memories &amp; photos (CSV)</b>
                  <small>For the slideshow team</small>
                </a>
                <hr />
                <a href="/api/email/preview" target="_blank" rel="noopener noreferrer">
                  <b>Preview the invitation email</b>
                </a>
                <a href="/api/email/preview?rsvp=no" target="_blank" rel="noopener noreferrer">
                  <b>Preview the “can’t make it” email</b>
                </a>
              </div>
            )}
          </div>
          <button type="button" className="hbtn" onClick={() => void load()} disabled={loading} aria-label="Refresh">
            <Refresh width={18} height={18} className={loading ? 'spin' : undefined} />
          </button>
          <button type="button" className="hbtn" onClick={() => void logout()} aria-label="Sign out">
            <LogOut width={18} height={18} />
          </button>
        </nav>
      </header>

      <main className="dash-main">
        {error && (
          <p className="dbanner dbanner-bad" role="alert">
            <Alert /> <span>{error}</span>
          </p>
        )}
        {schemaMissing && (
          <div className="dbanner dbanner-warn">
            <Database />
            <div>
              <b>{payload.schema.tableName ? `The “${payload.schema.tableName}” table is missing some columns.` : 'The RSVP table hasn’t been created in Airtable yet.'}</b>
              <span>
                It is made automatically with the first RSVP, or you can create it now.
                {payload.schema.missing.length <= 6 && ` Missing: ${payload.schema.missing.join(', ')}.`}
              </span>
              {setup.message && <span className={setup.ok ? 'ok' : 'bad'}>{setup.message}</span>}
            </div>
            <button type="button" className="dbtn dbtn-wine" onClick={() => void runSetup()} disabled={setup.busy}>
              {setup.busy ? 'Creating…' : 'Create fields now'}
            </button>
          </div>
        )}
        {payload && !payload.email && (
          <p className="dbanner dbanner-info">
            <Mail />
            <span>
              Confirmation emails are off: add <code>SMTP_USER</code> and <code>SMTP_PASS</code> (a Gmail App password) in Vercel to email each guest their invitation and QR code.
            </span>
          </p>
        )}

        {payload && payload.email && notEmailed.length > 0 && (
          <div className="dbanner dbanner-warn">
            <Mail />
            <div>
              <b>
                {notEmailed.length === 1 ? '1 imported guest hasn’t' : `${fmt(notEmailed.length)} imported guests haven’t`} been emailed their invitation yet.
              </b>
              <span>They&rsquo;re registered and their QR codes work at the door; send the invitation email when you&rsquo;re ready.</span>
            </div>
            <button type="button" className="dbtn dbtn-wine" onClick={() => setDialog('email')}>
              <Send width={16} height={16} /> Email invitations
            </button>
          </div>
        )}

        {/* filters */}
        <section className="filters" aria-label="Filters">
          <span className="search">
            <Search width={16} height={16} />
            <input type="search" placeholder="Search names, emails, memories, batch…" value={filters.q} onChange={(e) => setFilter('q', e.target.value)} />
          </span>
          <div className="seg" role="group" aria-label="RSVP">
            {(
              [
                ['', 'All'],
                ['yes', 'Attending'],
                ['no', 'Can’t make it'],
              ] as const
            ).map(([v, l]) => (
              <button key={l} type="button" aria-pressed={filters.rsvp === v} onClick={() => setFilter('rsvp', v)}>
                {l}
              </button>
            ))}
          </div>
          <select value={filters.affiliation} onChange={(e) => setFilter('affiliation', e.target.value)} aria-label="Affiliation">
            <option value="">Any affiliation</option>
            {AFFILIATIONS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
          <select value={filters.dietary} onChange={(e) => setFilter('dietary', e.target.value)} aria-label="Dietary">
            <option value="">Any diet</option>
            <option value="*">With dietary needs</option>
            {DIETARY.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <select value={filters.attended} onChange={(e) => setFilter('attended', e.target.value as Filters['attended'])} aria-label="Checked in">
            <option value="">Checked in or not</option>
            <option value="yes">Checked in</option>
            <option value="no">Not checked in</option>
          </select>
          <select value={filters.range} onChange={(e) => setFilter('range', e.target.value as RangeKey)} aria-label="When">
            {Object.entries(RANGE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          {hasFilters && (
            <button type="button" className="clear" onClick={() => setFilters(EMPTY_FILTERS)}>
              Clear filters
            </button>
          )}
        </section>

        {!payload && loading ? (
          <p className="loading">
            <span className="spinner" /> Loading RSVPs…
          </p>
        ) : (
          <>
            <section className="tiles">
              <StatTile tone="wine" label="RSVPs" value={stats.total} icon={<Users />} sub={hasFilters ? `of ${fmt(records.length)} in all` : `${fmt(stats.today)} today`} />
              <StatTile tone="gold" label="Attending" value={stats.attending} icon={<Check />} sub={`${pct(stats.attending, stats.total)}% of RSVPs`} />
              <StatTile label="Can’t make it" value={stats.declined} icon={<Heart />} sub={`${pct(stats.declined, stats.total)}% of RSVPs`} />
              <StatTile
                label="Checked in"
                value={stats.attended}
                icon={<ScanQr />}
                ring={pct(stats.attended, stats.attending)}
                sub={`of ${fmt(stats.attending)} attending`}
              />
              <StatTile label="Dietary needs" value={stats.dietaryNeeds} icon={<Utensils />} sub="attending guests" />
              <StatTile label="Memories" value={stats.memories} icon={<ImageIcon />} sub={`${fmt(stats.photoLinks)} photo ${stats.photoLinks === 1 ? 'link' : 'links'}`} />
              <StatTile label="Contributions" value={contributions} icon={<Receipt />} sub="receipts attached" />
            </section>

            <section className="grid">
              <article className="panel">
                <header>
                  <h2>Attendance</h2>
                  <p>Question 8</p>
                </header>
                <Donut
                  center={`${pct(stats.attending, stats.total)}%`}
                  sub="attending"
                  parts={[
                    { label: 'Yes, I will be attending', count: stats.attending, color: '#7a1424' },
                    { label: 'No, I cannot make it', count: stats.declined, color: '#d4a62a' },
                  ]}
                />
              </article>
              <article className="panel">
                <header>
                  <h2>Affiliation</h2>
                  <p>Check all that apply · click to filter</p>
                </header>
                <BarList
                  items={stats.byAffiliation.map((a) => ({ label: a.label, count: a.count, secondary: a.attending }))}
                  total={stats.total}
                  active={filters.affiliation}
                  onPick={(l) => toggle('affiliation', l)}
                  secondary
                  secondaryLabel="attending"
                />
              </article>
              <article className="panel">
                <header>
                  <h2>Dietary needs</h2>
                  <p>Attending guests · for the caterer</p>
                </header>
                <BarList items={stats.byDietary.filter((d) => d.count > 0)} total={stats.attending} active={filters.dietary} onPick={(l) => toggle('dietary', l)} empty="No attending guests yet." />
                {stats.dietaryOthers.length > 0 && (
                  <ul className="notes-list">
                    {stats.dietaryOthers.slice(0, 6).map((o, i) => (
                      <li key={i}>“{o}”</li>
                    ))}
                    {stats.dietaryOthers.length > 6 && <li className="muted">+{stats.dietaryOthers.length - 6} more in the catering export</li>}
                  </ul>
                )}
              </article>
              <article className="panel panel-wide">
                <header>
                  <h2>RSVPs per day</h2>
                  <p>Philippine time</p>
                </header>
                <ColumnChart days={stats.daily} />
              </article>
              <article className="panel">
                <header>
                  <h2>Students &amp; alumni by year</h2>
                  <p>From question 7</p>
                </header>
                <BarList items={stats.byBatch.slice(-10).reverse()} total={stats.byBatch.reduce((a, b) => a + b.count, 0)} empty="No batch years yet." />
              </article>
            </section>

            <section className="panel">
              <header>
                <h2>Memory wall</h2>
                <p>Questions 12 &amp; 13 · stories and photos for the slideshow</p>
              </header>
              <MemoryWall rows={filtered} />
            </section>

            <section className="panel table-panel">
              <header>
                <h2>Guest list</h2>
                <p>
                  {fmt(filtered.length)} {filtered.length === 1 ? 'RSVP' : 'RSVPs'} · {describeFilters(filters)} · click a name for details
                </p>
              </header>
              {filtered.length === 0 ? (
                <p className="muted chart-empty">{records.length ? 'No RSVPs match these filters.' : 'No RSVPs yet — they will appear here as soon as someone responds.'}</p>
              ) : (
                <div className="table-scroll">
                  <table className="guests">
                    <thead>
                      <tr>
                        <th>Guest</th>
                        <th>Affiliation</th>
                        <th>RSVP</th>
                        <th>Dietary</th>
                        <th>Reference</th>
                        <th>Submitted</th>
                        <th>Door</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.slice(0, limit).map((r) => (
                        <tr key={r.id} onClick={() => setOpenId(r.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpenId(r.id)}>
                          <td>
                            <b>{r.name || '—'}</b>
                            {r.source === SOURCES.imported && <span className="tag">Imported</span>}
                            <span className="cell-sub">
                              {r.email}
                              {dupKeys.has(duplicateKey(r)) && <em className="dup"> · repeat</em>}
                            </span>
                          </td>
                          <td>
                            {affiliationLabel(r) || '—'}
                            {r.batch && <span className="cell-sub">{r.batch}</span>}
                          </td>
                          <td>
                            <span className={`badge ${isAttending(r) ? 'badge-yes' : 'badge-no'}`}>{rsvpShort(r)}</span>
                            {r.receipts.length > 0 && (
                              <span className="badge badge-receipt">
                                <Receipt width={12} height={12} /> Receipt
                              </span>
                            )}
                          </td>
                          <td className="cell-diet">{isAttending(r) ? dietarySummary(r) || <span className="muted">None</span> : <span className="muted">—</span>}</td>
                          <td className="mono">{r.ref}</td>
                          <td className="nowrap">{formatDateTime(r.submittedAt)}</td>
                          <td>
                            {r.attended ? (
                              <span className="badge badge-in">
                                <Check width={12} height={12} /> {r.checkedInAt ? timeFmt.format(new Date(r.checkedInAt)) : 'In'}
                              </span>
                            ) : (
                              <span className="muted">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {filtered.length > limit && (
                <button type="button" className="dbtn more-btn" onClick={() => setLimit((l) => l + 100)}>
                  Show more ({fmt(filtered.length - limit)} left)
                </button>
              )}
            </section>
            {payload && <p className="fetched">Updated {formatDateTime(payload.fetchedAt)} · refreshes every minute</p>}
          </>
        )}
      </main>

      {dialog === 'import' && (
        <ImportDialog
          emailReady={Boolean(payload?.email)}
          onClose={() => setDialog(null)}
          onImported={() => void load()}
          onSent={(id, emailedAt) => patch({ id, emailedAt })}
        />
      )}
      {dialog === 'email' && (
        <EmailDialog
          targets={notEmailed.map((r) => ({ id: r.id, name: r.name, email: r.email }))}
          emailReady={Boolean(payload?.email)}
          onClose={() => setDialog(null)}
          onSent={(id, emailedAt) => patch({ id, emailedAt })}
        />
      )}
      {open && (
        <GuestDrawer
          r={open}
          duplicate={dupKeys.has(duplicateKey(open))}
          emailReady={Boolean(payload?.email)}
          onClose={() => setOpenId(null)}
          onChanged={patch}
        />
      )}
    </div>
  );
}
