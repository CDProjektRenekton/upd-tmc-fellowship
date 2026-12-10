import { clean } from './validation';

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
