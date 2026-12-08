'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AFFILIATIONS, ATTENDING, DIETARY, displayName, EVENT, PREFIXES } from '@/lib/config';
import type { FieldErrors, RegistrationInput } from '@/lib/types';
import { LIMITS, needsBatch, normalizeLink, STEP_VALIDATORS, stepOf } from '@/lib/validation';
import Fellowship from '../Fellowship';
import { Alert, ArrowLeft, ArrowRight, CalendarPlus, Check, Gift, Heart, Printer, Share, Shield } from '../Icons';
import { Contribution, type ReceiptFile } from './Contribution';
import { Choices, FieldError, TextArea, TextField } from './Fields';
import { CopyRef, downloadInvite, Invitation } from './Invitation';

const EMPTY: RegistrationInput = {
  prefix: '',
  prefixOther: '',
  firstName: '',
  middleInitial: '',
  lastName: '',
  email: '',
  affiliations: [],
  batch: '',
  attending: '',
  dietary: [],
  dietaryOther: '',
  dietaryNotes: '',
  memory: '',
  photosLink: '',
  consent: '',
  website: '',
};

const DRAFT_KEY = 'tmc-fellowship-rsvp-draft';

const STEPS = [
  { n: 'I', title: 'About you', lead: 'Tell us who’s coming home.' },
  { n: 'II', title: 'Your RSVP', lead: 'Will we see you on the twelfth?' },
  { n: 'III', title: 'Memories', lead: 'A story for the slideshow.' },
] as const;

interface Done {
  ref: string;
  name: string;
  attending: boolean;
  emailed: boolean;
  data: RegistrationInput;
  /** The optional contribution receipt: attached to the RSVP, failed to upload, or none given. */
  receipt: 'saved' | 'failed' | 'none';
}

