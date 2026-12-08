import 'server-only';
import ExcelJS from 'exceljs';
import { EVENT, isAttending, venueFull } from './config';
import { affiliationLabel, computeStats, dietarySummary, duplicateKey, findDuplicates, formatDateTime, hasDietaryNeeds, rsvpShort } from './stats';
import type { Registration } from './types';

type Row = Record<string, string | number>;

const REG_HEADERS = [
  'Reference No.',
  'Submitted At',
  'Full Name',
  'Prefix',
  'First Name',
  'Middle Initial',
  'Last Name',
  'Email Address',
  'Contact No.',
  'Affiliation',
  'Graduation / Batch Year',
  'Attending',
  'Dietary Restrictions',
  'Other Dietary Requirements',
  'TMC Memory',
  'Photos Link',
  'Data Privacy Consent',
  'Contribution Receipt',
  'Source',
  'Invitation Emailed At',
  'Checked In',
  'Checked In At',
  'Possible Duplicate',
];

function registrationRows(rows: Registration[]): Row[] {
  const dups = findDuplicates(rows);
  return rows.map((r) => ({
    'Reference No.': r.ref,
    'Submitted At': formatDateTime(r.submittedAt),
    'Full Name': r.name,
    Prefix: r.prefix === 'Other' ? r.prefixOther || 'Other' : r.prefix,
    'First Name': r.firstName,
    'Middle Initial': r.middleInitial,
    'Last Name': r.lastName,
    'Email Address': r.email,
    'Contact No.': r.contact,
    Affiliation: r.affiliations.join('; '),
    'Graduation / Batch Year': r.batch,
    Attending: rsvpShort(r),
    'Dietary Restrictions': r.dietary.map((d) => (d === 'Other' && r.dietaryOther ? `Other: ${r.dietaryOther}` : d)).join('; '),
    'Other Dietary Requirements': r.dietaryNotes,
    'TMC Memory': r.memory,
    'Photos Link': r.photosLink,
    'Data Privacy Consent': r.consent,
    // Airtable's file links expire after a few hours, so the export says whether there is one; open it from the dashboard.
    'Contribution Receipt': r.receipts.length ? `Yes (${r.receipts.map((x) => x.filename).join('; ')})` : '',
    Source: r.source,
    'Invitation Emailed At': formatDateTime(r.emailedAt),
    'Checked In': r.attended ? 'Yes' : '',
    'Checked In At': r.attended ? formatDateTime(r.checkedInAt) : '',
    'Possible Duplicate': dups.has(duplicateKey(r)) ? 'Yes' : '',
  }));
}

const byLastName = (a: Registration, b: Registration) =>
  (a.lastName || a.name).localeCompare(b.lastName || b.name, 'en', { sensitivity: 'base' }) ||
  a.firstName.localeCompare(b.firstName, 'en', { sensitivity: 'base' });

const ATTENDANCE_HEADERS = ['No.', 'Last Name', 'First Name', 'Full Name', 'Affiliation', 'Batch / Year', 'Dietary Needs', 'Reference No.', 'Checked In', 'Signature'];

/** Alphabetical sign-in sheet for the door — guests who said they are attending. */
function attendanceRows(rows: Registration[]): Row[] {
  return rows
    .filter(isAttending)
    .sort(byLastName)
    .map((r, i) => ({
      'No.': i + 1,
      'Last Name': r.lastName,
      'First Name': r.firstName,
      'Full Name': r.name,
      Affiliation: affiliationLabel(r),
      'Batch / Year': r.batch,
      'Dietary Needs': dietarySummary(r),
      'Reference No.': r.ref,
      'Checked In': r.attended ? formatDateTime(r.checkedInAt) || 'Yes' : '',
      Signature: '',
    }));
}

const CATERING_HEADERS = ['No.', 'Full Name', 'Dietary Restrictions', 'Other Dietary Requirements', 'Reference No.'];

