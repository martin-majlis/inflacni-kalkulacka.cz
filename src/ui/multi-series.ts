/** What the chosen series changes in the "amounts by year" scenario (UC-07). */
import { formatAmount } from '../url/values';
import { comparisonOf, pricesByRow } from './comparison-model';
import { multiInputs, rangeValues } from './multi-model';
import type { MultiMessages } from './multi-model';
import type { ShownSeries } from './multi-result';
import { seriesFile } from './single-model';
import type { ViewModel } from './store';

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

/**
 * Years of the same-amount form outside the series, e.g. after the series was changed: a button
 * shortens the range, so that no year is changed unasked.
 */
function withRangeFix(model: ViewModel, messages: MultiMessages['form']): MultiMessages['form'] {
  const file = seriesFile(model);
  const { range } = multiInputs(model);
  const outside = model.parsed.errors.some((error) => error.code === 'YEAR_OUT_OF_RANGE');
  if (file === undefined || range === undefined || !outside) {
    return messages;
  }
  const within = (year: string): number =>
    Math.min(Math.max(Number(year), file.first_year), file.max_year);
  return messages.map((message) => {
    const year = message.field === 'from' || message.field === 'to' ? range[message.field] : '';
    if (year === '' || message.fix !== undefined || within(year) === Number(year)) {
      return message;
    }
    const amount = typeof range.amount === 'number' ? formatAmount(range.amount) : range.amount;
    const value = rangeValues(String(within(range.from)), String(within(range.to)), amount);
    return {
      ...message,
      fix: { label: `Použít rok ${String(within(year))}`, param: 'values', value },
    };
  });
}

export { shownSeries, withRangeFix };
