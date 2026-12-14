/**
 * What the "real change" scenario (UC-04) shows, derived from the view model. No DOM here.
 * A and B of the form are the items of `values` in the order of the URL; `GrowthResult` orders
 * them by year (A4), so results and the chart name the values by their years only.
 */
import type { GrowthResult } from '../calc/growth';
import { parseAmount } from '../format/parse';
import { describeError } from '../texts/errors';
import type { ErrorMessage } from '../texts/errors';
import { growthTexts } from '../texts/growth';
import type { GrowthTexts } from '../texts/growth';
import type { UrlError } from '../url/types';
import { amountCell, unescapeCell } from '../url/values';
import { growthChartView } from './growth-chart-data';
import type { GrowthChartView } from './growth-chart-data';
import { seriesFile } from './single-model';
import type { ViewModel } from './store';

/** One value of the form, as written in the URL: both may be invalid texts. */
interface Item {
  readonly year: string;
  readonly amount: string;
}

/** A value as the controls show it; a string amount is the raw text, to be corrected. */
interface FormItem {
  readonly year: string;
  readonly amount: number | string;
}

interface GrowthInputs {
  readonly a: FormItem;
  readonly b: FormItem;
  /** Items after the second one, kept as written until the user removes them. */
  readonly rest: readonly string[];
  readonly target: string;
}

interface GrowthView {
  readonly target: number;
  /** Heading of the result card. */
  readonly label: string;
  readonly texts: GrowthTexts;
  readonly chart: GrowthChartView;
}

interface GrowthMessages {
  /** For the controls of the form; `field` is their name. */
  readonly form: readonly ErrorMessage[];
  /** Page notices. */
  readonly page: readonly ErrorMessage[];
}

const EMPTY: Item = { year: '', amount: '' };

const BAD_YEAR = 'Vyberte rok.';
const NEEDS_TWO = 'Zadejte dvě částky s rokem.';
const USE_TWO = 'Použít jen první dvě';

/** The items of a `values` text, split but not checked. */
function itemsOf(values: string): string[] {
  const text = values.trim();
  return text === '' ? [] : text.split(',').map((item) => item.trim());
}

function readItem(text: string): Item {
  const colon = text.indexOf(':');
  const year = colon === -1 ? '' : text.slice(0, colon);
  return { year, amount: unescapeCell(text.slice(colon + 1)) };
}

const isEmpty = ({ year, amount }: Item): boolean => year === '' && amount.trim() === '';

/** `values` of the two controls; an untouched B is left out, the items in `rest` follow. */
function growthValues(a: Item, b: Item, rest: readonly string[] = []): string {
  const items = [a, b];
  if (rest.length === 0 && isEmpty(b)) {
    items.pop();
    if (isEmpty(a)) {
      items.pop();
    }
  }
  const written = items.map(({ year, amount }) => `${year}:${amountCell(amount)}`);
  return [...written, ...rest].join(',');
}

function formItem(text: string | undefined): FormItem {
  const item = text === undefined ? EMPTY : readItem(text);
  const amount = parseAmount(item.amount);
  return { year: item.year, amount: amount.ok ? amount.value : item.amount };
}

/** The default target is the year of B, as the parser has it. */
function growthInputs({ parsed, query }: ViewModel): GrowthInputs {
  const { state } = parsed;
  if (state?.mode === 'growth') {
    const [a, b] = state.values;
    return {
      a: { year: String(a.year), amount: a.amount },
      b: { year: String(b.year), amount: b.amount },
      rest: [],
      target: String(state.target),
    };
  }
  const params = new URLSearchParams(query);
  const [first, second, ...rest] = itemsOf(params.get('values') ?? '');
  const b = formItem(second);
  return { a: formItem(first), b, rest, target: params.get('target') ?? b.year };
}

function isGrowthResult(result: ViewModel['result']): result is GrowthResult {
  return result !== undefined && 'realPct' in result;
}

