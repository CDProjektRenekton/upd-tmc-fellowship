import 'server-only';
import ExcelJS from 'exceljs';
import { AFFILIATIONS, ATTENDING } from './config';
import { properName } from './names';
import { clean, isEmail } from './validation';

/**
 * Bulk registration from a sheet (.xlsx or .csv) uploaded on the dashboard. The first row that
 * names an email column is the header; columns are matched by name, in any order:
 *   Name (or First Name / Middle Initial / Last Name), Email — required
 *   Contact No., Batch, Affiliation, Attending — optional
 */

export const IMPORT_LIMIT = 1000;

export interface ImportRow {
  /** Row number in the sheet, for the preview. */
  line: number;
  name: string;
  firstName: string;
  middleInitial: string;
  lastName: string;
  email: string;
  contact: string;
  batch: string;
  affiliations: string[];
  attending: boolean;
}

export interface ParsedSheet {
  sheet: string;
  /** Which sheet header fed each field. */
  columns: Partial<Record<keyof typeof HEADERS, string>>;
  rows: ImportRow[];
  /** Rows that can't be imported, with the reason. */
  problems: { line: number; name: string; email: string; problem: string }[];
}

const HEADERS = {
  name: /^(full\s*)?name$|^(guest|participant|attendee|complete)\s*name$|^name\s*of/,
  firstName: /^first\s*name$|^given\s*name$/,
  middleInitial: /^middle\s*(initial|name)$|^m\.?\s*i\.?$/,
  lastName: /^(last|sur|family)\s*name$|^surname$/,
  email: /e-?\s*mail/,
  contact: /contact|phone|mobile|cell|tel/,
  batch: /batch|graduat|class\s*of|year/,
  affiliation: /affiliation|category|role/,
  attending: /attend|rsvp|going/,
};

type Cell = string;

// ---------------------------------------------------------------- reading the file

function cellText(v: ExcelJS.CellValue): Cell {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v);
  if (typeof v === 'string') return v;
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('text' in v && typeof v.text === 'string') return v.text; // hyperlink (e.g. a mailto: email)
    if ('richText' in v && Array.isArray(v.richText)) return v.richText.map((t) => t.text).join('');
    if ('result' in v) return cellText(v.result as ExcelJS.CellValue);
  }
  return String(v);
}

