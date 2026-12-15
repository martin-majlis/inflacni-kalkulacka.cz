/** What the chosen series changes in the "amounts by year" scenario (UC-07). */
import { formatAmount } from '../url/values';
import { comparisonOf, pricesByRow } from './comparison-model';
import { multiInputs, rangeValues } from './multi-model';
import type { MultiInputs, MultiMessages } from './multi-model';
import type { ShownSeries } from './multi-result';
import { seriesFile } from './single-model';
import type { ViewModel } from './store';

type Range = NonNullable<MultiInputs['range']>;

/** What the result needs to know about the chosen series (UC-07). */
function shownSeries(model: ViewModel): ShownSeries | undefined {
  const file = seriesFile(model);
  const { state } = model.parsed;
  if (file === undefined || state === undefined) {
    return undefined;
  }
  const compared = comparisonOf(model);
  return {
    name: file.name,
    terms: file.terms,
    prices: compared && pricesByRow(compared.cpi, state),
    comparison: compared?.text ?? null,
  };
}

/** `values` with one end of the range moved to `year`; the other one stays as the user wrote it. */
function withEnd({ from, to, amount }: Range, end: 'from' | 'to', year: string): string {
  const text = typeof amount === 'number' ? formatAmount(amount) : amount;
  return rangeValues(end === 'from' ? year : from, end === 'to' ? year : to, text);
}

/**
 * Years of the same-amount form outside the series, e.g. after the series was changed: a button
 * moves the end it is next to, and only that one. A range with no year of the series gets none,
 * as no single end would mend it.
 */
function withRangeFix(model: ViewModel, messages: MultiMessages['form']): MultiMessages['form'] {
  const file = seriesFile(model);
  const { range } = multiInputs(model);
  const outside = model.parsed.errors.some((error) => error.code === 'YEAR_OUT_OF_RANGE');
  if (file === undefined || range === undefined || !outside) {
    return messages;
  }
  if (Number(range.from) > file.max_year || Number(range.to) < file.first_year) {
    return messages;
  }
  return messages.map((message) => {
    const { field, fix } = message;
    if (fix !== undefined || (field !== 'from' && field !== 'to')) {
      return message;
    }
    const year = Number(range[field]);
    const nearest = Math.min(Math.max(year, file.first_year), file.max_year);
    if (nearest === year) {
      return message;
    }
    const value = withEnd(range, field, String(nearest));
    return { ...message, fix: { label: `Použít rok ${String(nearest)}`, param: 'values', value } };
  });
}

export { shownSeries, withRangeFix };
