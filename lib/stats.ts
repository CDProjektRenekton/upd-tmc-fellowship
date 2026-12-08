// Filtering and summary statistics shared by the dashboard and the export endpoint,
// so the numbers on screen always match the downloaded file.
import { AFFILIATIONS, ATTENDING, DIETARY, isAttending } from './config';
import type { Registration } from './types';

export type RangeKey = 'all' | 'today' | '7d' | '30d';

export interface Filters {
  q: string;
  /** "yes" = attending, "no" = cannot make it */
  rsvp: '' | 'yes' | 'no';
  affiliation: string;
  dietary: string;
  /** Has a memory / a photo link */
  photos: '' | 'yes' | 'no';
  /** Checked in at the event (the Attended box in Airtable). */
  attended: '' | 'yes' | 'no';
  range: RangeKey;
}

export const EMPTY_FILTERS: Filters = { q: '', rsvp: '', affiliation: '', dietary: '', photos: '', attended: '', range: 'all' };

export const RANGE_LABELS: Record<RangeKey, string> = {
  all: 'All time',
  today: 'Today',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
};

const manilaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' });

/** YYYY-MM-DD in Philippine time. */
export function dayKey(iso: string | Date) {
  return manilaDay.format(typeof iso === 'string' ? new Date(iso) : iso);
}

/** "Alumni · Faculty" */
export const affiliationLabel = (r: Pick<Registration, 'affiliations'>) => r.affiliations.join(' · ');

/** Dietary choices with "Other" replaced by what they typed; "None" left out. */
export function dietaryList(r: Pick<Registration, 'dietary' | 'dietaryOther'>) {
  return r.dietary.filter((d) => d !== 'None').map((d) => (d === 'Other' ? (r.dietaryOther ? `Other: ${r.dietaryOther}` : 'Other') : d));
}

/** Everything the caterer should know about one guest, in one line ("" when nothing). */
export function dietarySummary(r: Pick<Registration, 'dietary' | 'dietaryOther' | 'dietaryNotes'>) {
  return [...dietaryList(r), r.dietaryNotes.replace(/\s*\n\s*/g, ' ')].filter(Boolean).join('; ');
}

export const hasDietaryNeeds = (r: Registration) => dietarySummary(r) !== '';

export function filtersFromParams(p: URLSearchParams): Filters {
  const range = p.get('range') as RangeKey | null;
  const yn = (k: string) => {
    const v = p.get(k);
    return v === 'yes' || v === 'no' ? v : '';
  };
  return {
    q: p.get('q') ?? '',
    rsvp: yn('rsvp'),
    affiliation: p.get('affiliation') ?? '',
    dietary: p.get('dietary') ?? '',
    photos: yn('photos'),
    attended: yn('attended'),
    range: range && range in RANGE_LABELS ? range : 'all',
  };
}

export function filtersToParams(f: Filters) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v && v !== 'all') p.set(k, v);
  return p;
}

export function describeFilters(f: Filters) {
  const parts: string[] = [];
  if (f.range !== 'all') parts.push(RANGE_LABELS[f.range]);
  if (f.rsvp) parts.push(f.rsvp === 'yes' ? 'Attending' : 'Cannot make it');
  if (f.affiliation) parts.push(f.affiliation);
  if (f.dietary) parts.push(f.dietary === '*' ? 'With dietary needs' : `Dietary: ${f.dietary}`);
  if (f.photos) parts.push(f.photos === 'yes' ? 'Shared a photo link' : 'No photo link');
  if (f.attended) parts.push(f.attended === 'yes' ? 'Checked in' : 'Not checked in');
  if (f.q) parts.push(`Search: "${f.q}"`);
  return parts.length ? parts.join(' · ') : 'All RSVPs';
}

