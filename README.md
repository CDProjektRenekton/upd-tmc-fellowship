# UPD TMC Fellowship — RSVP

RSVP form, invitation email with QR code, check-in desk and results dashboard for the
**UPD Technology Management Center (TMC) Fellowship** — *Come together. Catch up. Come home.*
(Saturday, 12 December 2026 · 4:00–8:00 PM), for students, alumni, faculty and staff.

It follows the *UPD TMC Fellowship Event RSVP* Google Form and the TMC Fellowship pubmat, and has the
same structure as the TM241 Fireside Chat registration site.

- **`/`** — an opening curtain (velvet drapes part after the pubmat's gold script "fellowship" is written
  across the screen), then the pubmat's hero (seals, *University of the Philippines Diliman · Technology
  Management Center*, the big gold *fellowship* with the tagline tucked under it, the photo collage, gold
  stars and ribbons, the date lines, the building), a countdown, an *RSVP now* button, the pubmat's note
  (*come with your contribution and a gift to swap, a prize for the games…*) in the welcome section, and
  the three-part RSVP on ivory paper:
  1. **About you** — prefix (Mx., Ms., Mr., Prof., Engr., Atty., Dr., Other), first name, middle initial,
     last name, email, affiliation (Current Student / Alumni / Faculty / Personnel, check all that apply)
     and, for students and alumni, the graduation or batch year.
  2. **Your RSVP** — "Will you be attending…?" and, for guests who are coming, dietary restrictions
     (check all that apply, with Other), other dietary requirements and their **contribution**
     (optional): the BPI QR code to scan or save, and a receipt screenshot or PDF to attach.
  3. **Memories** — an unforgettable TMC memory, a Google Drive link to photos for the slideshow, and
     the data privacy consent.

  A live preview of the guest's **invitation** sits beside the form. Once sent, guests who are coming
  get their invitation with a **scannable QR code**, *Save or print*, *Add to calendar (.ics)* and
  *Copy reference*; guests who can't make it get a warm thank-you. RSVPs are saved to Airtable.
- **Confirmation email** — right after the RSVP: the pubmat header, the invitation with its **QR code**,
  Add to Google Calendar / Get directions buttons, the evening's details, their dietary notes and their
  memory, plus the calendar invite (`.ics`) attached. Guests who can't come get a short thank-you instead.
- **`/checkin`** — the **check-in desk** for the door: scans the QR code with a phone or laptop camera,
  confirms the invitation is on the RSVP list, ticks **Attended**, and shows the guest's dietary needs.
- **`/dashboard`** — password-protected: key figures, attendance, affiliation, dietary needs (for the
  caterer), RSVPs per day, students and alumni by year, a **memory wall** with the photo links for the
  slideshow, a searchable guest list with each guest's details (resend or preview their email, check
  them in, see their contribution receipt), **Import guests** from an Excel or CSV sheet, **Email
  invitations** to imported guests, and exports.

Reference numbers look like `TMC-FS-7KQ2MX`.

## Check-in desk (`/checkin`)

Every invitation carries a QR code that holds only its reference number. At the door, open
**`/checkin`** on any phone, tablet or laptop with a camera and sign in with either:

- the **desk password** (`CHECKIN_PASSWORD`), for volunteers. It opens only the scanner: it can verify an
  invitation, mark attendance and find a guest by name, but cannot open the dashboard, emails or exports;
- the **dashboard password**, for the organizing team.

Each scan is checked against Airtable and shows one of: **Welcome!** (green — genuine, now marked
*Attended*), **Already checked in** (amber — scanned before; shows when), **Not on the RSVP list** or
**Not a Fellowship invitation** (red). The card also shows the guest's affiliation, batch and dietary
needs, and notes when their RSVP said they couldn't make it. There is **Verify only** mode, **Undo
check-in**, typing the reference number when a code won't scan, a **No invitation?** search by name,
email or batch, a live "checked in / attending" counter, sound and vibration, and a flashlight button on
phones that have one. Several devices can scan at once. The camera needs HTTPS (Vercel provides it).

