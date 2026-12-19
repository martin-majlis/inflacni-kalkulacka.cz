/**
 * cs-CZ number formatting (use-cases 4.3, NF-25).
 *
 * Deliberately a hand-written implementation instead of Intl.NumberFormat: the output
 * must not depend on the ICU version of the browser (U+00A0 as the thousands separator
 * and before the unit, U+2212 as the minus sign, comma as the decimal separator).
 * Halves are rounded away from zero (-0.5 -> -1).
 */

const NBSP = ' ';
const MINUS = '−';

/** Smallest numbers (in Kč) that are shortened to "mil." and "mld.". */
const MILLION = 1e6;
const BILLION = 1e9;
const SIGNIFICANT_DIGITS = 3;

function assertFinite(value: number): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Cannot format non-finite number: ${String(value)}`);
  }
}

/** Rounds a non-negative number to `decimals` places, halves up, ignoring binary float noise. */
function scaledInteger(abs: number, decimals: number): bigint {
  const scaled = Number((abs * 10 ** decimals).toPrecision(15));
  return BigInt(Math.round(scaled));
}

function groupThousands(digits: string): string {
  return digits.replaceAll(/\B(?=(?:\d{3})+$)/gu, NBSP);
}

interface Fixed {
  readonly negative: boolean;
  readonly text: string;
}

/** Fixed-point digits with grouped thousands and decimal comma; sign reported separately. */
function toFixed(value: number, decimals: number): Fixed {
  assertFinite(value);
  const scaled = scaledInteger(Math.abs(value), decimals);
  const digits = scaled.toString().padStart(decimals + 1, '0');
  const integer = groupThousands(digits.slice(0, digits.length - decimals));
  const fraction = digits.slice(digits.length - decimals);
  return {
    // "-0,4" rounded to 0 decimals is just "0", never "−0".
    negative: value < 0 && scaled !== 0n,
    text: decimals > 0 ? `${integer},${fraction}` : integer,
  };
}

function withSign({ negative, text }: Fixed, suffix: string): string {
  return `${negative ? MINUS : ''}${text}${suffix}`;
}

/** Whole crowns: `2 145 Kč`. */
function fmtKc(value: number): string {
  return withSign(toFixed(value, 0), `${NBSP}Kč`);
}

/** Crowns with decimals (default 2, as in the CSV): `12 345,67 Kč`. */
function fmtKcDecimal(value: number, decimals = 2): string {
  return withSign(toFixed(value, decimals), `${NBSP}Kč`);
}

/**
 * Amount as shown in the input after it loses focus: `1 000`, `1 000,50`. Decimals are never
 * rounded away, so that the text means the same number (use-cases 4.2).
 */
function fmtAmountInput(value: number): string {
  const [, fraction = ''] = String(Number(value.toPrecision(15))).split('.');
  const decimals = fraction.length === 1 ? 2 : fraction.length;
  return withSign(toFixed(value, decimals), '');
}

/** Percent with one decimal place; the input is already in percent: `-3.2` -> `−3,2 %`. */
function fmtPercent(value: number): string {
  return withSign(toFixed(value, 1), `${NBSP}%`);
}

/** Coefficient with three decimal places and a multiplication sign: `2,145×`. */
function fmtCoef(value: number): string {
  return withSign(toFixed(value, 3), '×');
}

/** A number with the given decimals and no unit: `2,14498`. */
function fmtDigits(value: number, decimals: number): string {
  return withSign(toFixed(value, decimals), '');
}

/** One step of a chain, at least three decimals: `1,026`, `0,985`, `1,0265`. */
function fmtFactor(value: number): string {
  const { negative, text } = toFixed(value, 4);
  return withSign({ negative, text: text.endsWith('0') ? text.slice(0, -1) : text }, '');
}

/** Coefficient as used in sentences: `2,145krát`. */
function fmtTimes(value: number): string {
  return withSign(toFixed(value, 3), 'krát');
}

/** Drops trailing zeros of the decimal part: `1,00` -> `1`, `1,50` -> `1,5`. */
function trimZeros(text: string): string {
  return text.includes(',') ? text.replace(/,?0+$/u, '') : text;
}

/** Percent without a trailing zero decimal, for stated assumptions: `2 %`, `2,5 %`. */
function fmtPercentShort(value: number): string {
  const fixed = toFixed(value, 1);
  return withSign({ ...fixed, text: trimZeros(fixed.text) }, `${NBSP}%`);
}

function shortParts(abs: number): { readonly fixed: Fixed; readonly unit: string } {
  const inBillions = abs >= BILLION;
  const scaled = abs / (inBillions ? BILLION : MILLION);
  const integerDigits = Math.floor(Math.log10(scaled)) + 1;
  const fixed = toFixed(scaled, Math.max(0, SIGNIFICANT_DIGITS - integerDigits));
  // 999,5 mil. rounds to "1 000" and must become 1 mld.
  if (!inBillions && fixed.text === `1${NBSP}000`) {
    return { fixed: toFixed(1, 0), unit: 'mld.' };
  }
  return { fixed, unit: inBillions ? 'mld.' : 'mil.' };
}

/**
 * Short form for supplementary sentences and chart axes: from 1 million, three
 * significant digits with `mil.` / `mld.` (`1,23 mil. Kč`, `45,7 mld. Kč`). Below 1 million
 * it falls back to whole crowns. From 1000 mld. there are more than three integer digits,
 * so the value is shown as whole mld. with thousands separators.
 */
function fmtShort(value: number): string {
  assertFinite(value);
  const abs = Math.abs(value);
  if (Math.round(abs) < MILLION) {
    return fmtKc(value);
  }
  const { fixed, unit } = shortParts(abs);
  return withSign({ negative: value < 0, text: trimZeros(fixed.text) }, `${NBSP}${unit}${NBSP}Kč`);
}

export {
  fmtAmountInput,
  fmtCoef,
  fmtDigits,
  fmtFactor,
  fmtKc,
  fmtKcDecimal,
  fmtPercent,
  fmtPercentShort,
  fmtShort,
  fmtTimes,
};
