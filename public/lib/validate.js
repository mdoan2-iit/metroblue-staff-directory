import { MESSAGES } from './messages.js';

export const MIN_LENGTH = 2;
export const MAX_LENGTH = 50;

// Trim, collapse repeated whitespace. Curly apostrophes (phone keyboards) become straight ones.
export function normalizeQuery(raw) {
  return String(raw ?? '').replace(/\u2019/g, "'").trim().replace(/\s+/g, ' ');
}

// V1-V5, run in this order on the normalised query; the first failure decides the message.
// Used by both the browser and the server so a crafted request cannot bypass the rules.
export function validateQuery(raw) {
  const query = normalizeQuery(raw);
  const fail = (code) => ({ ok: false, code, message: MESSAGES[code], query });
  const length = [...query].length;
  if (query === '') return fail('E1');
  if (length < MIN_LENGTH) return fail('E2');
  if (length > MAX_LENGTH) return fail('E3');
  if (!/^[\p{L}\p{M}0-9 '\-.]+$/u.test(query)) return fail('E4');
  if (!/[\p{L}0-9]/u.test(query)) return fail('E4');
  return { ok: true, query };
}
