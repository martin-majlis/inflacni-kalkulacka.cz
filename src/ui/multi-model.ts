/** What the "amounts by year" scenario shows, derived from the view model. No DOM here. */
import type { EstimateStatus } from '../calc/convert';
import type { MultiResult } from '../calc/multi';
import type { SeriesFile, ValueStatus } from '../data/types';
import { parseAmount } from '../format/parse';
import { describeError, describeMore, describeYearsOutOfRange } from '../texts/errors';
import type { ErrorMessage, YearError } from '../texts/errors';
import { multiTexts } from '../texts/sentences';
import type { ResultTexts } from '../texts/sentences';
import { DEFAULT_YEAR } from '../url/types';
import type { UrlError } from '../url/types';
import { amountCell, canonicalValues, formatAmount, unescapeCell } from '../url/values';
import { formInputs, seriesFile } from './single-model';
import type { ParamPatch, ViewModel } from './store';

const MESSAGES_PER_FIELD = 3;
const NO_VALID_ROW = 'Žádný řádek není platný. Chyby jsou označené v tabulce.';
/** One `values` item: `2000-2026:1000` (also a single year, `2000:1000`). */
const ONE_ITEM = /^(?<from>\d{4})(?:-(?<to>\d{4}))?:(?<amount>[^,;\t\r\n]*)$/u;

/** Mode a) "the same amount every year". A string amount is the raw text, to be corrected. */
interface Range {
  readonly from: string;
  readonly to: string;
  readonly amount: number | string;
}

/** Mode a) "the same amount every year" or mode b) the table. */
type InputMode = 'range' | 'table';

/** One item with a range: the only `values` that open in mode a) (use-cases UC-02). */
const ONE_RANGE = /^\d{4}-\d{4}:[^,;\t\r\n]*$/u;

interface MultiInputs {
  /** The `values` of the URL (canonical when the state is valid). */
  readonly values: string;
  /** `values` are the lines of an old link. */
  readonly legacy: boolean;
  /** The mode that follows from `values`, used when the user has not chosen one. */
  readonly mode: InputMode;
  /** Undefined when `values` is no single amount for a range of years. */
  readonly range: Range | undefined;
  /** The state is valid, so a list can be replaced without losing an amount unseen. */
  readonly replaceable: boolean;
  readonly target: string;
}

interface MultiRowView {
  readonly year: number;
  readonly nominal: number;
  readonly k: number;
  readonly real: number;
  /** Status of the data of the year; `final` rows are not labelled. */
  readonly status: ValueStatus;
  /** Unofficial data the converted amount depends on; empty when it is exact. */
  readonly estimates: readonly EstimateStatus[];
}

interface MultiView {
  readonly target: number;
  readonly texts: ResultTexts;
  readonly nominalSum: number;
  readonly realSum: number;
  readonly rows: readonly MultiRowView[];
  readonly file: SeriesFile;
  readonly result: MultiResult;
}

interface MultiMessages {
  /** For the controls of the form; `field` is their name. */
  readonly form: readonly ErrorMessage[];
  /** Page notices. */
  readonly page: readonly ErrorMessage[];
}

/** `from-to:amount` as the form writes it; an invalid amount is kept, to be reported. */
function rangeValues(from: string, to: string, text: string): string {
  const amount = amountCell(text);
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
  const typed = unescapeCell(amount);
  const parsed = parseAmount(typed);
  return { from, to: to ?? from, amount: parsed.ok ? parsed.value : typed };
}

const modeFor = (values: string): InputMode =>
  values === '' || ONE_RANGE.test(values) ? 'range' : 'table';

function multiInputs(model: ViewModel): MultiInputs {
  const { state, hasMode } = model.parsed;
  if (state?.mode === 'multi') {
    const values = canonicalValues(state.values);
    // The table keeps ignored and duplicate rows, which the canonical text does not have.
    const raw = model.canonical === undefined;
    const text = raw ? (new URLSearchParams(model.query).get('values') ?? '').trim() : values;
    return {
      values: text,
      legacy: raw && !hasMode,
      mode: modeFor(text),
      range: raw ? rangeOf(text) : rangeOf(values),
      replaceable: true,
      target: String(state.target),
    };
  }
  const values = (new URLSearchParams(model.query).get('values') ?? '').trim();
  const file = seriesFile(model);
  return {
    values,
    legacy: !hasMode,
    mode: modeFor(values),
    range: values === '' ? emptyRange(file, '') : rangeOf(values),
    replaceable: false,
    target: formInputs(model).target,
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
    file,
    result: sums,
    rows: sums.rows.map(({ year, nominal, k, real, estimates }) => ({
      year,
      nominal,
      k,
      real,
      status: file.values[String(year)]?.status ?? 'final',
      estimates,
    })),
  };
}

