// Editing a guest's details on the dashboard. Shared by the edit form (instant feedback) and
// /api/registration (the authority). Looser than the RSVP form: imported guests have no prefix,
// affiliation or memory, and organizers fix what they need without being made to fill the rest.
import { AFFILIATIONS, DIETARY, isAttending, PREFIXES } from './config';
import { tidyPhone } from './phone';
import type { FieldErrors, Registration } from './types';
import { clean, cleanLong, isEmail, isLink, LIMITS, MSG, normalizeLink } from './validation';

export interface GuestEdit {
  prefix: string;
  prefixOther: string;
  firstName: string;
  middleInitial: string;
  lastName: string;
  email: string;
  contact: string;
  affiliations: string[];
  batch: string;
  attending: 'Yes' | 'No';
  dietary: string[];
  dietaryOther: string;
  dietaryNotes: string;
  memory: string;
  photosLink: string;
}

export const EDIT_KEYS = [
  'prefix',
  'prefixOther',
  'firstName',
  'middleInitial',
  'lastName',
  'email',
  'contact',
  'affiliations',
  'batch',
  'attending',
  'dietary',
  'dietaryOther',
  'dietaryNotes',
  'memory',
  'photosLink',
] as const satisfies readonly (keyof GuestEdit)[];

export type EditKey = (typeof EDIT_KEYS)[number];

/** How each detail is named in messages ("Updated email and batch."). */
export const EDIT_LABELS: Record<EditKey, string> = {
  prefix: 'prefix',
  prefixOther: 'prefix',
  firstName: 'first name',
  middleInitial: 'middle initial',
  lastName: 'last name',
  email: 'email',
  contact: 'contact number',
  affiliations: 'affiliation',
  batch: 'batch',
  attending: 'RSVP',
  dietary: 'dietary needs',
  dietaryOther: 'dietary needs',
  dietaryNotes: 'dietary notes',
  memory: 'TMC memory',
  photosLink: 'photos link',
};

const CONTACT_MAX = 40;

/** What the edit form starts from. */
export function editFrom(r: Registration): GuestEdit {
  return {
    prefix: r.prefix,
    prefixOther: r.prefixOther,
    firstName: r.firstName,
    middleInitial: r.middleInitial,
    lastName: r.lastName,
    email: r.email,
    contact: r.contact,
    affiliations: [...r.affiliations],
    batch: r.batch,
    attending: isAttending(r) ? 'Yes' : 'No',
    dietary: [...r.dietary],
    dietaryOther: r.dietaryOther,
    dietaryNotes: r.dietaryNotes,
    memory: r.memory,
    photosLink: r.photosLink,
  };
}

const ordered = (v: unknown, all: readonly string[]) => {
  const picked = Array.isArray(v) ? [...new Set(v.slice(0, all.length + 2).map((x) => clean(x)))].filter(Boolean) : [];
  // The form's order; unknown values stay at the end so validation can reject them.
  return [...all.filter((a) => picked.includes(a)), ...picked.filter((a) => !all.includes(a))];
};

/**
 * Coerces an untrusted body into a GuestEdit. Names are kept as the organizer typed them (only
 * spaces are tidied): they are correcting on purpose, e.g. "dela Cruz".
 */
export function normalizeEdit(body: unknown): GuestEdit {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const prefix = clean(b.prefix);
  const dietary = ordered(b.dietary, DIETARY);
  return {
    prefix,
    prefixOther: prefix === 'Other' ? clean(b.prefixOther, LIMITS.prefix) : '',
    firstName: clean(b.firstName),
    middleInitial: clean(b.middleInitial, 10)
      .replace(/[^\p{L}]/gu, '')
      .toUpperCase()
      .slice(0, LIMITS.initial + 1),
    lastName: clean(b.lastName),
    email: clean(b.email)
      .replace(/^mailto:/i, '')
      .toLowerCase(),
    contact: tidyPhone(clean(b.contact, CONTACT_MAX)),
    affiliations: ordered(b.affiliations, AFFILIATIONS),
    batch: clean(b.batch),
    attending: clean(b.attending) === 'No' ? 'No' : 'Yes',
    dietary,
    dietaryOther: dietary.includes('Other') ? clean(b.dietaryOther) : '',
    dietaryNotes: cleanLong(b.dietaryNotes),
    memory: cleanLong(b.memory),
    photosLink: normalizeLink(clean(b.photosLink, LIMITS.link)),
  };
}

export function validateEdit(d: GuestEdit): FieldErrors {
  const e: FieldErrors = {};
  if (d.prefix && !PREFIXES.includes(d.prefix as never)) e.prefix = MSG.choose;
  else if (d.prefix === 'Other') {
    if (!d.prefixOther) e.prefixOther = MSG.other;
    else if (d.prefixOther.length > LIMITS.prefix) e.prefixOther = MSG.tooLong;
  }
  if (!d.firstName) e.firstName = MSG.required;
  else if (d.firstName.length > LIMITS.short) e.firstName = MSG.tooLong;
  if (d.middleInitial.length > LIMITS.initial) e.middleInitial = MSG.initial;
  if (d.lastName.length > LIMITS.short) e.lastName = MSG.tooLong;
  if (!d.email) e.email = MSG.required;
  else if (!isEmail(d.email)) e.email = MSG.email;
  if (d.contact.length > CONTACT_MAX) e.contact = MSG.tooLong;
  else if (d.contact && !/^[0-9+()\-.\s/]+$/.test(d.contact)) e.contact = 'Numbers only, please (spaces, + and dashes are fine).';
  if (d.affiliations.some((a) => !AFFILIATIONS.includes(a as never))) e.affiliations = MSG.choose;
  if (d.batch.length > LIMITS.short) e.batch = MSG.tooLong;
  if (d.dietary.some((t) => !DIETARY.includes(t as never))) e.dietary = MSG.choose;
  else if (d.dietary.includes('None') && d.dietary.length > 1) e.dietary = MSG.none;
  if (d.dietary.includes('Other')) {
    if (!d.dietaryOther) e.dietaryOther = MSG.other;
    else if (d.dietaryOther.length > LIMITS.short) e.dietaryOther = MSG.tooLong;
  }
  if (d.dietaryNotes.length > LIMITS.long) e.dietaryNotes = MSG.tooLong;
  if (d.memory.length > LIMITS.long) e.memory = MSG.tooLong;
  if (d.photosLink) {
    if (d.photosLink.length > LIMITS.link) e.photosLink = MSG.tooLong;
    else if (!isLink(d.photosLink)) e.photosLink = MSG.link;
  }
  return e;
}

const same = (a: unknown, b: unknown) => (Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => x === b[i]) : a === b);

/** The details that differ between two versions. */
export function changedKeys(before: GuestEdit, after: GuestEdit): EditKey[] {
  return EDIT_KEYS.filter((k) => !same(before[k], after[k]));
}

/** "email, batch and RSVP" */
export function describeChanges(keys: readonly EditKey[]): string {
  const words = [...new Set(keys.map((k) => EDIT_LABELS[k]))];
  return words.length <= 1 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}
