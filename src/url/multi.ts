/** Rules of `mode=multi` used by `parseQuery` (UC-02). Pure functions. */
import type { Entry } from '../calc/multi';
import { MAX_AMOUNT } from '../calc/validate';
import type { CalcError, SeriesMeta } from '../calc/validate';
import type { DuplicateYear, UrlError, ValuesItemError } from './types';
import { duplicateYears } from './values';

/** UC-02 step 3: the last final year, or the highest valid entered year if that is later. */
function multiTarget(entries: readonly Entry[], meta: SeriesMeta): number {
  const valid = entries
    .map((entry) => entry.year)
    .filter((year) => year >= meta.firstYear && year <= meta.maxYear);
  return Math.max(meta.lastFinalYear, ...valid);
}

/** The parser stops at the limit, so the number of ignored items would be wrong. */
const isBlocking = (error: ValuesItemError): boolean => error.params.reason === 'too_many';

/**
 * Splits the item errors of `values` (UC-02/A5, UC-12): they are warnings while at least one item is
 * valid. With no valid item they block, and so does `too_many`.
 */
function itemErrors(parsed: {
  readonly entries: readonly Entry[];
  readonly errors: readonly ValuesItemError['params'][];
}): {
  readonly errors: readonly UrlError[];
  readonly warnings: readonly ValuesItemError[];
} {
  const items = parsed.errors.map(({ item, reason, text }): ValuesItemError => ({
    code: 'VALUES_ITEM',
    field: 'values',
    params: { item, reason, text },
  }));
  if (parsed.entries.length === 0) {
    const empty: UrlError = { code: 'VALUES_EMPTY', field: 'values', params: {} };
    return { errors: items.length === 0 ? [empty] : items, warnings: [] };
  }
  return {
    errors: items.filter((error) => isBlocking(error)),
    warnings: items.filter((error) => !isBlocking(error)),
  };
}

/** Sums per year are limited like one amount: a larger sum would have no canonical URL. */
function sumErrors(values: readonly Entry[]): readonly CalcError[] {
  return values
    .filter((entry) => Math.abs(entry.amount) > MAX_AMOUNT)
    .map(({ amount }): CalcError => ({
      code: 'AMOUNT_TOO_LARGE',
      field: 'values',
      params: { amount, max: MAX_AMOUNT },
    }));
}

function countDuplicates(entries: readonly Entry[]): readonly DuplicateYear[] {
  return duplicateYears(entries).map((year) => ({
    year,
    count: entries.filter((entry) => entry.year === year).length,
  }));
}

export { countDuplicates, itemErrors, multiTarget, sumErrors };
