import { NextResponse } from 'next/server';
import { AirtableError, ConfigError, listRegistrations } from '@/lib/airtable';
import { isAuthenticated, sameOrigin } from '@/lib/auth';
import { ImportError, parseSheet } from '@/lib/import';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const noStore = { 'Cache-Control': 'no-store' };
const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Dashboard → Import guests, step 1: reads the uploaded sheet and says what would happen to each row
 * (new, already registered, listed twice). Saves nothing.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ message: 'Forbidden.' }, { status: 403, headers: noStore });
  if (!(await isAuthenticated())) return NextResponse.json({ message: 'Not signed in.' }, { status: 401, headers: noStore });

  let file: File | null = null;
  try {
    const form = await req.formData();
    const f = form.get('file');
    file = f instanceof File ? f : null;
  } catch {
    /* not a form upload */
  }
  if (!file || !file.size) return NextResponse.json({ message: 'Choose an Excel (.xlsx) or CSV file.' }, { status: 400, headers: noStore });
  if (file.size > MAX_BYTES) return NextResponse.json({ message: 'That file is too large (over 4 MB).' }, { status: 413, headers: noStore });
  if (!/\.(xlsx|csv|txt)$/i.test(file.name)) return NextResponse.json({ message: 'Use an Excel workbook (.xlsx) or a CSV file. Older .xls files: open in Excel and save as .xlsx.' }, { status: 400, headers: noStore });

  try {
    const sheet = await parseSheet(Buffer.from(await file.arrayBuffer()), file.name);
    const existing = await listRegistrations();
    const byEmail = new Map(existing.filter((r) => r.email).map((r) => [r.email.trim().toLowerCase(), r]));
    const seen = new Set<string>();
    const rows = sheet.rows.map((r) => {
      const found = byEmail.get(r.email);
      const status = found ? 'existing' : seen.has(r.email) ? 'repeat' : 'new';
      seen.add(r.email);
      return { ...r, status, existingRef: found?.ref ?? '' };
    });
    return NextResponse.json({ ok: true, file: file.name, sheet: sheet.sheet, columns: sheet.columns, rows, problems: sheet.problems }, { headers: noStore });
  } catch (e) {
    if (e instanceof ImportError) return NextResponse.json({ message: e.message }, { status: 400, headers: noStore });
    if (e instanceof ConfigError || e instanceof AirtableError) {
      console.error('[import/preview] Airtable:', e.message);
      return NextResponse.json({ message: 'Could not check the existing RSVPs in Airtable. Try again.' }, { status: 502, headers: noStore });
    }
    console.error('[import/preview]', e);
    return NextResponse.json({ message: 'That file could not be read. Save it as .xlsx or .csv and try again.' }, { status: 400, headers: noStore });
  }
}