/** Undefined when there is nothing to show (errors, another scenario). */
function growthView(model: ViewModel): GrowthView | undefined {
  const { parsed, result } = model;
  const file = seriesFile(model);
  if (parsed.state?.mode !== 'growth' || !isGrowthResult(result) || file === undefined) {
    return undefined;
  }
  const { target } = parsed.state;
  const texts = growthTexts(result, target, file);
  const name = file.terms === 'level_growth' ? 'Změna vůči vývoji řady' : 'Reálná změna';
  const { a, b } = result;
  const years = a.year === b.year ? String(a.year) : `${String(a.year)} → ${String(b.year)}`;
  return {
    target,
    label: `${name} ${years}`,
    texts,
    chart: growthChartView(file, result, { target, description: texts.sentence }),
  };
}

/** The message of a bad item at the control of the form that holds the bad part. */
function itemMessage(error: Extract<UrlError, { code: 'VALUES_ITEM' }>): ErrorMessage {
  const { item, reason, text } = error.params;
  const side = item === 2 ? 'b' : 'a';
  if (item < 1 || item > 2) {
    return describeError(error);
  }
  if (reason === 'bad_year' || reason === 'range_order') {
    return { field: `year-${side}`, text: BAD_YEAR };
  }
  const { amount } = readItem(text);
  if (reason === 'empty' || reason === 'invalid' || reason === 'ambiguous') {
    const { text: explained } = describeError({
      code: 'INVALID_AMOUNT',
      field: 'value',
      params: { text: amount, reason },
    });
    return { field: `amount-${side}`, text: explained };
  }
  return { field: `amount-${side}`, text: describeError(error).text };
}

/** A year outside the series is at the select (or selects) that hold it. */
function yearOutOfRange(
  message: ErrorMessage,
  year: number,
  { a, b }: GrowthInputs,
): ErrorMessage[] {
  const fields = [
    ...(Number(a.year) === year ? ['year-a'] : []),
    ...(Number(b.year) === year ? ['year-b'] : []),
  ];
  return fields.length === 0 ? [message] : fields.map((field) => ({ field, text: message.text }));
}

/** Too many values: the user may drop the others, nothing is dropped without being asked. */
function countMessage(message: ErrorMessage, { a, b, rest }: GrowthInputs): ErrorMessage {
  if (rest.length === 0) {
    return message;
  }
  const value = growthValues(
    { year: a.year, amount: String(a.amount) },
    { year: b.year, amount: String(b.amount) },
  );
  return { ...message, fix: { label: USE_TWO, param: 'values', value } };
}

function messagesOf(
  error: UrlError,
  inputs: GrowthInputs,
  seriesName: (id: string) => string,
): ErrorMessage[] {
  if (error.code === 'VALUES_ITEM') {
    return [itemMessage(error)];
  }
  const message = describeError(error, seriesName);
  if (error.code === 'VALUES_EMPTY') {
    return [{ ...message, text: NEEDS_TWO }];
  }
  if (error.code === 'VALUES_COUNT') {
    return [countMessage(message, inputs)];
  }
  if (error.code === 'YEAR_OUT_OF_RANGE' && error.field === 'values') {
    return yearOutOfRange(message, error.params.year, inputs);
  }
  return [message];
}

const FIELDS: ReadonlySet<string> = new Set(['amount-a', 'year-a', 'amount-b', 'year-b', 'target']);

function growthMessages(model: ViewModel, seriesName: (id: string) => string): GrowthMessages {
  const inputs = growthInputs(model);
  const all = model.parsed.errors.flatMap((one) => messagesOf(one, inputs, seriesName));
  // Two values of the same unsupported year give the same message twice.
  const unique = [...new Map(all.map((one) => [`${one.field} ${one.text}`, one])).values()];
  return {
    form: unique.filter((message) => FIELDS.has(message.field)),
    page: unique.filter((message) => !FIELDS.has(message.field)),
  };
}

export { growthInputs, growthMessages, growthValues, growthView };
export type { GrowthInputs, GrowthMessages, GrowthView, Item };
