import { NextResponse } from 'next/server';
import { AirtableError, ConfigError, findById, updateRegistration } from '@/lib/airtable';
import { isAuthenticated, sameOrigin } from '@/lib/auth';
import { ATTENDING, displayName } from '@/lib/config';
import { changedKeys, EDIT_KEYS, editFrom, normalizeEdit, validateEdit, type EditKey, type GuestEdit } from '@/lib/edit';
import { F } from '@/lib/fields';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'no-store' };
const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: noStore });

const NAME_KEYS = new Set<EditKey>(['prefix', 'prefixOther', 'firstName', 'middleInitial', 'lastName']);

/** Empty answers clear the cell. */
const orNull = (v: string) => v || null;

/** The Airtable column (and value) for each detail. */
const COLUMN: Record<EditKey, [string, (d: GuestEdit) => unknown]> = {
  prefix: [F.prefix, (d) => orNull(d.prefix)],
  prefixOther: [F.prefixOther, (d) => orNull(d.prefixOther)],
  firstName: [F.firstName, (d) => orNull(d.firstName)],
  middleInitial: [F.middleInitial, (d) => orNull(d.middleInitial)],
  lastName: [F.lastName, (d) => orNull(d.lastName)],
  email: [F.email, (d) => orNull(d.email)],
  contact: [F.contact, (d) => orNull(d.contact)],
  affiliations: [F.affiliations, (d) => d.affiliations],
  batch: [F.batch, (d) => orNull(d.batch)],
  attending: [F.attending, (d) => ATTENDING[d.attending]],
  dietary: [F.dietary, (d) => d.dietary],
  dietaryOther: [F.dietaryOther, (d) => orNull(d.dietaryOther)],
  dietaryNotes: [F.dietaryNotes, (d) => orNull(d.dietaryNotes)],
  memory: [F.memory, (d) => orNull(d.memory)],
  photosLink: [F.photosLink, (d) => orNull(d.photosLink)],
};

/**
 * Dashboard: edit a guest's details. The body carries only what the organizer changed, applied on
 * top of the record as it is in Airtable now, so two organizers editing different details of the
 * same guest don't undo each other. The reference number (in the QR code), check-in, consent and
 * receipts are not editable here.
 */
export async function PATCH(req: Request) {
  if (!sameOrigin(req)) return json({ message: 'Forbidden.' }, 403);
  if (!(await isAuthenticated())) return json({ message: 'Not signed in.' }, 401);
  const body = (await req.json().catch(() => ({}))) as {
    id?: unknown;
    changes?: unknown;
  };
  const id = typeof body.id === 'string' ? body.id : '';
  const sent = body.changes && typeof body.changes === 'object' ? (body.changes as Record<string, unknown>) : {};
  const changes = Object.fromEntries(EDIT_KEYS.filter((k) => k in sent).map((k) => [k, sent[k]]));

  try {
    const reg = await findById(id);
    if (!reg) return json({ message: 'This RSVP no longer exists. Refresh the dashboard.' }, 404);
    const before = editFrom(reg);
    const after = normalizeEdit({ ...before, ...changes });
    const errors = validateEdit(after);
    if (Object.keys(errors).length) return json({ message: 'Please check the highlighted details.', errors }, 400);

    const keys = changedKeys(before, after);
    const fields: Record<string, unknown> = Object.fromEntries(keys.map((k) => [COLUMN[k][0], COLUMN[k][1](after)]));
    // "Full Name" (printed on the invitation) follows the name parts, but only when one of them changed.
    const name = displayName(after);
    if (keys.some((k) => NAME_KEYS.has(k)) && name !== reg.name) fields[F.name] = name;
    if (!Object.keys(fields).length) return json({ ok: true, record: reg, changed: [] });

    const record = await updateRegistration(reg.id, fields);
    console.info('[registration] edited', reg.ref, Object.keys(fields).join(', '));
    return json({ ok: true, record, changed: keys });
  } catch (e) {
    console.error('[registration]', e instanceof AirtableError ? `${e.status} ${e.type}: ${e.message}` : e);
    const message =
      e instanceof ConfigError
        ? 'Airtable is not connected (AIRTABLE_TOKEN is missing in this deployment).'
        : e instanceof AirtableError && e.status === 429
          ? 'Airtable is receiving too many requests. Wait a few seconds, then save again.'
          : e instanceof AirtableError
            ? `Airtable could not save the changes: ${e.message}`
            : 'Could not reach Airtable. Check the connection and try again.';
    return json({ message }, 502);
  }
}