## Dashboard (`/dashboard`)

Exports follow the filters on screen:

| Export | What's in it |
| --- | --- |
| **Excel workbook** | Summary, all RSVPs, an A–Z attendance sheet with a signature column, the catering list, and memories & photo links |
| **All answers (CSV)** | One row per RSVP |
| **Attendance sheet (CSV)** | Attending guests, A–Z by last name |
| **Catering list (CSV)** | Attending guests with dietary restrictions, allergies or notes |
| **Memories & photos (CSV)** | For the slideshow team |

The export menu also previews both emails (invitation and "can't make it").

### Edit a guest's details

Open a guest → **Edit details** to correct their name (prefix, first name, middle initial, last name),
email, contact number, affiliation, batch, RSVP, dietary needs, memory or photos link. Only the details
you change are saved, applied to the record as it is in Airtable at that moment, so two organizers
editing the same guest don't undo each other; *Full Name* is rebuilt from the name parts. The reference
number (in the QR code), check-in, consent and receipts stay as they are. If the guest was already
emailed, the drawer reminds you that their invitation shows the old details (or went to the old
address); **Resend email** sends the updated one.

### Import guests (bulk registration)

**Import guests** (top right) takes an Excel (.xlsx) or CSV file — e.g. a registration sheet kept
elsewhere — with a **Name** (or First / Middle / Last Name) and an **Email** column; **Contact No.**,
**Batch**, **Affiliation** and **Attending** are used when present, in any order. A template is offered in
the dialog.

1. Every row is shown first: *new*, *already registered* (same email) or *listed twice*, and rows that
   can't be imported (no name, a broken email). Names are split into first name / middle initial / last
   name, and mobile numbers get their leading 0 back (Excel drops it).
2. **Import** saves the new guests as attending, each with a reference number and QR code, marked
   `Source = Imported`. Importing the same sheet again adds no one twice.
3. **No email goes out on import.** Send the invitations from the last step of the dialog, or later from
   the *"… imported guests haven't been emailed"* banner → **Email invitations**. Emails go one at a time
   with a progress bar; anyone already emailed is skipped, so it's safe to run again after a stop.

### Contributions

The form's question 11 shows the BPI QR code (`public/contribution-qr.jpg`, made from the QR image
provided) with *Save QR* / *Open*, and an optional receipt upload (photos are shrunk in the browser).
Receipts are attached to the RSVP in Airtable (`Contribution Receipt`) right after it's saved; the
dashboard shows a *Receipt* badge, the receipt in the guest's details, and a *Contributions* count.

## Confirmation email (Gmail)

1. Pick the Gmail account the emails should come from — ideally an event account, not a personal one.
2. In that Google Account, turn on **2-Step Verification**, then create an **App password** at
   <https://myaccount.google.com/apppasswords>. Google shows 16 letters.
3. In Vercel → Settings → Environment Variables, add `SMTP_USER` (the Gmail address) and `SMTP_PASS`
   (the app password), and optionally `EMAIL_REPLY_TO=tmc.upd@up.edu.ph`, then redeploy.
4. Open `/api/health`: `"email": { "configured": true }`. Then RSVP with your own address, or open a
   guest on the dashboard → **Resend email**.

Without these, RSVPs still work: guests see and save their invitation on screen, and the dashboard says
emails are off. Gmail sends up to about 500 emails a day.

## Environment variables

| Name | Required | Description |
| --- | --- | --- |
| `AIRTABLE_TOKEN` | yes | Airtable personal access token with `data.records:read`, `data.records:write`, `schema.bases:read`, `schema.bases:write` and access to the **UP TMC Fellowship** base |
| `AIRTABLE_BASE_ID` | no | Defaults to the UP TMC Fellowship base `apphDT1al9Fq75L6t` |
| `AIRTABLE_TABLE_ID` | no | Defaults to the **Fellowship RSVPs** table (made automatically) |
| `DASHBOARD_PASSWORD` | yes | Password for `/dashboard` — share only with the organizing team |
| `CHECKIN_PASSWORD` | optional | Desk password for volunteers: opens only `/checkin` |
| `SESSION_SECRET` | optional | Long random string used to sign sign-in sessions |
| `SMTP_USER`, `SMTP_PASS` | for email | Gmail address and its App password |
| `SMTP_HOST`, `SMTP_PORT`, `EMAIL_FROM`, `EMAIL_REPLY_TO` | optional | Another mail provider, the sender name, where replies go |
| `SITE_URL` | optional | Public address used in email links (defaults to the Vercel production URL) |