/** For the caterer: attending guests with a restriction, allergy or note. */
function cateringRows(rows: Registration[]): Row[] {
  return rows
    .filter((r) => isAttending(r) && hasDietaryNeeds(r))
    .sort(byLastName)
    .map((r, i) => ({
      'No.': i + 1,
      'Full Name': r.name,
      'Dietary Restrictions': r.dietary.filter((d) => d !== 'None').map((d) => (d === 'Other' && r.dietaryOther ? `Other: ${r.dietaryOther}` : d)).join('; '),
      'Other Dietary Requirements': r.dietaryNotes,
      'Reference No.': r.ref,
    }));
}

const MEMORY_HEADERS = ['No.', 'TMC Memory', 'Full Name', 'Affiliation', 'Batch / Year', 'Photos Link', 'Submitted At'];

/** Memories and photo links, for the slideshow team. */
function memoryRows(rows: Registration[]): Row[] {
  return rows
    .filter((r) => r.memory || r.photosLink)
    .map((r, i) => ({
      'No.': i + 1,
      'TMC Memory': r.memory,
      'Full Name': r.name,
      Affiliation: affiliationLabel(r),
      'Batch / Year': r.batch,
      'Photos Link': r.photosLink,
      'Submitted At': formatDateTime(r.submittedAt),
    }));
}

// ---------------------------------------------------------------- CSV

function csvCell(v: string | number) {
  let s = String(v ?? '');
  // Neutralise spreadsheet formulas (CSV injection).
  if (/^[=@+\-\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(rows: Row[], headers: string[]) {
  const lines = [headers.map(csvCell).join(',')];
  for (const r of rows) lines.push(headers.map((h) => csvCell(r[h] ?? '')).join(','));
  // BOM so Excel opens Ñ / ñ correctly.
  return `﻿${lines.join('\r\n')}\r\n`;
}

export const registrationsCsv = (rows: Registration[]) => toCsv(registrationRows(rows), REG_HEADERS);
export const attendanceCsv = (rows: Registration[]) => toCsv(attendanceRows(rows), ATTENDANCE_HEADERS);
export const cateringCsv = (rows: Registration[]) => toCsv(cateringRows(rows), CATERING_HEADERS);
export const memoriesCsv = (rows: Registration[]) => toCsv(memoryRows(rows), MEMORY_HEADERS);

// ---------------------------------------------------------------- Excel

const WINE = 'FF5E0B18';
const RED = 'FFB51F2E';
const GOLD = 'FFB8862B';
const TINT = 'FFFBF5E9';
const BORDER = { style: 'thin' as const, color: { argb: 'FFE8DCC2' } };

function addTableSheet(wb: ExcelJS.Workbook, name: string, rows: Row[], headers: string[], widths: Record<string, number> = {}) {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }], properties: { tabColor: { argb: GOLD } } });
  ws.columns = headers.map((h) => ({ header: h, key: h, width: widths[h] ?? Math.min(Math.max(h.length + 4, 14), 40) }));
  for (const r of rows) ws.addRow(r);
  const header = ws.getRow(1);
  header.height = 30;
  header.eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFF6DF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WINE } };
    c.alignment = { vertical: 'middle', wrapText: true };
  });
  ws.eachRow((row, i) => {
    if (i === 1) return;
    row.alignment = { vertical: 'top', wrapText: true };
    row.eachCell({ includeEmpty: true }, (c) => {
      c.border = { bottom: BORDER };
      if (i % 2 === 0) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TINT } };
    });
  });
  if (rows.length) ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
  return ws;
}