/** The message of an error of `values` at the control of the same-amount form that causes it. */
function rangeMessage(error: UrlError, message: ErrorMessage): ErrorMessage {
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

const isYearOfList = (error: UrlError): error is YearError =>
  error.code === 'YEAR_OUT_OF_RANGE' && error.field === 'values';

/** Years outside the series: one message, at `from` and `to` in the same-amount form. */
function yearMessages(
  errors: readonly YearError[],
  inRange: boolean,
  seriesName: (id: string) => string,
): ErrorMessage[] {
  const below = errors.filter(({ params }) => inRange && params.year < params.first);
  const rest = errors.filter((error) => !below.includes(error));
  return [
    ...describeYearsOutOfRange(below, seriesName, 'from'),
    ...describeYearsOutOfRange(rest, seriesName, inRange ? 'to' : 'values'),
  ];
}

/** Drops repeated messages and keeps at most `MESSAGES_PER_FIELD` of one field. */
function limited(messages: readonly ErrorMessage[]): ErrorMessage[] {
  const kept: ErrorMessage[] = [];
  for (const field of new Set(messages.map((message) => message.field))) {
    const own = messages.filter((message) => message.field === field);
    const unique = own.filter(
      (one, at) => own.findIndex((other) => other.text === one.text) === at,
    );
    const hidden = unique.length - MESSAGES_PER_FIELD;
    kept.push(...unique.slice(0, MESSAGES_PER_FIELD));
    if (hidden > 0) {
      kept.push({ field, text: describeMore(hidden) });
    }
  }
  return kept;
}

/** In the table the rows carry their own errors; the page only says that there are some. */
function rowErrorsNote(errors: readonly UrlError[]): ErrorMessage[] {
  const inRows = errors.some((error) => error.code === 'VALUES_ITEM' && error.params.item > 0);
  return inRows ? [{ field: 'values', text: NO_VALID_ROW }] : [];
}

function multiMessages(
  model: ViewModel,
  seriesName: (id: string) => string,
  mode: InputMode = multiInputs(model).mode,
): MultiMessages {
  const range = mode === 'range' ? multiInputs(model).range : undefined;
  const listed = (error: UrlError): boolean =>
    mode === 'table' && error.code === 'VALUES_ITEM' && error.params.item > 0;
  const { errors } = model.parsed;
  const form: ErrorMessage[] = [];
  const page: ErrorMessage[] = mode === 'table' ? rowErrorsNote(errors) : [];
  for (const error of errors.filter((item) => !isYearOfList(item) && !listed(item))) {
    const message = describeError(error, seriesName);
    if (error.field === 'target') {
      form.push(message);
    } else if (error.field === 'values' && range !== undefined) {
      form.push(rangeMessage(error, message));
    } else {
      page.push(message);
    }
  }
  const years = errors.filter((error) => isYearOfList(error));
  const inRange = range !== undefined;
  (inRange ? form : page).push(...yearMessages(years, inRange, seriesName));
  return { form: limited(form), page: limited(page) };
}

/** Replaces a valid list of different amounts by its first amount over its years. */
function uniformPatch(model: ViewModel): ParamPatch | undefined {
  const { state } = model.parsed;
  if (state?.mode !== 'multi') {
    return undefined;
  }
  const [first] = state.values;
  const last = state.values.at(-1);
  if (first === undefined || last === undefined) {
    return undefined;
  }
  return {
    mode: 'multi',
    values: rangeValues(String(first.year), String(last.year), formatAmount(first.amount)),
    target: String(state.target),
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
export type { InputMode, MultiInputs, MultiMessages, MultiRowView, MultiView };
