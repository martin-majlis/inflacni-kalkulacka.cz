/** What the "one amount" scenario shows, derived from the view model. No DOM here. */
import type { SingleRequest, SingleResult } from '../calc/convert';
import type { SeriesFile, ValueStatus } from '../data/types';
import { singleTexts } from '../texts/sentences';
import type { ResultTexts } from '../texts/sentences';
import { legacyTarget } from '../url/legacy';
import { comparisonOf } from './comparison-model';
import { parseLegacyYear } from '../url/values';
import { singleChartView } from './single-chart-data';
import type { SingleChartView } from './single-chart-data';
import { singleTableView } from './single-table-data';
import type { SingleTableView } from './single-table-data';
import { DEFAULT_SERIES, DEFAULT_VALUE, DEFAULT_YEAR } from '../url/types';
import type { ParamPatch, ViewModel } from './store';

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
  readonly terms: SeriesFile['terms'];
  readonly texts: ResultTexts;
  readonly chart: SingleChartView;
  /** By consumer prices; null for CPI itself (UC-07). */
  readonly comparison: string | null;
  readonly table: SingleTableView;
  /** What the section "Jak jsme to spočítali" is built from. */
  readonly file: SeriesFile;
  readonly request: SingleRequest;
}

/** The series of the query; consumer prices when it is unknown, so that the form has years. */
function seriesFile({ parsed, query, series }: ViewModel): SeriesFile | undefined {
  const id = parsed.state?.series ?? new URLSearchParams(query).get('series') ?? DEFAULT_SERIES;
  return series.find((file) => file.id === id) ?? series.find((file) => file.id === DEFAULT_SERIES);
}

/** The target an old link without one gets from `year`; the last final year when it has none. */
function defaultTarget(
  { parsed: { hasMode } }: ViewModel,
  year: string,
  file?: SeriesFile,
): string {
  const lastFinal = file?.last_final_year ?? DEFAULT_YEAR;
  const base = parseLegacyYear(year);
  const derived =
    !hasMode && file !== undefined && base >= file.first_year && base <= file.max_year;
  return String(derived ? legacyTarget(base, file.first_year) : lastFinal);
}

function formInputs(model: ViewModel): Inputs {
  const { state, hasMode } = model.parsed;
  if (state?.mode === 'single') {
    return { amount: state.value, year: String(state.year), target: String(state.target) };
  }
  const params = new URLSearchParams(model.query);
  const file = seriesFile(model);
  const lastFinal = file?.last_final_year ?? DEFAULT_YEAR;
  const year = params.get('year') ?? String(hasMode ? DEFAULT_YEAR : lastFinal);
  return {
    amount: params.get('value') ?? (hasMode ? DEFAULT_VALUE : LEGACY_VALUE),
    year,
    target: params.get('target') ?? defaultTarget(model, year, file),
  };
}

/**
 * A change of an old link with errors also writes the target shown by the form, so that correcting
 * another field does not move it.
 */
function pinTarget(model: ViewModel | undefined, patch: ParamPatch): ParamPatch {
  const pinned =
    model !== undefined &&
    !model.parsed.hasMode &&
    model.parsed.state === undefined &&
    (new URLSearchParams(model.query).get('values') ?? '') === '';
  return pinned ? { target: formInputs(model).target, ...patch } : patch;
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
  const texts = singleTexts(result, request, file);
  const compared = comparisonOf(model);
  const chart = singleChartView(file, request, {
    description: texts.sentence,
    cpi: compared?.cpi,
  });
  const comparison = compared?.text ?? null;
  return {
    target,
    terms: file.terms,
    texts,
    chart,
    comparison,
    table: singleTableView(file, request),
    file,
    request,
  };
}

export { formInputs, pinTarget, seriesFile, singleView, yearOptions };
export type { Inputs, SingleView, YearOption };