export async function buildWorkbook(rows: Registration[], filterLabel: string) {
  const wb = new ExcelJS.Workbook();
  wb.creator = EVENT.organizer;
  wb.created = new Date();
  const stats = computeStats(rows);

  const ws = wb.addWorksheet('Summary', { properties: { tabColor: { argb: RED } } });
  ws.columns = [{ width: 46 }, { width: 16 }, { width: 16 }, { width: 16 }];
  let top = 1;
  const line = (text: string, font: Partial<ExcelJS.Font>) => {
    const c = ws.getCell(`A${top}`);
    c.value = text;
    c.font = font;
    ws.mergeCells(`A${top}:D${top}`);
    top += 1;
  };
  line('UPD TECHNOLOGY MANAGEMENT CENTER', { bold: true, size: 10, color: { argb: GOLD } });
  line(EVENT.name.toUpperCase(), { bold: true, size: 18, color: { argb: WINE } });
  line(EVENT.tagline, { italic: true, size: 10, color: { argb: 'FF6B4B3E' } });
  line(`${EVENT.weekday}, ${EVENT.dateEn} · ${EVENT.time} · ${venueFull()}`, { size: 10, color: { argb: 'FF6B4B3E' } });
  line(`Generated ${formatDateTime(new Date().toISOString())} · ${filterLabel}`, { italic: true, size: 9, color: { argb: 'FF8A7A70' } });
  top += 1;

  const section = (title: string, headers: string[], body: (string | number)[][]) => {
    const t = ws.getCell(`A${top}`);
    t.value = title;
    t.font = { bold: true, size: 12, color: { argb: RED } };
    top += 1;
    const h = ws.getRow(top);
    headers.forEach((v, i) => {
      const c = h.getCell(i + 1);
      c.value = v;
      c.font = { bold: true, color: { argb: 'FFFFF6DF' } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WINE } };
    });
    top += 1;
    for (const r of body) {
      const row = ws.getRow(top);
      r.forEach((v, i) => {
        const c = row.getCell(i + 1);
        c.value = v;
        c.border = { bottom: BORDER };
      });
      top += 1;
    }
    top += 1;
  };

  const share = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : '0%');
  section('Key figures', ['Metric', 'Value'], [
    ['RSVPs received', stats.total],
    ['Attending', stats.attending],
    ['Cannot make it', stats.declined],
    ['Checked in at the door', stats.attended],
    ['Attending guests with dietary needs', stats.dietaryNeeds],
    ['TMC memories shared', stats.memories],
    ['Photo links shared for the slideshow', stats.photoLinks],
    ['Possible duplicate RSVPs (same email)', stats.duplicates],
  ]);
  section(
    'Affiliation (check all that apply)',
    ['Affiliation', 'RSVPs', 'Attending', 'Share of RSVPs'],
    stats.byAffiliation.map((a) => [a.label, a.count, a.attending, share(a.count, stats.total)]),
  );
  section('Dietary restrictions (attending guests)', ['Restriction', 'Guests', 'Share'], [
    ...stats.byDietary.map((d) => [d.label, d.count, share(d.count, stats.attending)]),
    ...stats.dietaryOthers.map((o) => [`  “${o}”`, '', '']),
  ]);
  if (stats.byBatch.length) section('Students and alumni by year', ['Year', 'RSVPs'], stats.byBatch.map((b) => [b.label, b.count]));

  addTableSheet(wb, 'RSVPs', registrationRows(rows), REG_HEADERS, {
    'Reference No.': 17,
    'Submitted At': 22,
    'Full Name': 30,
    'Email Address': 30,
    Affiliation: 24,
    'Graduation / Batch Year': 26,
    Attending: 16,
    'Dietary Restrictions': 28,
    'Other Dietary Requirements': 36,
    'TMC Memory': 60,
    'Photos Link': 40,
    'Checked In At': 22,
  });
  const att = addTableSheet(wb, 'Attendance Sheet', attendanceRows(rows), ATTENDANCE_HEADERS, {
    'No.': 6,
    'Last Name': 18,
    'First Name': 18,
    'Full Name': 30,
    Affiliation: 22,
    'Batch / Year': 22,
    'Dietary Needs': 30,
    'Reference No.': 17,
    'Checked In': 22,
    Signature: 26,
  });
  att.eachRow((row, i) => {
    if (i > 1) row.height = 26;
  });
  addTableSheet(wb, 'Catering', cateringRows(rows), CATERING_HEADERS, {
    'No.': 6,
    'Full Name': 30,
    'Dietary Restrictions': 34,
    'Other Dietary Requirements': 50,
    'Reference No.': 17,
  });
  addTableSheet(wb, 'Memories & Photos', memoryRows(rows), MEMORY_HEADERS, {
    'No.': 6,
    'TMC Memory': 70,
    'Full Name': 28,
    Affiliation: 22,
    'Batch / Year': 22,
    'Photos Link': 44,
    'Submitted At': 22,
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}
