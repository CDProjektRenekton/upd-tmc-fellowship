// The confirmation email: the pubmat header, the guest's invitation with its scannable QR code,
// calendar and directions buttons, and the evening's details. Guests who can't make it get a short,
// warm thank-you instead (no QR code, no invite).
//
// Written as plain tables with inline styles so it holds together in Gmail, Outlook, Apple Mail and
// phone mail apps. Mail apps don't load web fonts or SVG reliably, so the header art and icons are
// images and every font has a system fallback.
import { EVENT, venueFull, venueParts } from '../config';
import { googleCalendarUrl, inviteFileName, mapsUrl } from '../ics';

export interface TicketEmailData {
  ref: string;
  /** "Dr. Juan A. Dela Cruz" */
  name: string;
  /** "Dr. Dela Cruz" or "Juan" */
  greeting: string;
  email: string;
  affiliation: string;
  batch: string;
  attending: boolean;
  /** One line for the caterer, or "" */
  dietary: string;
  memory: string;
  photosLink: string;
}

export const EMAIL_IMAGES = ['hero', 'qr', 'icon-calendar', 'icon-clock', 'icon-pin', 'icon-gift', 'icon-scan', 'icon-heart'] as const;
export type EmailImage = (typeof EMAIL_IMAGES)[number];

export interface RenderOptions {
  /** Public address of the site, for links. */
  siteUrl: string;
  /** Where each image comes from: "cid:…" in a sent email, a data: URL in the browser preview. */
  src: (image: EmailImage) => string;
}

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const C = {
  page: '#2a040b',
  card: '#fffaf0',
  ink: '#3a0a12',
  ink2: '#5b3a33',
  muted: '#8c7466',
  line: '#ead9b6',
  wine: '#5e0b18',
  wine2: '#7a1424',
  gold: '#c9962e',
  gold2: '#f3d891',
  goldDeep: '#9c6f1c',
};
const SERIF = "'Cormorant Garamond', 'Playfair Display', Georgia, 'Times New Roman', serif";
const SANS = "Montserrat, 'Segoe UI', Roboto, 'Helvetica Neue', Helvetica, Arial, sans-serif";
const MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace";

export function emailImagesFor(d: Pick<TicketEmailData, 'attending'>): EmailImage[] {
  return d.attending ? ['hero', 'qr', 'icon-calendar', 'icon-clock', 'icon-pin', 'icon-gift', 'icon-scan'] : ['hero', 'icon-heart'];
}

export function subjectFor(d: Pick<TicketEmailData, 'ref' | 'attending'>) {
  return d.attending ? `Your invitation to the ${EVENT.name} · ${d.ref}` : `Thank you for your RSVP · ${EVENT.name}`;
}

const label = (text: string, color = C.muted) =>
  `<div style="font-family:${SANS};font-size:10px;line-height:14px;letter-spacing:2.5px;text-transform:uppercase;color:${color};">${text}</div>`;

const rule = (pad = '22px 0') =>
  `<div style="padding:${pad};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td valign="middle"><div style="height:1px;line-height:1px;font-size:0;background:${C.line};">&nbsp;</div></td>
    <td width="40" align="center" valign="middle" style="width:40px;font-family:${SERIF};font-size:14px;line-height:14px;color:${C.gold};">&#10022;</td>
    <td valign="middle"><div style="height:1px;line-height:1px;font-size:0;background:${C.line};">&nbsp;</div></td>
  </tr></table></div>`;