Copy `.env.example` to `.env.local` for local development. **Never commit `.env.local`** — it is in `.gitignore`.

## Airtable

RSVPs go to the **Fellowship RSVPs** table in the *UP TMC Fellowship* base. It is created on the first
RSVP (or with **Create fields now** on the dashboard). Columns, numbered like the Google Form:

`Reference No.` (primary), `Submitted At`, `Full Name`, `Prefix`, `Prefix (Other)`, `First Name`,
`Middle Initial`, `Last Name`, `Email Address`, `Affiliation`, `Graduation / Batch Year`, `Attending`,
`Dietary Restrictions`, `Dietary Restrictions (Other)`, `Other Dietary Requirements`, `TMC Memory`,
`Photos Link`, `Data Privacy Consent`, `Attended` (ticked by the check-in desk), `Checked In At`,
`Contact No.`, `Source` (RSVP form / Imported), `Invitation Emailed At`, `Contribution Receipt`
(attachment).

Don't rename these columns (the site looks them up by name; if you must, update `lib/fields.ts`). Extra
columns are ignored and safe to add. You can tick **Attended** by hand; the desk and dashboard follow it.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000, http://localhost:3000/dashboard and http://localhost:3000/checkin.
**`/api/health`** reports whether Airtable, the passwords and email are set up, without showing secrets.

## Deploy (Vercel)

1. Import the GitHub repository in Vercel (**Add New → Project**). The framework is detected as Next.js.
2. Add the environment variables above (at least `AIRTABLE_TOKEN` and `DASHBOARD_PASSWORD`).
3. Deploy, then open `/api/health` on the new address. Every push to `main` redeploys.

## Customising

| What | Where |
| --- | --- |
| Date, time, **venue**, contacts, the "bring along" note, reference prefix | `lib/config.ts` → `EVENT` |
| Prefixes, affiliations, dietary choices | `lib/config.ts` |
| Questions and wording | `components/form/RegistrationForm.tsx` |
| Contribution QR and receipt upload | `components/form/Contribution.tsx`; the QR image `public/contribution-qr.jpg` |
| The invitation card | `components/form/Invitation.tsx` |
| Email (layout, wording) | `lib/email/template.ts`; header art `public/email/hero.jpg` (cropped from the pubmat, v02) |
| Opening curtain | `components/Splash.tsx` + the *splash* section of `app/globals.css` |
| The gold script "fellowship" | `components/Fellowship.tsx` (glyphs traced from the pubmat in `components/fellowship-glyphs.ts`) |
| Ribbons, photos, building | `public/art/` (extracted from the pubmat; the building, `building-v02.webp`, from the updated v02 pubmat) |
| Look of the form | `app/globals.css`; dashboard `app/dashboard/dashboard.css`; desk `app/checkin/checkin.css` |

> **The venue** is `EVENT.venue` (the place) and `EVENT.venueDetail` (the street address) in
> `lib/config.ts` — the form, invitation, email, calendar invite and map link all follow. If the date,
> time or place changes again, also raise `SEQUENCE` in `lib/ics.ts` so saved calendar invites update.

## Security notes

- The Airtable token, passwords and mail password live only in environment variables; the browser
  never sees them. The form posts to `/api/submit`; the dashboard reads through `/api/responses`.
- Dashboard and desk sessions use a signed, HTTP-only cookie that expires after 12 hours. The desk
  password cannot open the dashboard, guest emails or exports.
- The camera is allowed only on `/checkin`; every other page blocks it.
- The form has server-side validation, a size limit and a hidden honeypot field against bots; drafts are
  kept in the browser tab only and cleared once sent.
