import type { AttendingKey, Prefix } from './config';

/** What the browser sends to /api/submit. */
export interface RegistrationInput {
  prefix: Prefix | '';
  prefixOther: string;
  firstName: string;
  middleInitial: string;
  lastName: string;
  email: string;
  affiliations: string[];
  batch: string;
  attending: AttendingKey | '';
  dietary: string[];
  dietaryOther: string;
  dietaryNotes: string;
  memory: string;
  photosLink: string;
  consent: 'Yes' | '';
  /** Honeypot — real people never fill this in. */
  website?: string;
}

/** An RSVP as read back from Airtable for the dashboard. */
export interface Registration {
  id: string;
  ref: string;
  submittedAt: string;
  /** "Dr. Juan A. Dela Cruz" */
  name: string;
  prefix: string;
  prefixOther: string;
  firstName: string;
  middleInitial: string;
  lastName: string;
  email: string;
  affiliations: string[];
  batch: string;
  /** The form's wording: "Yes, I will be attending" or "No, I cannot make it". */
  attending: string;
  dietary: string[];
  dietaryOther: string;
  dietaryNotes: string;
  memory: string;
  photosLink: string;
  consent: string;
  /** Ticked by the check-in desk when the invitation is scanned at the door. */
  attended: boolean;
  checkedInAt: string;
  /** From an imported sheet; the form doesn't ask for it. */
  contact: string;
  /** "RSVP form" or "Imported" (blank for RSVPs saved before this was tracked). */
  source: string;
  /** When the invitation email last went out; blank if it never did (or before this was tracked). */
  emailedAt: string;
  /** Contribution receipts attached from the form. Airtable's links expire after a few hours. */
  receipts: Receipt[];
}

export interface Receipt {
  url: string;
  filename: string;
  type: string;
  thumb?: string;
}

/** What the check-in desk sees about a guest — no email, memories or other answers. */
export interface DeskRecord {
  id: string;
  ref: string;
  name: string;
  affiliation: string;
  batch: string;
  /** Their RSVP said they could not make it (but they came anyway). */
  declined: boolean;
  /** Dietary needs, for the host to pass on to the caterer. */
  dietary: string;
  attended: boolean;
  checkedInAt: string;
  /** Masked, only in name-search results, to tell two people with the same name apart. */
  email?: string;
}

export type CheckInResult =
  /** Ticket is genuine and was just marked "Attended". */
  | 'checked-in'
  /** Ticket is genuine but was already scanned earlier. */
  | 'already'
  /** Verify-only mode: ticket is genuine and not yet checked in. */
  | 'valid'
  /** A check-in was undone. */
  | 'undone'
  /** No RSVP has this reference number. */
  | 'not-found'
  /** The code isn't a Fellowship reference number at all. */
  | 'invalid';

export interface SchemaStatus {
  ok: boolean;
  tableName?: string;
  missing: string[];
  error?: string;
}

export type FieldErrors = Record<string, string>;
