import { NextResponse } from 'next/server';
import { AirtableError, ConfigError, createRegistrations, listRegistrations } from '@/lib/airtable';
import { isAuthenticated, sameOrigin } from '@/lib/auth';
import { AFFILIATIONS, ATTENDING } from '@/lib/config';
import { F, SOURCES } from '@/lib/fields';
import { IMPORT_LIMIT } from '@/lib/import';
import { makeRef } from '@/lib/refs';
import { clean, isEmail, LIMITS } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const noStore = { 'Cache-Control': 'no-store' };

/**
 * Dashboard → Import guests, step 2: saves the rows from the preview as RSVPs, each with its own
 * reference number and QR code. Anyone whose email is already registered is skipped, so running the
 * same sheet twice adds no one twice. No email is sent here.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ message: 'Forbidden.' }, { status: 403, headers: noStore });
  if (!(await isAuthenticated())) return NextResponse.json({ message: 'Not signed in.' }, { status: 401, headers: noStore });

  const raw = await req.text();
  if (raw.length > 1_500_000) return NextResponse.json({ message: 'Too many rows at once.' }, { status: 413, headers: noStore });
  let body: { rows?: unknown; affiliation?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ message: 'Invalid request.' }, { status: 400, headers: noStore });
  }
  const input = Array.isArray(body.rows) ? body.rows.slice(0, IMPORT_LIMIT) : [];
  const fallback = AFFILIATIONS.find((a) => a === body.affiliation);

  try {
    const existing = await listRegistrations();
    const emails = new Set(existing.map((r) => r.email.trim().toLowerCase()).filter(Boolean));
    const refs = new Set(existing.map((r) => r.ref));
    const skipped: { line: number; name: string; email: string; reason: string }[] = [];
    const records: Record<string, unknown>[] = [];
    const now = new Date().toISOString();

    for (const item of input as Record<string, unknown>[]) {
      const line = typeof item?.line === 'number' ? item.line : 0;
      const name = clean(item?.name);
      const email = clean(item?.email).toLowerCase();
      if (!name || name.length > LIMITS.short || !isEmail(email)) {
        skipped.push({ line, name, email, reason: 'Missing name or a valid email' });
        continue;
      }
      if (emails.has(email)) {
        skipped.push({ line, name, email, reason: 'Already registered' });
        continue;
      }
      emails.add(email);
      const ref = makeRef(refs);
      refs.add(ref);
      const affiliations = Array.isArray(item.affiliations) ? AFFILIATIONS.filter((a) => (item.affiliations as unknown[]).includes(a)) : [];
      if (!affiliations.length && fallback) affiliations.push(fallback);
      const fields: Record<string, unknown> = {
        [F.ref]: ref,
        [F.submittedAt]: now,
        [F.name]: name,
        [F.firstName]: clean(item.firstName),
        [F.middleInitial]: clean(item.middleInitial, 10).slice(0, 3),
        [F.lastName]: clean(item.lastName),
        [F.email]: email,
        [F.contact]: clean(item.contact, 40),
        [F.affiliations]: affiliations,
        [F.batch]: clean(item.batch),
        [F.attending]: item.attending === false ? ATTENDING.No : ATTENDING.Yes,
        [F.source]: SOURCES.imported,
      };
      for (const k of Object.keys(fields)) {
        const v = fields[k];
        if (v === '' || (Array.isArray(v) && v.length === 0)) delete fields[k];
      }
      records.push(fields);
    }

    const created = records.length ? await createRegistrations(records) : [];
    console.info(`[import] ${created.length} imported, ${skipped.length} skipped`);
    return NextResponse.json(
      { ok: true, created: created.map((r) => ({ id: r.id, ref: r.ref, name: r.name, email: r.email, attending: r.attending === ATTENDING.Yes })), skipped },
      { headers: noStore },
    );
  } catch (e) {
    const message =
      e instanceof ConfigError
        ? e.message
        : e instanceof AirtableError
          ? `Airtable (${e.status} ${e.type}): ${e.message}`
          : 'The import could not be finished.';
    console.error('[import/commit]', e);
    return NextResponse.json({ message }, { status: 502, headers: noStore });
  }
}
