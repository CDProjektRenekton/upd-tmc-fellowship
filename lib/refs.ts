import 'server-only';
import { randomInt } from 'node:crypto';
import { EVENT } from './config';
import { REF_ALPHABET, REF_CODE_LENGTH } from './ticket';

/** A new reference number like "TMC-FS-7KQ2MX", different from any in `taken`. */
export function makeRef(taken?: Set<string>) {
  for (;;) {
    let s = '';
    for (let i = 0; i < REF_CODE_LENGTH; i++) s += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
    const ref = `${EVENT.refPrefix}-${s}`;
    if (!taken?.has(ref)) return ref;
  }
}
