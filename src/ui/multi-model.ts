/** What the "amounts by year" scenario shows, derived from the view model. No DOM here. */
import type { MultiResult } from '../calc/multi';
import type { SeriesFile, ValueStatus } from '../data/types';
import { parseAmount } from '../format/parse';
import { describeError } from '../texts/errors';
import type { ErrorMessage } from '../texts/errors';
import { multiTexts } from '../texts/sentences';
import type { ResultTexts } from '../texts/sentences';
import { DEFAULT_VALUE, DEFAULT_YEAR } from '../url/types';
import type { UrlError } from '../url/types';
import { canonicalValues, formatAmount } from '../url/values';
import { seriesFile } from './single-model';
import type { ParamPatch, ViewModel } from './store';

/** One `values` item: `2000-2026:1000` (also a single year, `2000:1000`). */
const ONE_ITEM = /^(?<from>\d{4})(?:-(?<to>\d{4}))?:(?<amount>[^,;\t\r\n]*)$/u;

/** Mode a) "the same amount every year". A string amount is the raw text, to be corrected. */
interface Range {
  readonly from: string;
  readonly to: string;
  readonly amount: number | string;
}

interface MultiInputs {
  /** Undefined when `values` is a list of different amounts (mode b, the table). */
  readonly range: Range | undefined;
  readonly target: string;
}

interface MultiRowView {
  readonly year: number;
  readonly nominal: number;
  readonly k: number;
  readonly real: number;
  /** Status of the data of the year; `final` rows are not labelled. */
  readonly status: ValueStatus;
}

interface MultiView {
  readonly target: number;
  readonly texts: ResultTexts;
  readonly nominalSum: number;
  readonly realSum: number;
  readonly rows: readonly MultiRowView[];
}

interface MultiMessages {
  /** For the controls of the form; `field` is their name. */
  readonly form: readonly ErrorMessage[];
  /** Page notices. */
  readonly page: readonly ErrorMessage[];
}

/** `from-to:amount` as the form writes it; an invalid amount is kept, to be reported. */
function rangeValues(from: string, to: string, text: string): string {
  const parsed = parseAmount(text);
  // A comma separates items: `1,000.50` stays invalid with a dot too.
  const amount = parsed.ok ? formatAmount(parsed.value) : text.replaceAll(/[,;]/gu, '.');
  return from === to ? `${from}:${amount}` : `${from}-${to}:${amount}`;
}

function emptyRange(file: SeriesFile | undefined, amount: number | string): Range {
  const first = Math.max(DEFAULT_YEAR, file?.first_year ?? DEFAULT_YEAR);
  return { from: String(first), to: String(file?.last_final_year ?? first), amount };
}

/** The range of a `values` text of one item. */
function rangeOf(text: string): Range | undefined {
  const groups = ONE_ITEM.exec(text)?.groups;
  if (groups === undefined) {
    return undefined;
  }
  const { from = '', to, amount = '' } = groups;
  const parsed = parseAmount(amount);
  return { from, to: to ?? from, amount: parsed.ok ? parsed.value : amount };
}

function multiInputs(model: ViewModel): MultiInputs {
  const { state } = model.parsed;
  const file = seriesFile(model);
  if (state?.mode === 'multi') {
    return { range: rangeOf(canonicalValues(state.values)), target: String(state.target) };
  }
  const params = new URLSearchParams(model.query);
  const text = (params.get('values') ?? '').trim();
  return {
    range: text === '' ? emptyRange(file, '') : rangeOf(text),
    target: params.get('target') ?? String(file?.last_final_year ?? DEFAULT_YEAR),
  };
}

/** Undefined when there is nothing to show (errors, another scenario). */
function multiView(model: ViewModel): MultiView | undefined {
  const { parsed, result } = model;
  const file = seriesFile(model);
  if (parsed.state?.mode !== 'multi' || result === undefined || !('rows' in result)) {
    return undefined;
  }
  const sums: MultiResult = result;
  const { target } = parsed.state;
  const texts = file === undefined ? null : multiTexts(sums, target, file);
  if (file === undefined || texts === null) {
    return undefined;
  }
  return {
    target,
    texts,
    nominalSum: sums.nominalSum,
    realSum: sums.realSum,
    rows: sums.rows.map(({ year, nominal, k, real }) => ({
      year,
      nominal,
      k,
      real,
      status: file.values[String(year)]?.status ?? 'final',
    })),
  };
}

/** The message of an error of `values` at the control of the same-amount form that causes it. */
function rangeMessage(error: UrlError, message: ErrorMessage): ErrorMessage {
  if (error.code === 'YEAR_OUT_OF_RANGE') {
    return { ...message, field: error.params.year < error.params.first ? 'from' : 'to' };
  }
  if (error.code !== 'VALUES_ITEM') {
    return message;
  }
  const { reason, text } = error.params;
  if (reason === 'range_order') {
    return { field: 'to', text: 'Koncový rok je menší než počáteční.' };
  }
  if (reason === 'empty' || reason === 'invalid' || reason === 'ambiguous') {
    const amount = text.slice(text.indexOf(':') + 1);
    const { text: explained } = describeError({
      code: 'INVALID_AMOUNT',
      field: 'value',
      params: { text: amount, reason },
    });
    return { field: 'values', text: explained };
  }
  return message;
}

function multiMessages(model: ViewModel, seriesName: (id: string) => string): MultiMessages {
  const { range } = multiInputs(model);
  const form: ErrorMessage[] = [];
  const page: ErrorMessage[] = [];
  for (const error of model.parsed.errors) {
    const message = describeError(error, seriesName);
    if (error.field === 'target') {
      form.push(message);
    } else if (error.field === 'values' && range !== undefined) {
      form.push(rangeMessage(error, message));
    } else {
      page.push(message);
    }
  }
  return { form, page };
}

/** Replaces a list of different amounts by the same amount over its years. */
function uniformPatch(model: ViewModel): ParamPatch {
  const { state } = model.parsed;
  const entries = state?.mode === 'multi' ? state.values : [];
  const fallback = emptyRange(seriesFile(model), DEFAULT_VALUE);
  const [first] = entries;
  const from = first === undefined ? fallback.from : String(first.year);
  const to = String(entries.at(-1)?.year ?? fallback.to);
  const amount = formatAmount(first?.amount ?? DEFAULT_VALUE);
  return {
    mode: 'multi',
    values: rangeValues(from, to, amount),
    target: multiInputs(model).target,
  };
}

/** AC-02.7: a row of the table opens the single scenario with the same target. */
function rowPatch({ year, nominal }: MultiRowView, target: number): ParamPatch {
  return {
    mode: 'single',
    values: undefined,
    value: formatAmount(nominal),
    year: String(year),
    target: String(target),
  };
}

export { multiInputs, multiMessages, multiView, rangeValues, rowPatch, uniformPatch };
export type { MultiInputs, MultiMessages, MultiRowView, MultiView };
