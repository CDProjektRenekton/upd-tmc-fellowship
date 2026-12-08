import { AFFILIATIONS, ATTENDING_LABELS, DIETARY, PREFIXES } from './config';

/** Airtable column names. Renaming a column in Airtable requires renaming it here too. */
export const F = {
  ref: 'Reference No.',
  submittedAt: 'Submitted At',
  name: 'Full Name',
  prefix: 'Prefix',
  prefixOther: 'Prefix (Other)',
  firstName: 'First Name',
  middleInitial: 'Middle Initial',
  lastName: 'Last Name',
  email: 'Email Address',
  affiliations: 'Affiliation',
  batch: 'Graduation / Batch Year',
  attending: 'Attending',
  dietary: 'Dietary Restrictions',
  dietaryOther: 'Dietary Restrictions (Other)',
  dietaryNotes: 'Other Dietary Requirements',
  memory: 'TMC Memory',
  photosLink: 'Photos Link',
  consent: 'Data Privacy Consent',
  attended: 'Attended',
  checkedInAt: 'Checked In At',
  contact: 'Contact No.',
  source: 'Source',
  emailedAt: 'Invitation Emailed At',
  receipt: 'Contribution Receipt',
} as const;

/** Where an RSVP came from: the website's form, or a sheet uploaded on the dashboard. */
export const SOURCES = { form: 'RSVP form', imported: 'Imported' } as const;

export interface FieldSpec {
  name: string;
  type: string;
  description?: string;
  options?: Record<string, unknown>;
}

const choices = (names: readonly string[], colors: string[] = []) => ({
  choices: names.map((name, i) => (colors[i] ? { name, color: colors[i] } : { name })),
});

const MANILA_TIME = { dateFormat: { name: 'local' }, timeFormat: { name: '12hour' }, timeZone: 'Asia/Manila' };
const text = (name: string, description: string): FieldSpec => ({ name, type: 'singleLineText', description });
const long = (name: string, description: string): FieldSpec => ({ name, type: 'multilineText', description });

/** Table schema, in column order. The first entry is the primary field. */
export const FIELD_SPECS: FieldSpec[] = [
  text(F.ref, 'Auto-generated reference number, printed on the invitation and in its QR code.'),
  { name: F.submittedAt, type: 'dateTime', description: 'When the RSVP was sent (Philippine time).', options: MANILA_TIME },
  text(F.name, 'Prefix, first name, middle initial and last name, as printed on the invitation.'),
  {
    name: F.prefix,
    type: 'singleSelect',
    description: '1. Prefix',
    options: choices(PREFIXES, ['grayLight2', 'pinkLight2', 'blueLight2', 'purpleLight2', 'tealLight2', 'yellowLight2', 'redLight2', 'grayLight2']),
  },
  text(F.prefixOther, 'Filled in when the prefix is "Other".'),
  text(F.firstName, '2. First Name'),
  text(F.middleInitial, '3. Middle Initial'),
  text(F.lastName, '4. Last Name'),
  { name: F.email, type: 'email', description: '5. Email Address — the invitation and its QR code are emailed here.' },
  {
    name: F.affiliations,
    type: 'multipleSelects',
    description: '6. Affiliation category with the college (check all that apply).',
    options: choices(AFFILIATIONS, ['blueLight2', 'redLight2', 'yellowLight2', 'greenLight2']),
  },
  text(F.batch, '7. Graduation year or batch year (students and alumni), e.g. "Batch A.Y. 2025-2026, 1st Semester" or "Class of 2020".'),
  {
    name: F.attending,
    type: 'singleSelect',
    description: '8. Will you be attending the UPD TMC Fellowship on 12 December (Sat) 2026, 4:00 PM to 8:00 PM?',
    options: choices(ATTENDING_LABELS, ['greenLight2', 'redLight2']),
  },
  {
    name: F.dietary,
    type: 'multipleSelects',
    description: '9. Do you have any dietary restrictions or food allergies? (check all that apply)',
    options: choices(DIETARY, [
      'grayLight2',
      'greenLight2',
      'tealLight2',
      'yellowLight2',
      'blueLight2',
      'orangeLight2',
      'cyanLight2',
      'purpleLight2',
      'grayLight2',
    ]),
  },
  text(F.dietaryOther, 'Filled in when "Other" is one of the dietary restrictions.'),
  long(F.dietaryNotes, '10. Other dietary requirements or medical food allergies not listed above.'),
  long(F.memory, '11. Share an unforgettable TMC memory!'),
  { name: F.photosLink, type: 'url', description: '12. Google Drive link to past event photos for the slideshow.' },
  {
    name: F.consent,
    type: 'singleSelect',
    description: 'I agree to the collection and use of my information for this event (RSVP, attendance, catering and the slideshow).',
    options: choices(['Yes', 'No'], ['greenLight2', 'redLight2']),
  },
  {
    name: F.attended,
    type: 'checkbox',
    description: 'Ticked by the check-in desk (/checkin) when the guest arrives.',
    options: { icon: 'check', color: 'greenBright' },
  },
  { name: F.checkedInAt, type: 'dateTime', description: 'When the invitation was scanned at the door (Philippine time).', options: MANILA_TIME },
  { name: F.contact, type: 'phoneNumber', description: 'Contact number, from an imported registration sheet.' },
  {
    name: F.source,
    type: 'singleSelect',
    description: 'RSVP form = sent from the website; Imported = uploaded from a sheet on the dashboard.',
    options: choices([SOURCES.form, SOURCES.imported], ['blueLight2', 'purpleLight2']),
  },
  { name: F.emailedAt, type: 'dateTime', description: 'When the invitation (or thank-you) email was last sent (Philippine time).', options: MANILA_TIME },
  { name: F.receipt, type: 'multipleAttachments', description: 'Optional: the transfer receipt for the guest’s contribution (from the form).' },
];