export function applyFilters(rows: Registration[], f: Filters, now = new Date()): Registration[] {
  const q = f.q.trim().toLowerCase();
  let since = '';
  if (f.range !== 'all') {
    const days = f.range === 'today' ? 0 : f.range === '7d' ? 6 : 29;
    since = dayKey(new Date(now.getTime() - days * 86_400_000));
  }
  return rows.filter((r) => {
    if (f.rsvp === 'yes' && !isAttending(r)) return false;
    if (f.rsvp === 'no' && isAttending(r)) return false;
    if (f.affiliation && !r.affiliations.includes(f.affiliation)) return false;
    if (f.dietary === '*' && !hasDietaryNeeds(r)) return false;
    if (f.dietary && f.dietary !== '*' && !r.dietary.includes(f.dietary)) return false;
    if (f.photos === 'yes' && !r.photosLink) return false;
    if (f.photos === 'no' && r.photosLink) return false;
    if (f.attended === 'yes' && !r.attended) return false;
    if (f.attended === 'no' && r.attended) return false;
    if (since && dayKey(r.submittedAt) < since) return false;
    if (q) {
      const hay = [r.ref, r.name, r.email, r.contact, r.batch, affiliationLabel(r), r.memory, r.dietaryOther, r.dietaryNotes].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export const duplicateKey = (r: Registration) => r.email.trim().toLowerCase();

/** Email addresses that sent more than one RSVP. */
export function findDuplicates(rows: Registration[]) {
  const counts = new Map<string, number>();
  for (const r of rows) {
    const k = duplicateKey(r);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, n]) => n > 1).map(([k]) => k));
}

/** Pulls a year out of "Class of 2020" or "Batch A.Y. 2025-2026, 1st Semester" for grouping. */
export function batchYear(batch: string): string {
  const years = batch.match(/\b(19[5-9]\d|20\d\d)\b/g);
  return years ? years[0] : '';
}

export interface Stats {
  total: number;
  attending: number;
  declined: number;
  /** Checked in at the event. */
  attended: number;
  today: number;
  memories: number;
  photoLinks: number;
  /** Attending guests with a dietary restriction or note. */
  dietaryNeeds: number;
  duplicates: number;
  /** Attending, then declined. */
  byRsvp: { label: string; count: number }[];
  /** In the form's order. Check-all-that-apply, so the counts can add up to more than the total. */
  byAffiliation: { label: string; count: number; attending: number }[];
  /** Attending guests only — for the caterer. Sorted by count; "None" last. */
  byDietary: { label: string; count: number }[];
  /** Typed "Other" dietary answers and the free-text notes of attending guests. */
  dietaryOthers: string[];
  /** Students and alumni by the first year in their batch answer, oldest first. */
  byBatch: { label: string; count: number }[];
  daily: { day: string; count: number }[];
}

export function computeStats(rows: Registration[], now = new Date()): Stats {
  const yes = rows.filter(isAttending);
  const dayMap = new Map<string, number>();
  for (const r of rows) dayMap.set(dayKey(r.submittedAt), (dayMap.get(dayKey(r.submittedAt)) ?? 0) + 1);
  const days = [...dayMap.keys()].sort();
  const daily: Stats['daily'] = [];
  if (days.length) {
    // Fill gaps so quiet days show as zero rather than disappearing.
    for (let d = new Date(`${days[0]}T00:00:00+08:00`); dayKey(d) <= days[days.length - 1]; d = new Date(d.getTime() + 86_400_000)) {
      daily.push({ day: dayKey(d), count: dayMap.get(dayKey(d)) ?? 0 });
    }
  }
  const batches = new Map<string, number>();
  for (const r of rows) {
    const y = batchYear(r.batch);
    if (y) batches.set(y, (batches.get(y) ?? 0) + 1);
  }
  const dupKeys = findDuplicates(rows);
  const todayKey = dayKey(now);
  const byDietary = DIETARY.map((d) => ({ label: d as string, count: yes.filter((r) => r.dietary.includes(d)).length }))
    .filter((d) => d.label !== 'None')
    .sort((a, b) => b.count - a.count);
  byDietary.push({ label: 'None', count: yes.filter((r) => r.dietary.includes('None')).length });

  return {
    total: rows.length,
    attending: yes.length,
    declined: rows.length - yes.length,
    attended: rows.filter((r) => r.attended).length,
    today: rows.filter((r) => dayKey(r.submittedAt) === todayKey).length,
    memories: rows.filter((r) => r.memory).length,
    photoLinks: rows.filter((r) => r.photosLink).length,
    dietaryNeeds: yes.filter(hasDietaryNeeds).length,
    duplicates: rows.filter((r) => dupKeys.has(duplicateKey(r))).length,
    byRsvp: [
      { label: 'Attending', count: yes.length },
      { label: 'Cannot make it', count: rows.length - yes.length },
    ],
    byAffiliation: AFFILIATIONS.map((a) => ({
      label: a as string,
      count: rows.filter((r) => r.affiliations.includes(a)).length,
      attending: yes.filter((r) => r.affiliations.includes(a)).length,
    })),
    byDietary,
    dietaryOthers: yes.flatMap((r) => [r.dietary.includes('Other') ? r.dietaryOther : '', r.dietaryNotes]).filter(Boolean),
    byBatch: [...batches].map(([label, count]) => ({ label, count })).sort((a, b) => a.label.localeCompare(b.label)),
    daily,
  };
}

const longDate = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export const formatDateTime = (iso: string) => (iso ? longDate.format(new Date(iso)) : '');

export const rsvpShort = (r: Pick<Registration, 'attending'>) => (isAttending(r) ? 'Attending' : r.attending === ATTENDING.No || r.attending === 'No' ? 'Cannot make it' : r.attending || '—');
