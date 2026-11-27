// Shared by the form (instant feedback) and /api/submit (the authority).
import { AFFILIATIONS, BATCH_AFFILIATIONS, DIETARY, PREFIXES } from './config';
import { properName } from './names';
import type { FieldErrors, RegistrationInput } from './types';

export const MSG = {
  required: 'This field is required.',
  choose: 'Please choose an option.',
  chooseSome: 'Please choose at least one.',
  email: 'Please enter a valid email address.',
  other: 'Please tell us what “Other” means for you.',
  consent: 'Please agree so we can save your RSVP.',
  tooLong: 'This answer is too long.',
  initial: 'Just the initial, please (up to 3 letters).',
  none: '“None” can’t be combined with other choices.',
  link: 'Please paste a full link that starts with https://',
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const LIMITS = { short: 120, prefix: 30, initial: 3, long: 1500, link: 500 };

/** Collapses whitespace for one-line answers. */
export function clean(v: unknown, max = LIMITS.short): string {
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max + 1) : '';
}

/** Keeps line breaks for paragraph answers, trims the rest. */
export function cleanLong(v: unknown, max = LIMITS.long): string {
  if (typeof v !== 'string') return '';
  return v
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max + 1);
}

export const isEmail = (v: string) => EMAIL_RE.test(v) && v.length <= 254;

export function isLink(v: string) {
  try {
    const u = new URL(v);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.');
  } catch {
    return false;
  }
}

/** "drive.google.com/drive/folders/…" typed without https:// still counts. */
export const normalizeLink = (v: string) => (v && !/^https?:\/\//i.test(v) && /^[\w-]+(\.[\w-]+)+(\/|$)/.test(v) ? `https://${v}` : v);

export const needsBatch = (affiliations: string[]) => affiliations.some((a) => BATCH_AFFILIATIONS.includes(a));

function text(errors: FieldErrors, key: string, value: string, max = LIMITS.short) {
  if (!value) errors[key] = MSG.required;
  else if (value.length > max) errors[key] = MSG.tooLong;
}

/** Step 1 — About you (questions 1–7). */
export function validateStep1(d: RegistrationInput): FieldErrors {
  const e: FieldErrors = {};
  if (!PREFIXES.includes(d.prefix as never)) e.prefix = MSG.choose;
  else if (d.prefix === 'Other') {
    if (!d.prefixOther) e.prefixOther = MSG.other;
    else if (d.prefixOther.length > LIMITS.prefix) e.prefixOther = MSG.tooLong;
  }
  text(e, 'firstName', d.firstName);
  if (d.middleInitial.replace(/[.\s]/g, '').length > LIMITS.initial) e.middleInitial = MSG.initial;
  text(e, 'lastName', d.lastName);
  if (!d.email) e.email = MSG.required;
  else if (!isEmail(d.email)) e.email = MSG.email;
  if (!d.affiliations.length) e.affiliations = MSG.chooseSome;
  else if (d.affiliations.some((a) => !AFFILIATIONS.includes(a as never))) e.affiliations = MSG.choose;
  if (needsBatch(d.affiliations)) text(e, 'batch', d.batch);
  else if (d.batch.length > LIMITS.short) e.batch = MSG.tooLong;
  return e;
}

/** Step 2 — RSVP and dietary needs (questions 8–10). */
export function validateStep2(d: RegistrationInput): FieldErrors {
  const e: FieldErrors = {};
  if (d.attending !== 'Yes' && d.attending !== 'No') e.attending = MSG.choose;
  if (d.dietary.some((t) => !DIETARY.includes(t as never))) e.dietary = MSG.choose;
  else if (d.dietary.includes('None') && d.dietary.length > 1) e.dietary = MSG.none;
  if (d.dietary.includes('Other')) {
    if (!d.dietaryOther) e.dietaryOther = MSG.other;
    else if (d.dietaryOther.length > LIMITS.short) e.dietaryOther = MSG.tooLong;
  }
  if (d.dietaryNotes.length > LIMITS.long) e.dietaryNotes = MSG.tooLong;
  return e;
}

/** Step 3 — Memories (questions 11–12) and consent. */
export function validateStep3(d: RegistrationInput): FieldErrors {
  const e: FieldErrors = {};
  text(e, 'memory', d.memory, LIMITS.long);
  if (d.photosLink) {
    if (d.photosLink.length > LIMITS.link) e.photosLink = MSG.tooLong;
    else if (!isLink(d.photosLink)) e.photosLink = MSG.link;
  }
  if (d.consent !== 'Yes') e.consent = MSG.consent;
  return e;
}

export const STEP_VALIDATORS = [validateStep1, validateStep2, validateStep3] as const;

export function validateAll(d: RegistrationInput): FieldErrors {
  return { ...validateStep1(d), ...validateStep2(d), ...validateStep3(d) };
}

/** Which step (1–3) a field key belongs to, so the form can jump back to it. */
export function stepOf(key: string): 1 | 2 | 3 {
  if (['attending', 'dietary', 'dietaryOther', 'dietaryNotes'].includes(key)) return 2;
  if (['memory', 'photosLink', 'consent'].includes(key)) return 3;
  return 1;
}

/** "a" → "A", "a.b" → "AB" */
const initials = (v: string) => v.replace(/[^\p{L}]/gu, '').toUpperCase().slice(0, LIMITS.initial + 1);

/** Coerce an untrusted request body into a RegistrationInput with trimmed strings. */
export function normalizeInput(body: unknown): RegistrationInput {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const pick = (v: unknown, all: readonly string[]) =>
    Array.isArray(v) ? [...new Set(v.slice(0, all.length + 2).map((x) => clean(x)))].filter(Boolean) : [];
  const affiliations = pick(b.affiliations, AFFILIATIONS);
  const dietary = pick(b.dietary, DIETARY);
  const prefix = clean(b.prefix) as RegistrationInput['prefix'];
  const attending = clean(b.attending);
  return {
    prefix,
    prefixOther: prefix === 'Other' ? clean(b.prefixOther, LIMITS.prefix) : '',
    firstName: properName(clean(b.firstName)),
    middleInitial: initials(clean(b.middleInitial, 10)),
    lastName: properName(clean(b.lastName)),
    email: clean(b.email).toLowerCase(),
    // Keep the form's order so Airtable and exports list choices consistently; unknown values stay so validation can reject them.
    affiliations: [...AFFILIATIONS.filter((a) => affiliations.includes(a)), ...affiliations.filter((a) => !AFFILIATIONS.includes(a as never))],
    batch: needsBatch(affiliations) ? clean(b.batch) : '',
    attending: attending === 'Yes' || attending === 'No' ? attending : '',
    dietary: [...DIETARY.filter((t) => dietary.includes(t)), ...dietary.filter((t) => !DIETARY.includes(t as never))],
    dietaryOther: dietary.includes('Other') ? clean(b.dietaryOther) : '',
    dietaryNotes: cleanLong(b.dietaryNotes),
    memory: cleanLong(b.memory),
    photosLink: normalizeLink(clean(b.photosLink, LIMITS.link)),
    consent: b.consent === 'Yes' ? 'Yes' : '',
    website: clean(b.website),
  };
}
