/**
 * All Czech result sentences and forecast labels (use-cases UC-01, UC-02, UC-06, 4.4, NF-26).
 * Numbers are formatted only through `format/`, the forecast wording comes only from the
 * status of the years in the series file. Pure functions.
 */
import type { FlaggedYear, SingleRequest, SingleResult } from '../calc/convert';
import type { MultiResult, MultiRow } from '../calc/multi';
import type { SeriesFile } from '../data/types';
import { fmtKc, fmtPercent, fmtPercentShort } from '../format/number';
import { DICTIONARIES, NO_CHANGE } from './terms';
import type { Dictionary, MultiWording, SingleWording } from './terms';

/**
 * What the sentences need from a series file. For `level_growth` series `short_name` is used
 * in the genitive ("vzhledem k růstu průměrné mzdy").
 */
type TextSeries = Pick<SeriesFile, 'kind' | 'short_name' | 'terms' | 'values'>;

interface ForecastNote {
  /** Badge shown next to the result. */
  readonly label: 'odhad';
  /** Source of the estimate, the same wording as in the sentence. */
  readonly detail: string;
}

interface ResultTexts {
  /** The big number. */
  readonly headline: string;
  readonly sentence: string;
  readonly secondary: string | null;
  /** Null when no forecast or assumption year influences the result. */
  readonly forecastNote: ForecastNote | null;
  /** "What it means" for a layman. */
  readonly explanation: string | null;
}

const SAME_YEAR = 'Stejný rok – hodnota se nemění.';

/** Genitive, used after "z" / "ze". */
const MONTHS = [
  'ledna',
  'února',
  'března',
  'dubna',
  'května',
  'června',
  'července',
  'srpna',
  'září',
  'října',
  'listopadu',
  'prosince',
];

function dictionaryOf(series: TextSeries): Dictionary {
  return DICTIONARIES[series.terms ?? 'prices'];
}

/** `2026-11` -> `z listopadu 2026`; '' when the date is missing or malformed. */
function issuedPhrase(issued: string | undefined): string {
  const [year, month] = (issued ?? '').split('-');
  const name = MONTHS[Number(month) - 1];
  if (year === undefined || name === undefined) {
    return '';
  }
  const preposition = name === 'srpna' || name === 'září' ? 'ze' : 'z';
  return ` ${preposition} ${name} ${year}`;
}

/** Why the value of a year is only an estimate. */
function estimatePhrase(series: TextSeries, { year, status }: FlaggedYear): string {
  const value = series.values[String(year)];
  if (status === 'forecast') {
    const source = value?.source === undefined ? '' : ` ${value.source}`;
    return `podle prognózy${source}${issuedPhrase(value?.issued)}`;
  }
  if (series.kind !== 'rate' || value === undefined) {
    return 'podle předpokladu';
  }
  return dictionaryOf(series).assumedRate(fmtPercentShort(value.v));
}

interface Run {
  readonly from: number;
  to: number;
}

function isEstimated(series: TextSeries, year: number): boolean {
  return (series.values[String(year)]?.status ?? 'final') !== 'final';
}

/** Ascending years as `rok 2026`, `roky 2027–2030` or `roky 2027–2028, 2031`. */
function yearList(years: readonly number[]): string {
  const runs: Run[] = [];
  for (const year of years) {
    const run = runs.at(-1);
    if (run?.to === year - 1) {
      run.to = year;
    } else {
      runs.push({ from: year, to: year });
    }
  }
  const text = runs
    .map(({ from, to }: Readonly<Run>) => (from === to ? String(from) : `${from}–${to}`))
    .join(', ');
  return `${years.length === 1 ? 'rok' : 'roky'} ${text}`;
}

