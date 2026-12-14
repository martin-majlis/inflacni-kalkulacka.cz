/**
 * Parsing of amounts typed by the user (AC-01.5): `1000`, `1 000` (also U+00A0 / U+202F),
 * `1000,50`, `1000.50`. Ambiguous input such as `1,000.50` or `1.000,50` is rejected
 * instead of guessed.
 */

/** Largest accepted absolute value. */
const MAX_AMOUNT = 1e15;

type AmountErrorCode = 'empty' | 'invalid' | 'ambiguous' | 'too_large';

type AmountResult =
  | { readonly ok: true; readonly value: number }
  | { readonly ok: false; readonly code: AmountErrorCode };

const SPACES = /\p{Zs}+/gu;
// Also `.5`, `,5`, `5.` and `1000,` (legacy PHP `is_numeric` accepted them); `1e3` stays rejected.
const NUMBER = /^[+\-\u2212]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/u;
const SIGN = /^[+\-\u2212]/u;

function fail(code: AmountErrorCode): AmountResult {
  return { ok: false, code };
}

function parseAmount(text: string): AmountResult {
  const compact = text.replaceAll(SPACES, '');
  if (compact === '') {
    return fail('empty');
  }
  // Two decimal separators (or the same one repeated) cannot be told apart from grouping.
  if (/[.,].*[.,]/u.test(compact)) {
    return fail('ambiguous');
  }
  if (!NUMBER.test(compact)) {
    return fail('invalid');
  }
  const unsigned = compact.replace(SIGN, '');
  const magnitude = Number(unsigned.replace(',', '.'));
  if (magnitude > MAX_AMOUNT) {
    return fail('too_large');
  }
  const negative = compact.startsWith('-') || compact.startsWith('\u2212');
  // `-0` must not leak out as negative zero.
  return { ok: true, value: negative && magnitude !== 0 ? -magnitude : magnitude };
}

export { MAX_AMOUNT, parseAmount };
export type { AmountErrorCode, AmountResult };
