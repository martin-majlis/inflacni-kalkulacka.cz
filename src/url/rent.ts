/** Parsing of the rent scenario (IKA-98, see state.ts): `value`, `year` and `target` of one amount. */
import { rentErrors } from '../calc/rent-validate';
import { validateRequest } from '../calc/validate';
import type { UrlContext } from './context';
import { commonState, metaOf, parseValue, parseYear, validationContext } from './params';
import type { Common, ParsedState, Query } from './params';
import { DEFAULT_SERIES, DEFAULT_YEAR } from './types';
import type { UrlError } from './types';

/**
 * `year` is the last raise (default: the last final year, so that one raise is computed) and
 * `target` the year to compute (default: the year after it). Only consumer prices carry the
 * average annual rate the clause names.
 */
function parseRent(query: Query, ctx: UrlContext, common: Common): ParsedState {
  const meta = metaOf(ctx, DEFAULT_SERIES);
  const lastFinal = meta?.lastFinalYear ?? DEFAULT_YEAR;
  const value = parseValue(query.value);
  const year = parseYear(query.year, 'year', lastFinal);
  const target = parseYear(
    query.target,
    'target',
    Number.isNaN(year.value) ? lastFinal + 1 : year.value + 1,
  );
  const errors: UrlError[] = [...value.errors, ...year.errors, ...target.errors];
  if (common.series !== DEFAULT_SERIES) {
    errors.push({ code: 'RENT_SERIES', field: 'series', params: { series: common.series } });
  }
  if (meta !== undefined) {
    const amount = Number.isNaN(value.value) ? 1 : value.value;
    errors.push(
      ...rentErrors({ amount, year: year.value, target: target.value }, meta),
      ...validateRequest(
        {
          series: DEFAULT_SERIES,
          ...(Number.isNaN(value.value) ? {} : { amount: value.value }),
          years: [],
        },
        validationContext(ctx),
      ),
    );
  }
  return {
    state: {
      mode: 'rent',
      ...commonState(common, ctx),
      value: value.value,
      year: year.value,
      target: target.value,
    },
    errors,
    warnings: [],
    duplicateYears: [],
  };
}

export { parseRent };
