import 'server-only';
import { F, FIELD_SPECS } from './fields';
import type { Receipt, Registration, SchemaStatus } from './types';

const API = 'https://api.airtable.com/v0';
export const DEFAULT_TABLE_NAME = 'Fellowship RSVPs';
// The "UP TMC Fellowship" base. Its ID is not secret, so it is built in; only the token has to be
// provided through the environment. The table is found by name (or AIRTABLE_TABLE_ID).
const DEFAULT_BASE_ID = 'apphDT1al9Fq75L6t';

/** Accepted names for the token, so a slightly different variable name in Vercel still works. */
export const TOKEN_ENV_NAMES = ['AIRTABLE_TOKEN', 'AIRTABLE_PAT', 'AIRTABLE_ACCESS_TOKEN', 'AIRTABLE_API_KEY'];

/** Reads the first non-empty variable, tolerating stray spaces or quotes pasted into Vercel. */
function readEnv(names: string[]) {
  for (const n of names) {
    const v = process.env[n]?.trim().replace(/^["']|["']$/g, '').trim();
    if (v) return { name: n, value: v };
  }
  return null;
}

export class AirtableError extends Error {
  constructor(
    public status: number,
    public type: string,
    message: string,
  ) {
    super(message);
  }
}

export class ConfigError extends Error {}

function config() {
  const token = readEnv(TOKEN_ENV_NAMES)?.value;
  const baseId = readEnv(['AIRTABLE_BASE_ID', 'AIRTABLE_BASE'])?.value ?? DEFAULT_BASE_ID;
  const table = readEnv(['AIRTABLE_TABLE_ID', 'AIRTABLE_TABLE_NAME', 'AIRTABLE_TABLE'])?.value ?? DEFAULT_TABLE_NAME;
  if (!token) throw new ConfigError('AIRTABLE_TOKEN is not set in this deployment.');
  return { token, baseId, table };
}

export interface ConnectionStatus {
  ok: boolean;
  tokenVariable: string | null;
  usingDefaultBase: boolean;
  problem?: string;
}

/** Checks the Airtable connection without exposing any secret values. */
export async function connectionStatus(): Promise<ConnectionStatus> {
  const tokenVar = readEnv(TOKEN_ENV_NAMES);
  const usingDefaultBase = !readEnv(['AIRTABLE_BASE_ID', 'AIRTABLE_BASE']);
  if (!tokenVar) {
    return {
      ok: false,
      tokenVariable: null,
      usingDefaultBase,
      problem: 'AIRTABLE_TOKEN is missing. Add it in Vercel → Settings → Environment Variables, then redeploy.',
    };
  }
  if (!tokenVar.value.startsWith('pat')) {
    return {
      ok: false,
      tokenVariable: tokenVar.name,
      usingDefaultBase,
      problem: `${tokenVar.name} does not look like an Airtable personal access token (it should start with "pat").`,
    };
  }
  try {
    await allTables();
    return { ok: true, tokenVariable: tokenVar.name, usingDefaultBase };
  } catch (e) {
    const problem =
      e instanceof AirtableError
        ? e.status === 401
          ? 'Airtable rejected the token (it may be revoked or mistyped).'
          : e.status === 403 || e.status === 404
            ? 'The token cannot access the UP TMC Fellowship base. Edit the token in Airtable and add the base under "Access".'
            : `Airtable error ${e.status} ${e.type}.`
        : 'Could not reach Airtable.';
    return { ok: false, tokenVariable: tokenVar.name, usingDefaultBase, problem };
  }
}

async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const { token } = config();
  const res = await fetch(`${API}${path}`, {
    method: init.method ?? 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const err = json.error as { type?: string; message?: string } | string | undefined;
    const type = typeof err === 'string' ? err : (err?.type ?? 'UNKNOWN');
    const message = typeof err === 'object' && err?.message ? err.message : `Airtable request failed (${res.status})`;
    throw new AirtableError(res.status, type, message);
  }
  return json as T;
}

// ---------------------------------------------------------------- schema

interface MetaField {
  id: string;
  name: string;
  type: string;
}
interface MetaTable {
  id: string;
  name: string;
  primaryFieldId: string;
  fields: MetaField[];
}

async function allTables() {
  const { tables } = await request<{ tables: MetaTable[] }>(`/meta/bases/${config().baseId}/tables`);
  return tables;
}

function rsvpTable(tables: MetaTable[]) {
  const { table } = config();
  return tables.find((t) => t.id === table || t.name === table) ?? tables.find((t) => t.name === DEFAULT_TABLE_NAME);
}

export async function getSchemaStatus(): Promise<SchemaStatus> {
  try {
    const t = rsvpTable(await allTables());
    if (!t) return { ok: false, missing: [`${DEFAULT_TABLE_NAME} (table)`] };
    const names = new Set(t.fields.map((f) => f.name));
    const missing = FIELD_SPECS.filter((f) => !names.has(f.name)).map((f) => f.name);
    return { ok: missing.length === 0, tableName: t.name, missing };
  } catch (e) {
    return { ok: true, missing: [], error: e instanceof Error ? e.message : String(e) };
  }
}

export interface SetupReport {
  tableId: string;
  tableName: string;
  createdTable: boolean;
  createdFields: string[];
  typeMismatches: string[];
}

/**
 * Creates the RSVP table (or any missing columns) in Airtable. Safe to run repeatedly: existing
 * columns and records are never changed.
 */
export async function ensureSchema(): Promise<SetupReport> {
  const { baseId, table } = config();
  const tables = await allTables();
  const existing = rsvpTable(tables);

  if (!existing) {
    const created = await request<MetaTable>(`/meta/bases/${baseId}/tables`, {
      method: 'POST',
      body: {
        name: table.startsWith('tbl') ? DEFAULT_TABLE_NAME : table,
        description: 'RSVPs from the UPD TMC Fellowship registration form. Managed by the website — please keep the column names.',
        fields: FIELD_SPECS,
      },
    });
    return { tableId: created.id, tableName: created.name, createdTable: true, createdFields: FIELD_SPECS.map((f) => f.name), typeMismatches: [] };
  }

  const byName = new Map(existing.fields.map((f) => [f.name, f]));
  const report: SetupReport = { tableId: existing.id, tableName: existing.name, createdTable: false, createdFields: [], typeMismatches: [] };
  for (const spec of FIELD_SPECS) {
    const found = byName.get(spec.name);
    if (found) {
      if (found.type !== spec.type) report.typeMismatches.push(`${spec.name} (is ${found.type}, expected ${spec.type})`);
      continue;
    }
    await request(`/meta/bases/${baseId}/tables/${existing.id}/fields`, { method: 'POST', body: spec });
    report.createdFields.push(spec.name);
  }
  return report;
}

// ---------------------------------------------------------------- records

type Fields = Record<string, unknown>;
interface AirtableRecord {
  id: string;
  createdTime: string;
  fields: Fields;
}

const SELF_HEAL_ERRORS = new Set(['UNKNOWN_FIELD_NAME', 'TABLE_NOT_FOUND', 'NOT_FOUND', 'INVALID_PERMISSIONS_OR_MODEL_NOT_FOUND']);

/** Runs a write; if the table or a column is missing, creates them once and tries again. */
async function withSchema<T>(write: (table: string) => Promise<T>): Promise<T> {
  try {
    return await write(config().table);
  } catch (e) {
    if (!(e instanceof AirtableError) || !SELF_HEAL_ERRORS.has(e.type)) throw e;
    const report = await ensureSchema();
    return write(report.tableId);
  }
}

/** Saves one RSVP and returns its record. */
export async function createRegistration(fields: Fields): Promise<Registration> {
  return (await createRegistrations([fields]))[0];
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Saves many RSVPs (an imported sheet), ten per request as Airtable allows, a little apart to stay
 * under its limit of five requests a second. Returns the saved records in the same order.
 */
export async function createRegistrations(rows: Fields[]): Promise<Registration[]> {
  const { baseId } = config();
  const out: Registration[] = [];
  for (let i = 0; i < rows.length; i += 10) {
    if (i) await pause(250);
    const page = await withSchema((t) =>
      request<{ records: AirtableRecord[] }>(`/${baseId}/${encodeURIComponent(t)}`, {
        method: 'POST',
        body: { records: rows.slice(i, i + 10).map((fields) => ({ fields })), typecast: true },
      }),
    );
    out.push(...page.records.map(toRegistration));
  }
  return out;
}

/** Stamps "Invitation Emailed At" after an email goes out. */
export async function markEmailed(id: string): Promise<void> {
  if (!RECORD_ID.test(id)) return;
  const { baseId } = config();
  await withSchema((t) =>
    request(`/${baseId}/${encodeURIComponent(t)}/${id}`, { method: 'PATCH', body: { fields: { [F.emailedAt]: new Date().toISOString() } } }),
  );
}

/**
 * Attaches a file (the contribution receipt) to an RSVP. Airtable takes the file itself, up to 5 MB,
 * through its upload endpoint, so nothing has to be hosted elsewhere first.
 */
export async function attachReceipt(id: string, file: { contentType: string; base64: string; filename: string }): Promise<void> {
  if (!RECORD_ID.test(id)) throw new AirtableError(404, 'NOT_FOUND', 'Unknown record.');
  const { token, baseId } = config();
  const upload = async () => {
    const res = await fetch(`https://content.airtable.com/v0/${baseId}/${id}/${encodeURIComponent(F.receipt)}/uploadAttachment`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contentType: file.contentType, file: file.base64, filename: file.filename }),
      cache: 'no-store',
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: { type?: string; message?: string } | string };
      const err = json.error;
      throw new AirtableError(res.status, typeof err === 'string' ? err : (err?.type ?? 'UNKNOWN'), typeof err === 'object' && err?.message ? err.message : `Upload failed (${res.status})`);
    }
  };
  try {
    await upload();
  } catch (e) {
    // The column may not exist yet: create it, then try once more.
    if (!(e instanceof AirtableError) || e.status >= 500 || e.status === 401) throw e;
    await ensureSchema();
    await upload();
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
function receipts(v: unknown): Receipt[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((a): a is { url: string; filename?: string; type?: string; thumbnails?: { large?: { url?: string } } } => Boolean(a && typeof a === 'object' && typeof a.url === 'string'))
    .map((a) => ({ url: a.url, filename: a.filename ?? 'receipt', type: a.type ?? '', thumb: a.thumbnails?.large?.url }));
}
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : typeof v === 'string' && v ? [v] : []);

function toRegistration(r: AirtableRecord): Registration {
  const f = r.fields;
  const reg: Registration = {
    id: r.id,
    ref: str(f[F.ref]),
    submittedAt: str(f[F.submittedAt]) || r.createdTime,
    name: str(f[F.name]),
    prefix: str(f[F.prefix]),
    prefixOther: str(f[F.prefixOther]),
    firstName: str(f[F.firstName]),
    middleInitial: str(f[F.middleInitial]),
    lastName: str(f[F.lastName]),
    email: str(f[F.email]),
    affiliations: list(f[F.affiliations]),
    batch: str(f[F.batch]),
    attending: str(f[F.attending]),
    dietary: list(f[F.dietary]),
    dietaryOther: str(f[F.dietaryOther]),
    dietaryNotes: str(f[F.dietaryNotes]),
    memory: str(f[F.memory]),
    photosLink: str(f[F.photosLink]),
    consent: str(f[F.consent]),
    attended: f[F.attended] === true,
    checkedInAt: str(f[F.checkedInAt]),
    contact: str(f[F.contact]),
    source: str(f[F.source]),
    emailedAt: str(f[F.emailedAt]),
    receipts: receipts(f[F.receipt]),
  };
  // A row typed into Airtable by hand may have only the name parts.
  if (!reg.name) reg.name = [reg.prefix === 'Other' ? reg.prefixOther : reg.prefix, reg.firstName, reg.middleInitial, reg.lastName].filter(Boolean).join(' ');
  return reg;
}

const RECORD_ID = /^rec[A-Za-z0-9]{14}$/;
// Reference numbers only ever contain A–Z, 0–9 and dashes; anything else never reaches the formula.
const SAFE_REF = /^[A-Z0-9-]{1,32}$/;

/** The RSVP with this exact reference number, or null if there is none. */
export async function findByRef(ref: string): Promise<Registration | null> {
  if (!SAFE_REF.test(ref)) return null;
  const { baseId, table } = config();
  const q = new URLSearchParams({ filterByFormula: `UPPER(TRIM({${F.ref}}))='${ref}'`, maxRecords: '1' });
  const page = await request<{ records: AirtableRecord[] }>(`/${baseId}/${encodeURIComponent(table)}?${q}`);
  return page.records[0] ? toRegistration(page.records[0]) : null;
}

/** One RSVP by its Airtable record ID (used when the desk finds someone by name). */
export async function findById(id: string): Promise<Registration | null> {
  if (!RECORD_ID.test(id)) return null;
  const { baseId, table } = config();
  try {
    return toRegistration(await request<AirtableRecord>(`/${baseId}/${encodeURIComponent(table)}/${id}`));
  } catch (e) {
    if (e instanceof AirtableError && e.status === 404) return null;
    throw e;
  }
}

/** Ticks (or clears) "Attended" and stamps "Checked In At". */
export async function setAttendance(id: string, attended: boolean): Promise<Registration> {
  if (!RECORD_ID.test(id)) throw new AirtableError(404, 'NOT_FOUND', 'Unknown record.');
  const { baseId } = config();
  return toRegistration(
    await withSchema((t) =>
      request<AirtableRecord>(`/${baseId}/${encodeURIComponent(t)}/${id}`, {
        method: 'PATCH',
        body: { fields: { [F.attended]: attended, [F.checkedInAt]: attended ? new Date().toISOString() : null } },
      }),
    ),
  );
}

/** Changes some of an RSVP's columns (an organizer editing a guest's details) and returns the record. */
export async function updateRegistration(id: string, fields: Fields): Promise<Registration> {
  if (!RECORD_ID.test(id)) throw new AirtableError(404, 'NOT_FOUND', 'Unknown record.');
  const { baseId } = config();
  return toRegistration(
    await withSchema((t) =>
      request<AirtableRecord>(`/${baseId}/${encodeURIComponent(t)}/${id}`, { method: 'PATCH', body: { fields, typecast: true } }),
    ),
  );
}

/** Every RSVP in the table, newest first. Blank rows (e.g. Airtable's starter rows) are skipped. */
export async function listRegistrations(): Promise<Registration[]> {
  const { baseId, table } = config();
  const out: Registration[] = [];
  let offset: string | undefined;
  do {
    const q = new URLSearchParams({ pageSize: '100' });
    if (offset) q.set('offset', offset);
    const page = await request<{ records: AirtableRecord[]; offset?: string }>(`/${baseId}/${encodeURIComponent(table)}?${q}`);
    for (const rec of page.records) {
      const reg = toRegistration(rec);
      if (reg.ref || reg.name || reg.email) out.push(reg);
    }
    offset = page.offset;
  } while (offset);
  return out.sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));
}
