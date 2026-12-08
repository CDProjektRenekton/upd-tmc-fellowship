import { NextResponse } from 'next/server';
import { AirtableError, ConfigError, findById, markEmailed } from '@/lib/airtable';
import { isAuthenticated, sameOrigin } from '@/lib/auth';
import { describeEmailError, EmailNotConfigured, sendTicketEmail, siteUrl, ticketDataFrom } from '@/lib/email/send';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'no-store' };

/**
 * Dashboard: (re)send a registrant's invitation email — e.g. when they say it never arrived. The bulk
 * "Email invitations" button calls this once per guest with onlyIfNotSent, so a guest who was already
 * emailed (by another organizer, or an earlier run) is skipped rather than emailed twice.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ message: 'Forbidden.' }, { status: 403, headers: noStore });
  if (!(await isAuthenticated())) {
    return NextResponse.json({ message: 'Not signed in.' }, { status: 401, headers: noStore });
  }
  const body = (await req.json().catch(() => ({}))) as { id?: unknown; onlyIfNotSent?: unknown };
  const id = typeof body.id === 'string' ? body.id : '';

  try {
    const reg = await findById(id);
    if (!reg) return NextResponse.json({ message: 'RSVP not found.' }, { status: 404, headers: noStore });
    if (!reg.email) return NextResponse.json({ message: 'This RSVP has no email address.' }, { status: 400, headers: noStore });
    if (body.onlyIfNotSent === true && reg.emailedAt) return NextResponse.json({ ok: true, skipped: true, to: reg.email, emailedAt: reg.emailedAt }, { headers: noStore });
    await sendTicketEmail(ticketDataFrom(reg), { siteUrl: siteUrl(req) });
    // The email went out; failing to note it in Airtable shouldn't report a failure.
    const emailedAt = new Date().toISOString();
    await markEmailed(reg.id).catch((e) => console.error('[email/send] could not stamp', reg.ref, e instanceof Error ? e.message : e));
    return NextResponse.json({ ok: true, to: reg.email, emailedAt }, { headers: noStore });
  } catch (e) {
    if (e instanceof ConfigError || e instanceof AirtableError) {
      console.error('[email/send] Airtable:', e.message);
      return NextResponse.json({ message: 'Could not look up the RSVP. Try again.' }, { status: 502, headers: noStore });
    }
    const message = describeEmailError(e);
    console.error('[email/send]', message);
    return NextResponse.json({ message }, { status: e instanceof EmailNotConfigured ? 503 : 502, headers: noStore });
  }
}
