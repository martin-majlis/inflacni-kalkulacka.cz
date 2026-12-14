/** What the "one amount" scenario shows, derived from the view model. No DOM here. */
import type { SingleRequest, SingleResult } from '../calc/convert';
import type { SeriesFile, ValueStatus } from '../data/types';
import { singleTexts } from '../texts/sentences';
import type { ResultTexts } from '../texts/sentences';
import { DEFAULT_SERIES, DEFAULT_VALUE, DEFAULT_YEAR } from '../url/types';
import type { ViewModel } from './store';

/** `value` of an old link without one (url/legacy.ts). */
const LEGACY_VALUE = 10_000;

/** Contents of the form. A string is the raw text of the URL, shown so that it can be corrected. */
interface Inputs {
  readonly amount: number | string;
  readonly year: string;
  readonly target: string;
}

interface YearOption {
  readonly year: number;
  readonly status: ValueStatus;
}

interface SingleView {
  readonly target: number;
  readonly texts: ResultTexts;
}

/** The series of the query; consumer prices when it is unknown, so that the form has years. */
function seriesFile({ parsed, query, series }: ViewModel): SeriesFile | undefined {
  const id = parsed.state?.series ?? new URLSearchParams(query).get('series') ?? DEFAULT_SERIES;
  return series.find((file) => file.id === id) ?? series.find((file) => file.id === DEFAULT_SERIES);
}

function formInputs(model: ViewModel): Inputs {
  const { state, hasMode } = model.parsed;
  if (state?.mode === 'single') {
    return { amount: state.value, year: String(state.year), target: String(state.target) };
  }
  const params = new URLSearchParams(model.query);
  const lastFinal = seriesFile(model)?.last_final_year ?? DEFAULT_YEAR;
  return {
    amount: params.get('value') ?? (hasMode ? DEFAULT_VALUE : LEGACY_VALUE),
    year: params.get('year') ?? String(hasMode ? DEFAULT_YEAR : lastFinal),
    target: params.get('target') ?? String(lastFinal),
  };
}

/** Years offered by the selects: `first_year` … `max_year` of the series in the data version. */
function yearOptions(file: SeriesFile): YearOption[] {
  return Array.from({ length: file.max_year - file.first_year + 1 }, (_, index) => {
    const year = file.first_year + index;
    return { year, status: file.values[String(year)]?.status ?? 'final' };
  });
}

/** `convertSingle` results are told apart from multi ones by the mode of the state. */
function isSingleResult(result: ViewModel['result']): result is SingleResult {
  return result !== undefined && 'k' in result;
}

/** Undefined when there is nothing to show (errors, another scenario). */
function singleView(model: ViewModel): SingleView | undefined {
  const { parsed, result } = model;
  const file = seriesFile(model);
  if (parsed.state?.mode !== 'single' || !isSingleResult(result) || file === undefined) {
    return undefined;
  }
  const { value, year, target } = parsed.state;
  const request: SingleRequest = { amount: value, from: year, to: target };
  return { target, texts: singleTexts(result, request, file) };
}

export { formInputs, seriesFile, singleView, yearOptions };
export type { Inputs, SingleView, YearOption };
