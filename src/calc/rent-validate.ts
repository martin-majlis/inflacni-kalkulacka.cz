/**
 * What a rent raised by an inflation clause (`calc/rent`) needs: a positive rent, a year of the last
 * raise that has a published rate and a year to compute whose rate is final (IKA-98). The Czech
 * texts are in `texts/rent`. Pure.
 */
import type { SeriesMeta } from './validate';

type RentError =
  | {
      readonly code: 'RENT_SERIES';
      readonly field: 'series';
      readonly params: { readonly series: string };
    }
  | {
      readonly code: 'RENT_AMOUNT';
      readonly field: 'value';
      readonly params: Readonly<Record<string, never>>;
    }
  | {
      /** The year of the last raise is outside the years that have a final rate. */
      readonly code: 'RENT_YEAR';
      readonly field: 'year';
      readonly params: { readonly year: number; readonly first: number; readonly last: number };
    }
  | {
      /** `order`: not after the last raise. `not_final`: its rate (of the year before) is no final one. */
      readonly code: 'RENT_TARGET';
      readonly field: 'target';
      readonly params: {
        readonly reason: 'order' | 'not_final';
        readonly target: number;
        readonly year: number;
        /** Last year a raise can be computed for: the year after the last final one. */
        readonly last: number;
        readonly lastFinal: number;
      };
    };

/**
 * Errors of the inputs of the rent scenario; NaN inputs (already reported by the parser) are
 * skipped. The first year of a series is its base and has no rate of its own in the model (the
 * CPI file lists one for 1993, the model does not use it), so the last raise is the second year
 * at the earliest.
 */
function rentErrors(
  input: { readonly amount: number; readonly year: number; readonly target: number },
  meta: SeriesMeta,
): readonly RentError[] {
  const { amount, year, target } = input;
  const first = meta.firstYear + 1;
  const lastFinal = meta.lastFinalYear;
  const errors: RentError[] = [];
  if (amount <= 0) {
    errors.push({ code: 'RENT_AMOUNT', field: 'value', params: {} });
  }
  const yearOk = !Number.isNaN(year);
  if (yearOk && (year < first || year > lastFinal)) {
    errors.push({ code: 'RENT_YEAR', field: 'year', params: { year, first, last: lastFinal } });
  }
  if (Number.isNaN(target)) {
    return errors;
  }
  // Before this year a raise has nothing to use: the rate of the year before it.
  const lower = yearOk ? year : first - 1;
  const base = { target, year: lower, last: lastFinal + 1, lastFinal };
  if (target <= lower) {
    errors.push({ code: 'RENT_TARGET', field: 'target', params: { ...base, reason: 'order' } });
  } else if (target > lastFinal + 1) {
    errors.push({ code: 'RENT_TARGET', field: 'target', params: { ...base, reason: 'not_final' } });
  }
  return errors;
}

export { rentErrors };
export type { RentError };
