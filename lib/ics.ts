// The calendar invite (.ics) for the Fellowship: downloaded from the invitation and attached to the
// confirmation email. Works in the browser and on the server.
import { EVENT, venueFull } from './config';

const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
const icsTime = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export const inviteFileName = (ref: string) => `UPD-TMC-Fellowship-${ref}.ics`;

export function buildInvite({ ref, name }: { ref: string; name: string }) {
  const description = [
    `${EVENT.name}`,
    EVENT.tagline,
    '',
    `Reference No.: ${ref} (show the QR code on your invitation at the door)`,
    `Bring along: ${EVENT.bring}`,
    `Guest: ${name}`,
    `Hosted by the ${EVENT.organizer}`,
  ].join('\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//UP Diliman TMC//TMC Fellowship//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${ref}@upd-tmc-fellowship`,
    // Raise when the date, time or place changes, so a re-sent invite replaces the earlier copy.
    'SEQUENCE:1',
    `DTSTAMP:${icsTime(new Date().toISOString())}`,
    `DTSTART:${icsTime(EVENT.startsAt)}`,
    `DTEND:${icsTime(EVENT.endsAt)}`,
    `SUMMARY:${icsText(EVENT.name)}`,
    `LOCATION:${icsText(venueFull())}`,
    `DESCRIPTION:${icsText(description)}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(`${EVENT.name} is tomorrow`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}

/** "Add to Google Calendar" link — event details only. */
export function googleCalendarUrl(siteUrl: string) {
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: EVENT.name,
    dates: `${icsTime(EVENT.startsAt)}/${icsTime(EVENT.endsAt)}`,
    details: `${EVENT.tagline}\n\nBring along: ${EVENT.bring}\n\nHosted by the ${EVENT.organizer}\n${siteUrl}`,
    location: venueFull(),
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

export const mapsUrl = () => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venueFull())}`;