async function readXlsx(buf: Buffer): Promise<{ sheet: string; rows: Cell[][] }> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  // The first sheet that has anything in it.
  for (const ws of wb.worksheets) {
    const rows: Cell[][] = [];
    ws.eachRow({ includeEmpty: true }, (row, n) => {
      const values = (row.values as ExcelJS.CellValue[]).slice(1).map(cellText);
      rows[n - 1] = values;
    });
    if (rows.some((r) => r?.some((c) => c.trim()))) return { sheet: ws.name, rows: Array.from(rows, (r) => r ?? []) };
  }
  return { sheet: wb.worksheets[0]?.name ?? 'Sheet1', rows: [] };
}

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and line breaks inside quotes. Also semicolon- or tab-separated files. */
function readCsv(text: string): Cell[][] {
  const src = text.replace(/^﻿/, '');
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const sep = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows: Cell[][] = [];
  let row: Cell[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

// ---------------------------------------------------------------- tidying values

const MIXED = (s: string) => s !== s.toUpperCase() && s !== s.toLowerCase();
/** Keeps names typed in normal case as they are ("May-i", "McDonald"); fixes ALL CAPS and all lower case. */
const tidyName = (s: string) => {
  const v = clean(s);
  return MIXED(v) ? v : properName(v);
};

const PARTICLES = new Set(['de', 'del', 'dela', 'della', 'delos', 'des', 'di', 'da', 'du', 'la', 'las', 'los', 'san', 'santa', 'sta.', 'sto.', 'van', 'von', 'y']);
const INITIAL = /^\p{L}{1,2}\.$/u;

/**
 * "Juan Carlo L. Berja" → Juan Carlo / L / Berja; "Nelson John Luis D. De Vera" → … / D / De Vera;
 * "Norberto Jr. C. Locsin" → Norberto Jr. / C / Locsin; "Jan Benedict Nicolas" → Jan Benedict / – / Nicolas.
 */
export function splitName(full: string): { firstName: string; middleInitial: string; lastName: string } {
  const words = full.split(' ').filter(Boolean);
  if (words.length < 2) return { firstName: words[0] ?? '', middleInitial: '', lastName: '' };
  // The last initial that isn't the first word ("J. Alberto Abanilla" starts with one) and isn't the last.
  for (let i = words.length - 2; i >= 1; i--) {
    if (INITIAL.test(words[i]) && !/^(jr|sr)\.$/i.test(words[i])) {
      return { firstName: words.slice(0, i).join(' '), middleInitial: words[i].replace(/\./g, '').toUpperCase(), lastName: words.slice(i + 1).join(' ') };
    }
  }
  // No initial: the last word is the surname, with any "De", "Dela", "San"… in front of it.
  let start = words.length - 1;
  while (start > 1 && PARTICLES.has(words[start - 1].toLowerCase())) start--;
  return { firstName: words.slice(0, start).join(' '), middleInitial: '', lastName: words.slice(start).join(' ') };
}

/** 9171234567 (Excel drops the leading 0) → 0917 123 4567; +63 917… → 0917 …; anything else is kept as typed. */
export function tidyPhone(raw: string): string {
  const v = clean(raw, 40);
  const digits = v.replace(/\D/g, '');
  let local = '';
  if (/^9\d{9}$/.test(digits)) local = `0${digits}`;
  else if (/^09\d{9}$/.test(digits)) local = digits;
  else if (/^639\d{9}$/.test(digits)) local = `0${digits.slice(2)}`;
  return local ? `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}` : v;
}

function affiliationsFrom(raw: string): string[] {
  const out = new Set<string>();
  for (const part of raw.toLowerCase().split(/[;,/|·]+/)) {
    const p = part.trim();
    if (!p) continue;
    if (/student/.test(p)) out.add('Current Student');
    else if (/alum/.test(p)) out.add('Alumni');
    else if (/faculty|professor|lecturer|teacher/.test(p)) out.add('Faculty');
    else if (/staff|personnel|employee/.test(p)) out.add('Personnel');
  }
  return AFFILIATIONS.filter((a) => out.has(a));
}

const declines = (raw: string) => /^(no|n|false|0|not attending|declined?|cannot|can't|cant)\b/i.test(raw.trim()) || raw.trim() === ATTENDING.No;

// ---------------------------------------------------------------- the sheet

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9.\s-]/g, ' ').replace(/\s+/g, ' ').trim();

export async function parseSheet(buf: Buffer, filename: string): Promise<ParsedSheet> {
  const isCsv = /\.(csv|txt)$/i.test(filename) || !(buf[0] === 0x50 && buf[1] === 0x4b); // xlsx files are zip archives ("PK")
  const { sheet, rows } = isCsv ? { sheet: filename, rows: readCsv(buf.toString('utf8')) } : await readXlsx(buf);

  const headerAt = rows.findIndex((r) => r.some((c) => HEADERS.email.test(norm(c))));
  if (headerAt < 0) throw new ImportError('No “Email” column found. The first row should name the columns — at least Name and Email.');
  const header = rows[headerAt].map(norm);

  const columns: ParsedSheet['columns'] = {};
  const at: Partial<Record<keyof typeof HEADERS, number>> = {};
  // Most specific first, so "First Name" isn't taken as "Name" and "Email" isn't taken as anything else.
  for (const key of ['email', 'firstName', 'middleInitial', 'lastName', 'name', 'contact', 'batch', 'affiliation', 'attending'] as const) {
    const i = header.findIndex((h, idx) => h && HEADERS[key].test(h) && !Object.values(at).includes(idx));
    if (i >= 0) {
      at[key] = i;
      columns[key] = rows[headerAt][i].trim();
    }
  }
  if (at.name === undefined && at.firstName === undefined && at.lastName === undefined) throw new ImportError('No “Name” column found (or “First Name” and “Last Name”).');

  const get = (r: Cell[], key: keyof typeof HEADERS) => (at[key] === undefined ? '' : (r[at[key]!] ?? '').trim());
  const out: ParsedSheet = { sheet, columns, rows: [], problems: [] };
  for (let n = headerAt + 1; n < rows.length; n++) {
    const r = rows[n];
    if (!r.some((c) => c && c.trim())) continue;
    const line = n + 1;
    let name = tidyName(get(r, 'name'));
    let parts = splitName(name);
    if (at.firstName !== undefined || at.lastName !== undefined) {
      parts = { firstName: tidyName(get(r, 'firstName')), middleInitial: get(r, 'middleInitial').replace(/[^\p{L}]/gu, '').toUpperCase().slice(0, 3), lastName: tidyName(get(r, 'lastName')) };
      if (!name) name = [parts.firstName, parts.middleInitial && `${parts.middleInitial}.`, parts.lastName].filter(Boolean).join(' ');
    }
    const email = clean(get(r, 'email')).replace(/^mailto:/i, '').toLowerCase();
    const row: ImportRow = {
      line,
      name,
      ...parts,
      email,
      contact: tidyPhone(get(r, 'contact')),
      batch: clean(get(r, 'batch')),
      affiliations: affiliationsFrom(get(r, 'affiliation')),
      attending: !declines(get(r, 'attending')),
    };
    const problem = !name ? 'No name' : !email ? 'No email address' : !isEmail(email) ? 'Email address looks wrong' : name.length > 120 ? 'Name is too long' : '';
    if (problem) out.problems.push({ line, name, email, problem });
    else out.rows.push(row);
    if (out.rows.length + out.problems.length > IMPORT_LIMIT) throw new ImportError(`That sheet has more than ${IMPORT_LIMIT} rows. Split it into smaller files.`);
  }
  return out;
}

export class ImportError extends Error {}
