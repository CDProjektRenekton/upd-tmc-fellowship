// Event details and answer choices, taken from the "UPD TMC Fellowship Event RSVP" Google Form
// and the TMC Fellowship pubmat.

export const EVENT = {
  name: 'UPD TMC Fellowship',
  short: 'TMC Fellowship',
  /** The two lines above the script title on the pubmat. */
  university: 'University of the Philippines Diliman',
  center: 'Technology Management Center',
  tagline: 'Come together. Catch up. Come home.',
  /** Line under the script title on the pubmat. */
  taglineLower: 'come together, catch up, and come home',
  audience: ['Students', 'Alumni', 'Faculty', 'Staff'],
  blurb:
    'Join the UPD Technology Management Center (TMC) Fellowship for an evening filled with good company, familiar faces, new memories, and a little holiday cheer.',
  welcome: 'Whether you’re a current student, alumnus, faculty member, or staff, there’s a place for you at the table!',
  weekday: 'Saturday',
  dateEn: 'December 12, 2026',
  dateLong: '12 December 2026',
  dateShort: '12 Dec 2026',
  time: '4:00 PM – 8:00 PM',
  /** Philippine time (UTC+8). Used by the countdown and the calendar invite. */
  startsAt: '2026-12-12T16:00:00+08:00',
  endsAt: '2026-12-12T20:00:00+08:00',
  /** The venue in two lines: the place, then the street address. */
  venue: 'UPD TMC, ASTI Building',
  venueDetail: 'C.P. Garcia Ave., Quezon City',
  organizer: 'UP Diliman Technology Management Center',
  /** The note in the pubmat's "RSVP today!" box. */
  bring: 'Come with your contribution and a gift to swap, a prize for the games, if you’re feeling generous.',
  facebookUrl: 'https://www.facebook.com/uptechnologymanagementcenter',
  facebookLabel: '/uptechnologymanagementcenter',
  contactEmail: 'tmc.upd@up.edu.ph',
  websiteUrl: 'https://tmc.upd.edu.ph/',
  websiteLabel: 'tmc.upd.edu.ph',
  /** Reference numbers look like TMC-FS-7KQ2MX. */
  refPrefix: 'TMC-FS',
} as const;

/** "UPD TMC" and "ASTI Building": the parts of the venue that should never break across lines. */
export const venueParts = () => EVENT.venue.split(', ');

/** One line, for the calendar invite and the map link. */
export const venueFull = () => `${EVENT.venue}, ${EVENT.venueDetail}`;

/** Question 1 — Prefix (mark only one; "Other" lets them type their own). */
export const PREFIXES = ['Mx.', 'Ms.', 'Mr.', 'Prof.', 'Engr.', 'Atty.', 'Dr.', 'Other'] as const;
export type Prefix = (typeof PREFIXES)[number];

/** Question 6 — affiliation category with the college (check all that apply). */
export const AFFILIATIONS = ['Current Student', 'Alumni', 'Faculty', 'Personnel'] as const;
export type Affiliation = (typeof AFFILIATIONS)[number];

/** Affiliations that are asked for their graduation or batch year (question 7). */
export const BATCH_AFFILIATIONS: readonly string[] = ['Current Student', 'Alumni'];

/** Question 8 — will you be attending? Stored in Airtable with the form's own wording. */
export const ATTENDING = {
  Yes: 'Yes, I will be attending',
  No: 'No, I cannot make it',
} as const;
export type AttendingKey = keyof typeof ATTENDING;
export const ATTENDING_LABELS = [ATTENDING.Yes, ATTENDING.No] as const;

/** Question 9 — dietary restrictions or food allergies (check all that apply). */
export const DIETARY = [
  'None',
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Halal',
  'Nut Allergy',
  'Seafood Allergy',
  'Lactose Intolerant',
  'Other',
] as const;
export type Dietary = (typeof DIETARY)[number];

/** Everyone who said yes, or whose answer was typed into Airtable some other way that still means yes. */
export const isAttending = (r: { attending: string }) => r.attending === ATTENDING.Yes || r.attending === 'Yes';

/** "Dr. Juan A. Dela Cruz" */
export function displayName(r: { prefix: string; prefixOther?: string; firstName: string; middleInitial: string; lastName: string }) {
  const prefix = r.prefix === 'Other' ? (r.prefixOther ?? '').trim() : r.prefix;
  const mi = r.middleInitial.trim().replace(/\.+$/, '');
  return [prefix, r.firstName.trim(), mi ? `${mi}.` : '', r.lastName.trim()].filter(Boolean).join(' ');
}

/** "Juan Dela Cruz" — without the prefix, for sorting and the greeting line. */
export function plainName(r: { firstName: string; lastName: string }) {
  return [r.firstName.trim(), r.lastName.trim()].filter(Boolean).join(' ');
}
