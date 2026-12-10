'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AFFILIATIONS, DIETARY, PREFIXES } from '@/lib/config';
import { changedKeys, editFrom, normalizeEdit, validateEdit, type EditKey, type GuestEdit } from '@/lib/edit';
import type { FieldErrors, Registration } from '@/lib/types';
import { Check } from '../Icons';

function Field({
  id,
  label,
  error,
  hint,
  wide,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`efield${wide ? ' efield-wide' : ''}${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <small className="efield-error" id={`${id}-error`}>
          {error}
        </small>
      ) : (
        hint && <small>{hint}</small>
      )}
    </div>
  );
}

/** Ticks one choice; "None" for dietary needs can't sit with the others. */
function toggled(list: string[], value: string, exclusive?: string) {
  if (list.includes(value)) return list.filter((v) => v !== value);
  if (exclusive && value === exclusive) return [value];
  return [...list.filter((v) => v !== exclusive), value];
}

/**
 * The guest's details as an editable form, inside their drawer. Only the details that changed are
 * sent; the server applies them to the record as it is in Airtable now.
 */
export function EditGuest({
  r,
  onSaved,
  onCancel,
  onDirty,
}: {
  r: Registration;
  onSaved: (record: Registration, changed: EditKey[]) => void;
  onCancel: () => void;
  onDirty: (dirty: boolean) => void;
}) {
  const start = useMemo(() => normalizeEdit(editFrom(r)), [r]);
  const [d, setD] = useState<GuestEdit>(() => editFrom(r));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const formRef = useRef<HTMLFormElement>(null);

  const changed = useMemo(() => changedKeys(start, normalizeEdit(d)), [start, d]);
  const dirty = changed.length > 0;
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>('#edit-firstName')?.focus();
  }, []);

  function set<K extends keyof GuestEdit>(key: K, value: GuestEdit[K]) {
    setD((prev) => ({ ...prev, [key]: value }));
    setMessage('');
    if (errors[key]) setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)));
  }

  /** id, value, onChange and error wiring for one text box, select or text area. */
  const bind = (key: keyof GuestEdit) => ({
    id: `edit-${key}`,
    value: d[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(key, e.target.value as never),
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': errors[key] ? `edit-${key}-error` : undefined,
  });

  function showErrors(errs: FieldErrors) {
    setErrors(errs);
    window.requestAnimationFrame(() => {
      const first = formRef.current?.querySelector<HTMLElement>('.has-error input, .has-error select, .has-error textarea');
      first?.focus();
      first?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const next = normalizeEdit(d);
    const errs = validateEdit(next);
    if (Object.keys(errs).length) return showErrors(errs);
    if (!changed.length) return onCancel();
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/registration', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: r.id,
          changes: Object.fromEntries(changed.map((k) => [k, next[k]])),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) throw new Error('Your sign-in has expired. Copy your changes, reload the page and sign in again.');
      if (!res.ok) {
        if (json.errors) showErrors(json.errors);
        throw new Error(json.message || 'The changes could not be saved.');
      }
      onSaved(json.record as Registration, (json.changed ?? []) as EditKey[]);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'The changes could not be saved.');
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} className="edit-form" onSubmit={save} noValidate>
      <h3>Name</h3>
      <div className="edit-grid">
        <Field id="edit-prefix" label="Prefix" error={errors.prefix}>
          <select {...bind('prefix')}>
            <option value="">None</option>
            {PREFIXES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </Field>
        {d.prefix === 'Other' ? (
          <Field id="edit-prefixOther" label="Prefix (other)" error={errors.prefixOther}>
            <input {...bind('prefixOther')} maxLength={30} placeholder="e.g. Hon." />
          </Field>
        ) : (
          <span className="edit-spacer" aria-hidden="true" />
        )}
        <Field id="edit-firstName" label="First name" error={errors.firstName} wide>
          <input {...bind('firstName')} autoComplete="off" maxLength={121} />
        </Field>
        <Field id="edit-middleInitial" label="Middle initial" error={errors.middleInitial}>
          <input {...bind('middleInitial')} autoComplete="off" maxLength={10} />
        </Field>
        <Field id="edit-lastName" label="Last name" error={errors.lastName}>
          <input {...bind('lastName')} autoComplete="off" maxLength={121} />
        </Field>
      </div>

      <h3>Contact</h3>
      <div className="edit-grid">
        <Field id="edit-email" label="Email address" error={errors.email} hint="Where the invitation and its QR code are sent." wide>
          <input {...bind('email')} type="email" autoComplete="off" inputMode="email" maxLength={254} />
        </Field>
        <Field id="edit-contact" label="Contact no." error={errors.contact} wide>
          <input {...bind('contact')} type="tel" autoComplete="off" inputMode="tel" maxLength={40} placeholder="0917 123 4567" />
        </Field>
      </div>

      <h3>Affiliation</h3>
      <fieldset className={`efield efield-wide${errors.affiliations ? ' has-error' : ''}`}>
        <legend className="sr-only">Affiliation</legend>
        <div className="echips">
          {AFFILIATIONS.map((a) => (
            <label key={a} className="echip">
              <input type="checkbox" checked={d.affiliations.includes(a)} onChange={() => set('affiliations', toggled(d.affiliations, a))} />
              {d.affiliations.includes(a) && <Check width={13} height={13} />}
              {a}
            </label>
          ))}
        </div>
        {errors.affiliations && <small className="efield-error">{errors.affiliations}</small>}
      </fieldset>
      <div className="edit-grid">
        <Field id="edit-batch" label="Graduation / batch" error={errors.batch} hint="e.g. Batch 2024 (1st Sem) or Class of 2015" wide>
          <input {...bind('batch')} autoComplete="off" maxLength={121} />
        </Field>
      </div>

      <h3>RSVP</h3>
      <div className="seg" role="group" aria-label="Attending">
        {(['Yes', 'No'] as const).map((v) => (
          <button key={v} type="button" aria-pressed={d.attending === v} onClick={() => set('attending', v)}>
            {v === 'Yes' ? 'Attending' : 'Can’t make it'}
          </button>
        ))}
      </div>

      <fieldset className={`efield efield-wide${errors.dietary ? ' has-error' : ''}`}>
        <legend>Dietary needs</legend>
        <div className="echips">
          {DIETARY.map((t) => (
            <label key={t} className="echip">
              <input type="checkbox" checked={d.dietary.includes(t)} onChange={() => set('dietary', toggled(d.dietary, t, 'None'))} />
              {d.dietary.includes(t) && <Check width={13} height={13} />}
              {t}
            </label>
          ))}
        </div>
        {errors.dietary && <small className="efield-error">{errors.dietary}</small>}
      </fieldset>
      <div className="edit-grid">
        {d.dietary.includes('Other') && (
          <Field id="edit-dietaryOther" label="Other dietary need" error={errors.dietaryOther} wide>
            <input {...bind('dietaryOther')} maxLength={121} />
          </Field>
        )}
        <Field id="edit-dietaryNotes" label="Other dietary requirements" error={errors.dietaryNotes} wide>
          <textarea {...bind('dietaryNotes')} rows={2} maxLength={1501} />
        </Field>
      </div>

      <h3>Memories</h3>
      <div className="edit-grid">
        <Field id="edit-memory" label="TMC memory" error={errors.memory} wide>
          <textarea {...bind('memory')} rows={4} maxLength={1501} />
        </Field>
        <Field id="edit-photosLink" label="Photos link" error={errors.photosLink} wide>
          <input {...bind('photosLink')} type="url" inputMode="url" maxLength={501} placeholder="https://drive.google.com/…" />
        </Field>
      </div>

      <p className="edit-fine muted">The reference number (in their QR code), check-in, consent and receipts can’t be changed here.</p>

      <div className="edit-foot">
        {message && (
          <p className="note note-bad" role="alert">
            {message}
          </p>
        )}
        <div className="btn-row">
          <button type="submit" className="dbtn dbtn-wine" disabled={busy || !dirty}>
            {busy ? <span className="spinner" /> : <Check width={16} height={16} />}
            {busy ? 'Saving…' : dirty ? 'Save changes' : 'No changes yet'}
          </button>
          <button type="button" className="dbtn" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </form>
  );
}