/** One shared phrase stands alone; with more of them each one names its years. */
function forecastNoteOf(series: TextSeries, years: readonly FlaggedYear[]): ForecastNote | null {
  const groups = new Map<string, readonly number[]>();
  for (const flagged of years) {
    const phrase = estimatePhrase(series, flagged);
    groups.set(phrase, [...(groups.get(phrase) ?? []), flagged.year]);
  }
  if (groups.size === 0) {
    return null;
  }
  const parts = [...groups].map(([phrase, list]: readonly [string, readonly number[]]) =>
    groups.size === 1 ? phrase : `${yearList(list)} ${phrase}`,
  );
  return { label: 'odhad', detail: parts.join(', ') };
}

const suffixOf = (note: ForecastNote | null): string => (note === null ? '' : ` (${note.detail})`);

/** Texts of UC-01 / UC-06 for the result of `convertSingle`. */
function singleTexts(
  result: SingleResult,
  { amount, from, to }: SingleRequest,
  series: TextSeries,
): ResultTexts {
  const headline = fmtKc(result.result);
  if (from === to) {
    return {
      headline,
      sentence: SAME_YEAR,
      secondary: null,
      forecastNote: null,
      explanation: null,
    };
  }
  const dictionary = dictionaryOf(series);
  const forecastNote = forecastNoteOf(series, result.forecastYears);
  // Coefficient from the earlier year to the later one.
  const forward = to > from ? result.k : 1 / result.k;
  const words: SingleWording = {
    amount: fmtKc(amount),
    value: amount,
    result: headline,
    from,
    to,
    name: series.short_name,
    estimate: result.hasForecast,
    fromEstimated: isEstimated(series, from),
    toEstimated: isEstimated(series, to),
    grew: forward >= 1,
  };
  return {
    headline,
    sentence: dictionary.single(words, suffixOf(forecastNote)),
    secondary: dictionary.singleSecondary({
      first: Math.min(from, to),
      last: Math.max(from, to),
      k: forward,
      name: series.short_name,
      estimate: result.hasForecast,
    }),
    forecastNote,
    explanation: dictionary.singleExplanation(words),
  };
}

/** `o 61,6 % více`; null for non-positive sums and differences that round to zero. */
function difference({ nominalSum, realSum, diffPct }: MultiResult): string | null {
  if (diffPct === null || nominalSum <= 0 || realSum < 0 || fmtPercent(diffPct) === NO_CHANGE) {
    return null;
  }
  return `o ${fmtPercent(Math.abs(diffPct))} ${diffPct > 0 ? 'více' : 'méně'}`;
}

/** Texts of UC-02 for the result of `convertMulti`; null when there is nothing to sum. */
function multiTexts(result: MultiResult, target: number, series: TextSeries): ResultTexts | null {
  const years = result.rows.map((row: MultiRow) => row.year);
  const [first] = years;
  const last = years.at(-1);
  if (first === undefined || last === undefined) {
    return null;
  }
  const dictionary = dictionaryOf(series);
  const forecastNote = forecastNoteOf(series, result.forecastYears);
  const words: MultiWording = {
    period: first === last ? `z roku ${first}` : `z let ${first}–${last}`,
    nominal: fmtKc(result.nominalSum),
    real: fmtKc(result.realSum),
    diff: difference(result),
    target,
    name: series.short_name,
    estimate: result.hasForecast,
    grew: result.rows.every(({ year, k }: MultiRow) => (year < target ? k >= 1 : k <= 1)),
    backwards: last > target,
  };
  // A percentage of a negative sum would contradict the sign of the difference.
  const share =
    result.diffPct === null || result.nominalSum <= 0 ? '' : ` (${fmtPercent(result.diffPct)})`;
  return {
    headline: words.real,
    sentence: dictionary.multi(words, suffixOf(forecastNote)),
    secondary: `Nominální součet ${words.nominal}, rozdíl ${fmtKc(result.realSum - result.nominalSum)}${share}.`,
    forecastNote,
    explanation: dictionary.multiExplanation(words),
  };
}

export { forecastNoteOf, multiTexts, singleTexts, yearList };
export type { ForecastNote, ResultTexts, TextSeries };
