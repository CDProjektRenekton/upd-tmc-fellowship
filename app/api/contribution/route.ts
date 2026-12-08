import { NextResponse } from 'next/server';
import { AirtableError, attachReceipt, ConfigError, findByRef } from '@/lib/airtable';
import { sameOrigin } from '@/lib/auth';
import { parseRef } from '@/lib/ticket';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const MAX_FILE = 3 * 1024 * 1024; // the form shrinks photos well below this
const MAX_RECEIPTS = 3;

/** What the file really is, from its first bytes, so a renamed file can't pass as an image. */
function sniff(buf: Buffer): { type: string; ext: string } | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { type: 'image/jpeg', ext: 'jpg' };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { type: 'image/png', ext: 'png' };
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return { type: 'image/webp', ext: 'webp' };
  if (buf.subarray(4, 8).toString('latin1') === 'ftyp' && /^(heic|heix|hevc|mif1|msf1)$/.test(buf.subarray(8, 12).toString('latin1'))) return { type: 'image/heic', ext: 'heic' };
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return { type: 'application/pdf', ext: 'pdf' };
  return null;
}

const fail = (status: number, message: string) => NextResponse.json({ ok: false, message }, { status });

/**
 * The form's optional contribution receipt. Sent right after the RSVP is saved, with the reference
 * number it was given; the file is attached to that RSVP in Airtable.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, 'Forbidden.');
  const raw = await req.text();
  if (raw.length > 4_300_000) return fail(413, 'That file is too large. Please attach a screenshot under 3 MB.');
  let body: { ref?: unknown; data?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return fail(400, 'Invalid request.');
  }
  const ref = typeof body.ref === 'string' ? parseRef(body.ref) : null;
  const data = typeof body.data === 'string' ? body.data.replace(/^data:[^,]*,/, '') : '';
  if (!ref || !data) return fail(400, 'Invalid request.');

  const buf = Buffer.from(data, 'base64');
  const kind = sniff(buf);
  if (!kind) return fail(415, 'Please attach a photo or screenshot (JPG or PNG) or a PDF of the receipt.');
  if (buf.length > MAX_FILE) return fail(413, 'That file is too large. Please attach a screenshot under 3 MB.');

  try {
    const reg = await findByRef(ref);
    if (!reg) return fail(404, 'We could not find that RSVP.');
    if (reg.receipts.length >= MAX_RECEIPTS) return fail(409, 'This RSVP already has its receipts.');
    await attachReceipt(reg.id, { contentType: kind.type, base64: buf.toString('base64'), filename: `${ref}-contribution.${kind.ext}` });
    console.info(`[contribution] receipt attached to ${ref}`);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[contribution]', e instanceof ConfigError || e instanceof AirtableError ? e.message : e);
    return fail(502, 'We could not save your receipt just now.');
  }
}
