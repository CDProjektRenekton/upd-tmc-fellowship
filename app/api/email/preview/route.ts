import { NextResponse } from 'next/server';
import { findById } from '@/lib/airtable';
import { isAuthenticated } from '@/lib/auth';
import { previewTicketEmail, siteUrl, ticketDataFrom } from '@/lib/email/send';
import type { TicketEmailData } from '@/lib/email/template';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SAMPLE: TicketEmailData = {
  ref: 'TMC-FS-7KQ2MX',
  name: 'Dr. Juan A. Dela Cruz',
  greeting: 'Dr. Dela Cruz',
  email: 'juan.delacruz@up.edu.ph',
  affiliation: 'Alumni · Faculty',
  batch: 'Class of 2015',
  attending: true,
  dietary: 'Seafood Allergy',
  memory: 'Late nights finishing our capstone in the TMC library, then pancit at the shopping center at midnight.',
  photosLink: 'https://drive.google.com/',
};

/**
 * The confirmation email as a web page, for organizers: /api/email/preview shows it with sample
 * details (?rsvp=no for the thank-you sent to those who can't come), /api/email/preview?id=rec… with
 * a real guest's. Dashboard sign-in required.
 */
export async function GET(req: Request) {
  if (!(await isAuthenticated())) return NextResponse.json({ message: 'Sign in to the dashboard first.' }, { status: 401 });
  const params = new URL(req.url).searchParams;
  const id = params.get('id');
  let data: TicketEmailData = params.get('rsvp') === 'no' ? { ...SAMPLE, attending: false, dietary: '' } : SAMPLE;
  if (id) {
    const reg = await findById(id).catch(() => null);
    if (!reg) return NextResponse.json({ message: 'RSVP not found.' }, { status: 404 });
    data = ticketDataFrom(reg);
  }
  const { subject, html } = await previewTicketEmail(data, siteUrl(req));
  // Show the subject line above the email, the way a mail app would.
  const banner = `<div style="font:13px/1.5 system-ui,sans-serif;color:#e9cfc6;background:#1c0207;padding:10px 16px;border-bottom:1px solid #5e0b18">
    <b style="color:#f3d891">Email preview</b>${id ? '' : ' (sample details)'} &middot; Subject: ${subject.replace(/</g, '&lt;')}</div>`;
  return new NextResponse(html.replace(/<body([^>]*)>/, `<body$1>${banner}`), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'none'; img-src data:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; base-uri 'none'; form-action 'none'",
    },
  });
}