/** A shower of gold flecks when an RSVP is saved. */
function GoldShower() {
  const bits = useMemo(
    () =>
      Array.from({ length: 46 }, (_, i) => ({
        x: Math.round(Math.random() * 100),
        d: (Math.random() * 0.9).toFixed(2),
        t: (2.4 + Math.random() * 1.8).toFixed(2),
        r: Math.round(Math.random() * 720 - 360),
        w: 5 + Math.round(Math.random() * 7),
        k: i % 3,
      })),
    [],
  );
  return (
    <div className="shower" aria-hidden="true">
      {bits.map((b, i) => (
        <i
          key={i}
          className={`fleck k${b.k}`}
          style={{ left: `${b.x}%`, animationDelay: `${b.d}s`, animationDuration: `${b.t}s`, '--r': `${b.r}deg`, '--w': `${b.w}px` } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

export default function RegistrationForm() {
  const [data, setData] = useState<RegistrationInput>(EMPTY);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState('');
  const [done, setDone] = useState<Done | null>(null);
  // Kept out of the saved draft (it can be a few hundred KB); attach it again after a refresh.
  const [receipt, setReceipt] = useState<ReceiptFile | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const restored = useRef(false);

  // Keep a draft in this tab only, so a refresh doesn't lose the answers.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw) as { data: RegistrationInput; step: number };
        setData({ ...EMPTY, ...d.data, website: '' });
        setStep(Math.min(Math.max(0, d.step), 2));
      }
    } catch {
      /* ignore */
    }
    restored.current = true;
  }, []);
  useEffect(() => {
    if (!restored.current || done) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ data: { ...data, website: '' }, step }));
    } catch {
      /* ignore */
    }
  }, [data, step, done]);

  const set = <K extends keyof RegistrationInput>(key: K, value: RegistrationInput[K]) => {
    setData((d) => {
      const next = { ...d, [key]: value };
      // Re-check fields that already show an error as the person fixes them.
      const live = STEP_VALIDATORS[step](next);
      setErrors((e) => {
        const out: FieldErrors = {};
        for (const k of Object.keys(e)) if (live[k]) out[k] = live[k];
        return out;
      });
      return next;
    });
  };

  const blur = (key: string) => {
    const live = STEP_VALIDATORS[step](data);
    setErrors((e) => {
      const out = { ...e };
      if (live[key]) out[key] = live[key];
      else delete out[key];
      return out;
    });
  };

  const err = (key: string) => errors[key];

  function scrollToCard() {
    cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function focusFirstError(e: FieldErrors) {
    const key = Object.keys(e)[0];
    if (!key) return;
    window.setTimeout(() => {
      const el =
        document.getElementById(key) ??
        document.getElementById(`${key}-other`) ??
        (document.querySelector(`[name="${key}"]`) as HTMLElement | null);
      el?.focus({ preventScroll: true });
      el?.closest('.field')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
  }

  function next() {
    const e = STEP_VALIDATORS[step](data);
    setErrors(e);
    if (Object.keys(e).length) return focusFirstError(e);
    setStep((s) => s + 1);
    scrollToCard();
  }

  function back() {
    setErrors({});
    setStep((s) => Math.max(0, s - 1));
    scrollToCard();
  }

  async function submit() {
    const e = STEP_VALIDATORS[2](data);
    setErrors(e);
    if (Object.keys(e).length) return focusFirstError(e);
    setBusy(true);
    setServerError('');
    try {
      const res = await fetch('/api/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, photosLink: normalizeLink(data.photosLink.trim()) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        if (json.errors) {
          const se = json.errors as FieldErrors;
          setErrors(se);
          const first = Object.keys(se)[0];
          if (first) {
            setStep(stepOf(first) - 1);
            focusFirstError(se);
          }
        }
        throw new Error(json.message || 'We could not save your RSVP. Please try again.');
      }
      const saved = { ...data, ...(json.guest ?? {}) } as RegistrationInput;
      // The RSVP is saved; the receipt follows separately so a slow or failed upload never loses it.
      let receiptStatus: Done['receipt'] = 'none';
      if (receipt && data.attending === 'Yes') {
        try {
          const up = await fetch('/api/contribution', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ref: json.ref, data: receipt.data }),
          });
          receiptStatus = up.ok ? 'saved' : 'failed';
        } catch {
          receiptStatus = 'failed';
        }
      }
      setDone({ ref: json.ref, name: json.name || displayName(saved), attending: data.attending === 'Yes', emailed: Boolean(json.emailed), data: saved, receipt: receiptStatus });
      setReceipt(null);
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        /* ignore */
      }
      window.setTimeout(scrollToCard, 60);
    } catch (ex) {
      setServerError(ex instanceof Error ? ex.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function again() {
    setDone(null);
    setReceipt(null);
    setData(EMPTY);
    setStep(0);
    setErrors({});
    window.setTimeout(scrollToCard, 60);
  }

  async function share() {
    const url = window.location.origin;
    const text = `Come together. Catch up. Come home. RSVP for the ${EVENT.name} — ${EVENT.weekday}, ${EVENT.dateLong}, ${EVENT.time}.`;
    try {
      if (navigator.share) await navigator.share({ title: EVENT.name, text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        alert('Invitation link copied — paste it to a friend!');
      }
    } catch {
      /* cancelled */
    }
  }

  // ---------------------------------------------------------------- success

  if (done) {
    return (
      <section className="rsvp" id="rsvp" aria-live="polite">
        <div className="rsvp-card done-card" ref={cardRef}>
          {done.attending && <GoldShower />}
          {done.attending ? (
            <>
              <p className="eyebrow">Your seat is reserved</p>
              <h2 className="done-title">
                Welcome home, <span>{done.data.firstName || done.name}</span>.
              </h2>
              <p className="done-lead">
                Thank you for confirming. Here is your personal invitation &mdash; present its QR code at the door on {EVENT.weekday},{' '}
                {EVENT.dateLong}.
                {done.emailed ? (
                  <>
                    {' '}
                    We&rsquo;ve also sent it to <b>{done.data.email}</b>.
                  </>
                ) : (
                  <> Save or print it so it&rsquo;s handy on the day.</>
                )}
              </p>
              <Invitation data={done.data} refNo={done.ref} />
              <div className="done-actions">
                <button type="button" className="btn btn-gold" onClick={() => window.print()}>
                  <Printer width={18} height={18} />
                  Save or print
                </button>
                <button type="button" className="btn btn-wine" onClick={() => downloadInvite(done.ref, done.name)}>
                  <CalendarPlus width={18} height={18} />
                  Add to calendar
                </button>
                <CopyRef value={done.ref} />
              </div>
              <p className="done-bring">
                <Gift width={20} height={20} />
                <span>{EVENT.bring}</span>
              </p>
              {done.receipt === 'saved' && (
                <p className="done-receipt is-ok">
                  <Check width={18} height={18} />
                  <span>Thank you for your contribution &mdash; your receipt is attached to your RSVP.</span>
                </p>
              )}
              {done.receipt === 'failed' && (
                <p className="done-receipt is-bad">
                  <Alert width={18} height={18} />
                  <span>
                    Your RSVP is saved, but your receipt didn&rsquo;t upload. Please email it to <a href={`mailto:${EVENT.contactEmail}?subject=${encodeURIComponent(`Contribution receipt ${done.ref}`)}`}>{EVENT.contactEmail}</a> with your
                    reference number, <b className="mono">{done.ref}</b>.
                  </span>
                </p>
              )}
            </>
          ) : (
            <div className="regrets">
              <span className="regrets-icon" aria-hidden="true">
                <Heart width={26} height={26} />
              </span>
              <p className="eyebrow">Thank you for letting us know</p>
              <h2 className="done-title">We&rsquo;ll miss you this year.</h2>
              <Fellowship className="regrets-script" />
              <p className="done-lead">
                Your RSVP is recorded (<b className="mono">{done.ref}</b>). You&rsquo;ll always have a place at the TMC table &mdash; if your plans change, simply
                RSVP again and we&rsquo;ll send your invitation.
                {done.emailed && (
                  <>
                    {' '}
                    A note is on its way to <b>{done.data.email}</b>.
                  </>
                )}
              </p>
            </div>
          )}
          <div className="done-more">
            <p>Know someone who should be there, too? Share the invitation and bring them along.</p>
            <div className="done-more-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void share()}>
                <Share width={16} height={16} />
                Share the invitation
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={again}>
                RSVP for someone else
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ---------------------------------------------------------------- form

  const showBatch = needsBatch(data.affiliations);
  const yes = data.attending === 'Yes';

  return (
    <section className="rsvp" id="rsvp" aria-labelledby="rsvp-title">
      <div className="rsvp-layout">
        <div className="rsvp-card" ref={cardRef}>
          <header className="rsvp-head">
            <p className="eyebrow">Kindly respond</p>
            <h2 id="rsvp-title" className="rsvp-title">
              RSVP
            </h2>
            <ol className="steps" aria-label="Form progress">
              {STEPS.map((s, i) => (
                <li key={s.n} className={i === step ? 'is-current' : i < step ? 'is-done' : ''} aria-current={i === step ? 'step' : undefined}>
                  <span className="step-n">{i < step ? <Check width={14} height={14} strokeWidth={2.6} /> : s.n}</span>
                  <span className="step-t">{s.title}</span>
                </li>
              ))}
            </ol>
            <p className="step-lead">
              <span>{STEPS[step].lead}</span> <span className="req-note">* required</span>
            </p>
          </header>

          {Object.keys(errors).length > 1 && (
            <p className="banner banner-error" role="alert">
              <Alert />
              <span>Please check the {Object.keys(errors).length} highlighted answers.</span>
            </p>
          )}

          <form
            className="rsvp-form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (step < 2) next();
              else void submit();
            }}
          >
            {/* honeypot */}
            <div className="hp" aria-hidden="true">
              <label htmlFor="website">Website</label>
              <input id="website" tabIndex={-1} autoComplete="off" value={data.website} onChange={(e) => set('website', e.target.value)} />
            </div>

            {step === 0 && (
              <div className="step-body" key="s1">
                <Choices
                  id="prefix"
                  number={1}
                  label="Prefix"
                  required
                  options={PREFIXES}
                  value={data.prefix}
                  onChange={(v) => set('prefix', v as RegistrationInput['prefix'])}
                  columns={4}
                  error={err('prefix')}
                  className="choices-prefix"
                  other={{ value: data.prefixOther, onChange: (v) => set('prefixOther', v), error: err('prefixOther'), placeholder: 'e.g. Hon.', maxLength: LIMITS.prefix }}
                />
                <div className="name-row">
                  <TextField
                    id="firstName"
                    number={2}
                    label="First Name"
                    required
                    value={data.firstName}
                    onChange={(v) => set('firstName', v)}
                    onBlur={() => blur('firstName')}
                    autoComplete="given-name"
                    maxLength={LIMITS.short}
                    error={err('firstName')}
                  />
                  <TextField
                    id="middleInitial"
                    number={3}
                    label="Middle Initial"
                    value={data.middleInitial}
                    onChange={(v) => set('middleInitial', v.toUpperCase())}
                    onBlur={() => blur('middleInitial')}
                    autoComplete="additional-name"
                    maxLength={6}
                    autoCapitalize="characters"
                    error={err('middleInitial')}
                    className="field-mi"
                  />
                  <TextField
                    id="lastName"
                    number={4}
                    label="Last Name"
                    required
                    value={data.lastName}
                    onChange={(v) => set('lastName', v)}
                    onBlur={() => blur('lastName')}
                    autoComplete="family-name"
                    maxLength={LIMITS.short}
                    error={err('lastName')}
                  />
                </div>
                <TextField
                  id="email"
                  number={5}
                  label="Email Address"
                  required
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={data.email}
                  onChange={(v) => set('email', v.trim())}
                  onBlur={() => blur('email')}
                  hint="Your invitation and its QR code will be sent here."
                  maxLength={254}
                  error={err('email')}
                />
                <Choices
                  id="affiliations"
                  number={6}
                  label="Select your affiliation category with the college"
                  required
                  hint="You may choose more than one if applicable."
                  multiple
                  options={AFFILIATIONS}
                  value={data.affiliations}
                  onChange={(v) => set('affiliations', v as string[])}
                  columns={4}
                  error={err('affiliations')}
                />
                {showBatch && (
                  <TextField
                    id="batch"
                    number={7}
                    label="If you are an alumnus or student, please indicate your graduation year or batch year"
                    required
                    value={data.batch}
                    onChange={(v) => set('batch', v)}
                    onBlur={() => blur('batch')}
                    maxLength={LIMITS.short}
                    error={err('batch')}
                    className="field-reveal"
                    hint={
                      <>
                        <u>Example:</u> For students: <i>Batch A.Y. 2025-2026, 1st Semester</i> · For alumni: <i>Class of 2020</i>
                      </>
                    }
                  />
                )}
              </div>
            )}

            {step === 1 && (
              <div className="step-body" key="s2">
                <fieldset className={`field attend${err('attending') ? ' has-error' : ''}`}>
                  <legend className="label">
                    <span className="q-num">08</span>
                    <span>
                      Will you be attending the UPD TMC Fellowship on{' '}
                      <b>
                        12 December ({EVENT.weekday.slice(0, 3)}) 2026, {EVENT.time.replace(' – ', ' to ')}
                      </b>{' '}
                      at <b>{EVENT.venue}</b>?<span className="req" aria-hidden="true">*</span>
                    </span>
                  </legend>
                  <div className="attend-grid">
                    {(['Yes', 'No'] as const).map((k) => (
                      <label key={k} className={`attend-card${data.attending === k ? ' is-on' : ''} attend-${k.toLowerCase()}`} htmlFor={`attending-${k}`}>
                        <input
                          id={`attending-${k}`}
                          type="radio"
                          name="attending"
                          value={k}
                          checked={data.attending === k}
                          onChange={() => set('attending', k)}
                          aria-invalid={err('attending') ? true : undefined}
                        />
                        <span className="attend-mark" aria-hidden="true">
                          {k === 'Yes' ? <Check width={22} height={22} strokeWidth={2.4} /> : <Heart width={20} height={20} />}
                        </span>
                        <span className="attend-text">
                          <b>{ATTENDING[k]}</b>
                          <small>{k === 'Yes' ? 'Count me in — save me a seat at the table.' : 'I’ll be there in spirit this time.'}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                  <FieldError id="attending" message={err('attending')} />
                </fieldset>

                {yes && (
                  <div className="field-reveal">
                    <Choices
                      id="dietary"
                      number={9}
                      label="Do you have any dietary restrictions or food allergies?"
                      hint="Check all that apply."
                      multiple
                      options={DIETARY}
                      value={data.dietary}
                      onChange={(v) => {
                        const list = v as string[];
                        // "None" and the rest exclude each other: picking one clears the other side.
                        const added = list.find((x) => !data.dietary.includes(x));
                        set('dietary', added === 'None' ? ['None'] : added ? list.filter((x) => x !== 'None') : list);
                      }}
                      columns={3}
                      error={err('dietary')}
                      other={{ value: data.dietaryOther, onChange: (v) => set('dietaryOther', v), error: err('dietaryOther'), maxLength: LIMITS.short }}
                    />
                    <TextArea
                      id="dietaryNotes"
                      number={10}
                      label="Please specify any other dietary requirements or medical food allergies not listed above."
                      value={data.dietaryNotes}
                      onChange={(v) => set('dietaryNotes', v)}
                      onBlur={() => blur('dietaryNotes')}
                      maxLength={LIMITS.long}
                      rows={3}
                      error={err('dietaryNotes')}
                    />
                    <Contribution number={11} value={receipt} onChange={setReceipt} />
                  </div>
                )}
                {data.attending === 'No' && (
                  <p className="callout field-reveal">
                    <Heart />
                    <span>
                      We&rsquo;ll miss you! You can still share a favorite TMC memory on the next page &mdash; it may just make it into the evening&rsquo;s slideshow.
                    </span>
                  </p>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="step-body" key="s3">
                <TextArea
                  id="memory"
                  number={12}
                  label="Share an unforgettable TMC memory! 🌟"
                  required
                  value={data.memory}
                  onChange={(v) => set('memory', v)}
                  onBlur={() => blur('memory')}
                  maxLength={LIMITS.long}
                  rows={5}
                  placeholder="A class, a mentor, a late night, a win, a lesson…"
                  error={err('memory')}
                />
                <TextField
                  id="photosLink"
                  number={13}
                  label="If you have any past event photos you would like to share for a slideshow, please provide a Google Drive link here."
                  type="url"
                  inputMode="url"
                  value={data.photosLink}
                  onChange={(v) => set('photosLink', v.trim())}
                  onBlur={() => {
                    set('photosLink', normalizeLink(data.photosLink.trim()));
                    blur('photosLink');
                  }}
                  placeholder="https://drive.google.com/…"
                  hint="Please set the folder’s sharing to “Anyone with the link can view”."
                  maxLength={LIMITS.link}
                  error={err('photosLink')}
                />
                <div className={`field consent${err('consent') ? ' has-error' : ''}`}>
                  <label className={`consent-box${data.consent === 'Yes' ? ' is-on' : ''}`} htmlFor="consent">
                    <input
                      id="consent"
                      type="checkbox"
                      checked={data.consent === 'Yes'}
                      onChange={(e) => set('consent', e.target.checked ? 'Yes' : '')}
                      aria-invalid={err('consent') ? true : undefined}
                      aria-describedby={err('consent') ? 'consent-err' : undefined}
                    />
                    <span className="chip-mark" aria-hidden="true">
                      <Check width={13} height={13} strokeWidth={3} />
                    </span>
                    <span>
                      <b>
                        <Shield width={16} height={16} /> Data privacy
                      </b>
                      I agree to the UP Diliman Technology Management Center collecting and using my answers for this event &mdash; the RSVP, attendance at the door, catering, and the
                      slideshow &mdash; in line with the Data Privacy Act of 2012.
                    </span>
                  </label>
                  <FieldError id="consent" message={err('consent')} />
                </div>
              </div>
            )}

            {serverError && (
              <p className="banner banner-error" role="alert">
                <Alert />
                <span>{serverError}</span>
              </p>
            )}

            <div className="form-nav">
              {step > 0 ? (
                <button type="button" className="btn btn-ghost" onClick={back} disabled={busy}>
                  <ArrowLeft width={18} height={18} />
                  Back
                </button>
              ) : (
                <span />
              )}
              {step < 2 ? (
                <button type="submit" className="btn btn-wine">
                  Continue
                  <ArrowRight width={18} height={18} />
                </button>
              ) : (
                <button type="submit" className="btn btn-gold btn-send" disabled={busy}>
                  {busy ? <span className="spinner" aria-hidden="true" /> : null}
                  {busy ? 'Sending…' : 'Send my RSVP'}
                  {!busy && <ArrowRight width={18} height={18} />}
                </button>
              )}
            </div>
          </form>
        </div>

        <aside className="rsvp-preview" aria-label="Preview of your invitation">
          <p className="preview-label">Your invitation, as it will read</p>
          <Invitation data={data} />
          <p className="preview-note">The QR code appears once your RSVP is sent. Show it at the door on the day.</p>
        </aside>
      </div>
    </section>
  );
}