function shell({ title, preheader, rows }: { title: string; preheader: string; rows: string }) {
  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${esc(title)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Montserrat:wght@400;600&display=swap" rel="stylesheet">
<style>
  body { margin:0 !important; padding:0 !important; width:100% !important; background:${C.page}; }
  a { color:${C.wine2}; }
  .btn:hover { opacity:.92; }
  @media (max-width: 520px) {
    .px { padding-left:22px !important; padding-right:22px !important; }
    .inv-px { padding-left:20px !important; padding-right:20px !important; }
    .h1 { font-size:30px !important; line-height:34px !important; }
    .inv-name { font-size:26px !important; line-height:30px !important; }
    .meta-td { display:block !important; width:100% !important; padding:0 0 12px 0 !important; }
    .btn { display:block !important; margin:8px 0 !important; text-align:center !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.page};" bgcolor="${C.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${C.page};">${esc(preheader)}${'&#8199;&#847; '.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="background:${C.page};">
<tr><td align="center" style="padding:24px 10px 36px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto;">
${rows}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
}

const headerRow = (o: RenderOptions) => `  <tr><td style="padding:0;background:${C.wine};border-radius:18px 18px 0 0;" bgcolor="${C.wine}">
    <img src="${o.src('hero')}" width="600" alt="University of the Philippines Diliman, Technology Management Center: fellowship — come together, catch up, and come home. Students, Alumni, Faculty, Staff." style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:18px 18px 0 0;color:${C.gold2};font-family:${SERIF};font-size:22px;">
  </td></tr>
  <tr><td height="4" style="height:4px;font-size:0;line-height:0;background:${C.gold};background-image:linear-gradient(90deg,${C.goldDeep},${C.gold2} 50%,${C.goldDeep});" bgcolor="${C.gold}">&nbsp;</td></tr>`;

function footerRows(d: TicketEmailData, o: RenderOptions) {
  const site = esc(o.siteUrl);
  const siteLabel = esc(o.siteUrl.replace(/^https?:\/\//, ''));
  return `  <tr><td height="4" style="height:4px;font-size:0;line-height:0;border-radius:0 0 18px 18px;background:${C.gold};background-image:linear-gradient(90deg,${C.goldDeep},${C.gold2} 50%,${C.goldDeep});" bgcolor="${C.gold}">&nbsp;</td></tr>
  <tr><td align="center" style="padding:26px 24px 0;font-family:${SANS};font-size:12px;line-height:19px;color:#c9a9a0;">
    <div style="font-family:${SERIF};font-size:16px;letter-spacing:1px;color:${C.gold2};">${esc(EVENT.organizer)}</div>
    <div style="padding-top:12px;">
      <a href="${esc(EVENT.facebookUrl)}" target="_blank" style="color:${C.gold2};text-decoration:none;">Facebook ${esc(EVENT.facebookLabel)}</a>
      &nbsp;&middot;&nbsp; <a href="mailto:${esc(EVENT.contactEmail)}" style="color:${C.gold2};text-decoration:none;">${esc(EVENT.contactEmail)}</a>
      &nbsp;&middot;&nbsp; <a href="${esc(EVENT.websiteUrl)}" target="_blank" style="color:${C.gold2};text-decoration:none;">${esc(EVENT.websiteLabel)}</a>
    </div>
    <div style="padding-top:12px;">You&rsquo;re receiving this because ${esc(d.email)} was used to RSVP at <a href="${site}" target="_blank" style="color:#e8c9bf;text-decoration:underline;">${siteLabel}</a>. Not you, or have a question? Just reply to this email.</div>
  </td></tr>`;
}

function detailRow(icon: EmailImage, title: string, sub: string, o: RenderOptions, last = false) {
  return `<tr>
  <td width="58" valign="top" style="width:58px;padding:0 0 ${last ? 0 : 18}px 0;">
    <img src="${o.src(icon)}" width="42" height="42" alt="" style="display:block;width:42px;height:42px;border:0;">
  </td>
  <td valign="top" style="padding:2px 0 ${last ? 0 : 18}px 0;font-family:${SANS};">
    <div style="font-family:${SERIF};font-size:19px;line-height:24px;color:${C.ink};font-weight:600;">${title}</div>
    <div style="font-size:13px;line-height:20px;color:${C.muted};padding-top:2px;">${sub}</div>
  </td>
</tr>`;
}

/** The guest's invitation: name, date, time and venue, and the QR code for the door. */
function invitationRow(d: TicketEmailData, o: RenderOptions) {
  const ref = esc(d.ref);
  const startTime = EVENT.time.split(' – ')[0];
  const who = [d.affiliation, d.batch].filter(Boolean).map(esc).join(' &middot; ');
  return `  <tr><td class="px" style="padding:8px 30px 6px;background:${C.card};" bgcolor="${C.card}">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.wine}" style="border-collapse:separate;background:${C.wine};background-image:linear-gradient(150deg,#86182a 0%,${C.wine} 55%,#3f0710 100%);border-radius:16px;border:1px solid ${C.gold};">
      <tr><td class="inv-px" style="padding:16px 24px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="font-family:${SANS};font-size:10px;line-height:14px;letter-spacing:3px;text-transform:uppercase;color:${C.gold2};">&#10022;&nbsp; Invitation</td>
          <td align="right" style="font-family:${SANS};font-size:10px;line-height:14px;letter-spacing:3px;text-transform:uppercase;color:${C.gold2};">Admit one</td>
        </tr></table>
      </td></tr>
      <tr><td class="inv-px" align="center" style="padding:18px 24px 4px;font-family:${SANS};">
        <div style="font-family:${SANS};font-size:10px;line-height:15px;letter-spacing:1.5px;text-transform:uppercase;color:#f6e7d6;font-weight:600;">${esc(EVENT.university)}<br>${esc(EVENT.center)}</div>
        <div style="font-family:${SERIF};font-style:italic;font-size:44px;line-height:48px;color:${C.gold2};padding-top:2px;">Fellowship</div>
        <div style="padding-top:14px;">${label('This invitation is reserved for', '#e2b9ad')}</div>
        <div class="inv-name" style="font-family:${SERIF};font-size:30px;line-height:34px;color:#ffffff;padding-top:4px;word-break:break-word;">${esc(d.name)}</div>
        ${who ? `<div style="padding-top:6px;font-size:13px;line-height:20px;color:#e9cfc6;">${who}</div>` : ''}
      </td></tr>
      <tr><td class="inv-px" style="padding:18px 24px 18px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #8f3a44;border-bottom:1px solid #8f3a44;"><tr>
          <td class="meta-td" align="center" valign="top" width="33%" style="padding:12px 4px;">${label('Date', '#e2b9ad')}<div style="font-family:${SERIF};font-size:18px;line-height:22px;color:#fff;white-space:nowrap;">${esc(EVENT.dateShort)}</div><div style="font-size:11px;color:#e2b9ad;">${esc(EVENT.weekday)}</div></td>
          <td class="meta-td" align="center" valign="top" width="33%" style="padding:12px 4px;">${label('From', '#e2b9ad')}<div style="font-family:${SERIF};font-size:18px;line-height:22px;color:#fff;white-space:nowrap;">${esc(startTime)}</div><div style="font-size:11px;color:#e2b9ad;">until ${esc(EVENT.time.split(' – ')[1] ?? '')}</div></td>
          <td class="meta-td" align="center" valign="top" width="34%" style="padding:12px 4px;">${label('Venue', '#e2b9ad')}<div style="font-family:${SERIF};font-size:18px;line-height:22px;color:#fff;">${venueParts().map((p) => esc(p).replace(/ /g, '&nbsp;')).join(', ')}</div><div style="font-size:11px;color:#e2b9ad;">${esc(EVENT.venueDetail)}</div></td>
        </tr></table>
      </td></tr>
      <tr><td align="center" style="padding:0 24px 24px;font-family:${SANS};">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" bgcolor="#ffffff" style="background:#ffffff;border-radius:14px;border:2px solid ${C.gold};"><tr><td style="padding:10px;">
          <img src="${o.src('qr')}" width="180" height="180" alt="QR code for reference number ${ref}" style="display:block;width:180px;height:180px;border:0;">
        </td></tr></table>
        <div style="padding-top:14px;">${label('Reference No.', '#e2b9ad')}</div>
        <div style="font-family:${MONO};font-size:20px;line-height:26px;letter-spacing:2px;color:${C.gold2};font-weight:bold;">${ref}</div>
        <div style="padding-top:6px;font-size:12px;line-height:18px;color:#e9cfc6;">Show this code at the door &mdash; on your phone or printed.</div>
      </td></tr>
    </table>
  </td></tr>`;
}

export function renderTicketEmail(d: TicketEmailData, o: RenderOptions) {
  return d.attending ? renderInvitation(d, o) : renderRegrets(d, o);
}

function memoryBlock(d: TicketEmailData) {
  if (!d.memory.trim()) return '';
  const memory = esc(d.memory.trim()).replace(/\r?\n/g, '<br>');
  return `
  <tr><td class="px" style="padding:6px 40px 6px;background:${C.card};font-family:${SANS};" bgcolor="${C.card}">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="padding:16px 20px;background:#fbf1dc;border-left:3px solid ${C.gold};border-radius:0 12px 12px 0;" bgcolor="#fbf1dc">
        ${label('Your TMC memory', C.goldDeep)}
        <div style="padding-top:8px;font-family:${SERIF};font-size:18px;line-height:26px;color:${C.ink};font-style:italic;">&ldquo;${memory}&rdquo;</div>
        ${d.photosLink ? `<div style="padding-top:8px;font-size:12px;line-height:18px;color:${C.muted};">Thank you for sharing your photos for the slideshow, too.</div>` : ''}
      </td>
    </tr></table>
  </td></tr>`;
}

function renderInvitation(d: TicketEmailData, o: RenderOptions) {
  const startTime = EVENT.time.split(' – ')[0];
  const calendarUrl = googleCalendarUrl(o.siteUrl);
  const preheader = `You're on the list for the ${EVENT.name} — ${EVENT.weekday}, ${EVENT.dateShort}, ${startTime}. Your invitation and QR code are inside.`;
  const rows = `${headerRow(o)}

  <tr><td class="px" align="center" style="padding:34px 40px 10px;background:${C.card};font-family:${SANS};" bgcolor="${C.card}">
    <div style="font-size:15px;line-height:22px;color:${C.ink2};">Dear ${esc(d.greeting)},</div>
    <h1 class="h1" style="margin:8px 0 0;font-family:${SERIF};font-weight:500;font-size:36px;line-height:40px;color:${C.wine};">Welcome home &mdash; we&rsquo;ve saved you a seat.</h1>
    <p style="margin:14px 0 0;font-size:15px;line-height:24px;color:${C.ink2};">
      Thank you for confirming your attendance at the <b style="color:${C.ink};">${esc(EVENT.name)}</b>. An evening of good company, familiar faces, new memories and a little holiday cheer awaits. Your personal invitation is below &mdash; please present its QR code at the door.
    </p>
  </td></tr>

${invitationRow(d, o)}

  <tr><td class="px" align="center" style="padding:20px 30px 4px;background:${C.card};font-family:${SANS};" bgcolor="${C.card}">
    <a class="btn" href="${esc(calendarUrl)}" target="_blank" style="display:inline-block;margin:6px;padding:13px 24px;border-radius:999px;background:${C.wine};background-image:linear-gradient(135deg,${C.wine2},${C.wine});color:${C.gold2};font-family:${SANS};font-size:14px;line-height:20px;font-weight:600;letter-spacing:.5px;text-decoration:none;border:1px solid ${C.gold};">Add to Google Calendar</a>
    <a class="btn" href="${esc(mapsUrl())}" target="_blank" style="display:inline-block;margin:6px;padding:13px 24px;border-radius:999px;border:1px solid ${C.gold};color:${C.wine};font-family:${SANS};font-size:14px;line-height:20px;font-weight:600;letter-spacing:.5px;text-decoration:none;">Get directions</a>
    <div style="padding-top:10px;font-size:12px;line-height:18px;color:${C.muted};">Using Outlook or Apple Calendar? Open the attached invite (<span style="color:${C.ink2};">.ics</span> file).</div>
  </td></tr>

  <tr><td class="px" style="padding:10px 40px 4px;background:${C.card};" bgcolor="${C.card}">
    ${rule()}
    <div style="font-family:${SANS};font-size:11px;line-height:14px;letter-spacing:3px;text-transform:uppercase;color:${C.goldDeep};padding-bottom:18px;">The evening</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      ${detailRow('icon-calendar', `${esc(EVENT.weekday)}, ${esc(EVENT.dateEn)}`, 'Mark your calendar &mdash; the invite is attached.', o)}
      ${detailRow('icon-clock', esc(EVENT.time), 'Philippine time. Come a little early to check in.', o)}
      ${detailRow('icon-pin', esc(EVENT.venue), esc(EVENT.venueDetail), o)}
      ${detailRow('icon-gift', 'Bring along', esc(EVENT.bring), o)}
      ${detailRow('icon-scan', 'At the door', 'Open this email or your saved invitation. We scan your QR code and you&rsquo;re in.', o, true)}
    </table>
  </td></tr>
${
  d.dietary
    ? `
  <tr><td class="px" style="padding:22px 40px 0;background:${C.card};font-family:${SANS};" bgcolor="${C.card}">
    ${label('Noted for the kitchen', C.goldDeep)}
    <div style="padding-top:6px;font-size:14px;line-height:22px;color:${C.ink2};">${esc(d.dietary)}</div>
  </td></tr>`
    : ''
}
${memoryBlock(d)}

  <tr><td class="px" align="center" style="padding:26px 40px 34px;background:${C.card};font-family:${SANS};" bgcolor="${C.card}">
    <div style="font-size:14px;line-height:22px;color:${C.ink2};">Know someone who should be there, too? Share the invitation and bring them along.</div>
    <div style="padding-top:14px;font-family:${SERIF};font-style:italic;font-size:24px;line-height:28px;color:${C.wine};">See you there!</div>
  </td></tr>

${footerRows(d, o)}
`;
  const html = shell({ title: subjectFor(d), preheader, rows });
  const text = [
    `Dear ${d.greeting},`,
    '',
    `Welcome home — we've saved you a seat. Thank you for confirming your attendance at the ${EVENT.name}.`,
    '',
    `INVITATION · ADMIT ONE`,
    `Guest:         ${d.name}`,
    d.affiliation ? `Affiliation:   ${d.affiliation}${d.batch ? ` · ${d.batch}` : ''}` : null,
    `Reference No.: ${d.ref}`,
    '',
    `When:  ${EVENT.weekday}, ${EVENT.dateEn}, ${EVENT.time} (Philippine time)`,
    `Where: ${venueFull()}`,
    '',
    `Bring along: ${EVENT.bring}`,
    '',
    'At the door: show the QR code in this email (or on your saved invitation).',
    `Calendar: open the attached ${inviteFileName(d.ref)}, or add it to Google Calendar: ${calendarUrl}`,
    `Directions: ${mapsUrl()}`,
    ...(d.dietary ? ['', `Noted for the kitchen: ${d.dietary}`] : []),
    ...(d.memory.trim() ? ['', `Your TMC memory: "${d.memory.trim()}"`] : []),
    '',
    'See you there!',
    EVENT.organizer,
    `Facebook: ${EVENT.facebookUrl} · Email: ${EVENT.contactEmail} · ${EVENT.websiteUrl}`,
    o.siteUrl,
  ]
    .filter((l) => l !== null)
    .join('\n');
  return { subject: subjectFor(d), html, text };
}

function renderRegrets(d: TicketEmailData, o: RenderOptions) {
  const preheader = `Thank you for letting us know. We'll miss you at the ${EVENT.name} on ${EVENT.dateShort}.`;
  const rows = `${headerRow(o)}

  <tr><td class="px" align="center" style="padding:36px 40px 12px;background:${C.card};font-family:${SANS};" bgcolor="${C.card}">
    <img src="${o.src('icon-heart')}" width="48" height="48" alt="" style="display:block;margin:0 auto 14px;width:48px;height:48px;border:0;">
    <div style="font-size:15px;line-height:22px;color:${C.ink2};">Dear ${esc(d.greeting)},</div>
    <h1 class="h1" style="margin:8px 0 0;font-family:${SERIF};font-weight:500;font-size:34px;line-height:38px;color:${C.wine};">We&rsquo;ll miss you this year.</h1>
    <p style="margin:14px 0 0;font-size:15px;line-height:24px;color:${C.ink2};">
      Thank you for letting us know that you can&rsquo;t make it to the <b style="color:${C.ink};">${esc(EVENT.name)}</b> on ${esc(EVENT.weekday)}, ${esc(EVENT.dateEn)}. You&rsquo;ll always have a place at the TMC table.
    </p>
    <p style="margin:12px 0 0;font-size:14px;line-height:22px;color:${C.muted};">
      If your plans change, simply RSVP again at <a href="${esc(o.siteUrl)}" target="_blank" style="color:${C.wine2};">${esc(o.siteUrl.replace(/^https?:\/\//, ''))}</a> and we&rsquo;ll send your invitation.
    </p>
  </td></tr>
${memoryBlock(d)}
  <tr><td class="px" align="center" style="padding:24px 40px 34px;background:${C.card};font-family:${SANS};" bgcolor="${C.card}">
    <div style="font-size:14px;line-height:22px;color:${C.ink2};">Stay connected for announcements and updates.</div>
    <div style="padding-top:14px;font-family:${SERIF};font-style:italic;font-size:24px;line-height:28px;color:${C.wine};">Happy holidays!</div>
  </td></tr>

${footerRows(d, o)}
`;
  const html = shell({ title: subjectFor(d), preheader, rows });
  const text = [
    `Dear ${d.greeting},`,
    '',
    `Thank you for letting us know that you can't make it to the ${EVENT.name} on ${EVENT.weekday}, ${EVENT.dateEn}. We'll miss you — you'll always have a place at the TMC table.`,
    '',
    `If your plans change, RSVP again at ${o.siteUrl} and we'll send your invitation.`,
    ...(d.memory.trim() ? ['', `Your TMC memory: "${d.memory.trim()}"`] : []),
    '',
    'Happy holidays!',
    EVENT.organizer,
    `Facebook: ${EVENT.facebookUrl} · Email: ${EVENT.contactEmail} · ${EVENT.websiteUrl}`,
  ].join('\n');
  return { subject: subjectFor(d), html, text };
}
