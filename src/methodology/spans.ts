/** Years of a series and the spans of them that are forecast or assumed. */
import type { SeriesFile, SeriesValue } from '../data/types';
import { fmtAmountInput, fmtPercent, fmtPercentShort } from '../format/number';
import { formatIssued } from '../ui/footer';
import { esc } from './html';

const STATUS_FINAL = 'skutečnost';

const yearsOf = (file: SeriesFile): string[] =>
  Object.keys(file.values)
    .map(Number)
    .filter((year) => year >= file.first_year && year <= file.max_year)
    .toSorted((a, b) => a - b)
    .map(String);

const statusOf = (value: SeriesValue | undefined): NonNullable<SeriesValue['status']> =>
  value?.status ?? 'final';

/** Consecutive years of one status that share a source and a date of issue. */
interface Span {
  readonly status: 'forecast' | 'assumption';
  readonly source: string;
  readonly issued: string | undefined;
  readonly first: number;
  readonly last: number;
  readonly values: readonly number[];
}

/** Adds a year to the last span when it continues it, or opens a new one. */
function extend(spans: readonly Span[], year: number, value: SeriesValue): Span[] {
  const status = statusOf(value);
  const source = value.source ?? '';
  const previous = spans.at(-1);
  if (status === 'final') {
    return [...spans];
  }
  const continues =
    previous?.status === status &&
    previous.source === source &&
    previous.issued === value.issued &&
    previous.last === year - 1;
  if (previous !== undefined && continues) {
    const merged = { ...previous, last: year, values: [...previous.values, value.v] };
    return [...spans.slice(0, -1), merged];
  }
  return [
    ...spans,
    { status, source, issued: value.issued, first: year, last: year, values: [value.v] },
  ];
}

function spansOf(file: SeriesFile): Span[] {
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the accumulator is a fresh array
  return yearsOf(file).reduce<Span[]>((spans, year) => {
    const value = file.values[year];
    return value === undefined ? spans : extend(spans, Number(year), value);
  }, []);
}

const yearRange = (first: number, last: number): string =>
  first === last ? `${first}` : `${first}–${last}`;

/** What one value is based on, for the table of values. */
function statusLabel(value: SeriesValue | undefined): string {
  const status = statusOf(value);
  const source = value?.source ?? '';
  if (status === 'final') {
    return STATUS_FINAL;
  }
  if (status === 'forecast') {
    const issued = value?.issued === undefined ? '' : `, ${formatIssued(value.issued)}`;
    return `prognóza ${source}${issued}`;
  }
  return `předpoklad (${source})`;
}

function describeSpan(span: Span): string {
  const years = yearRange(span.first, span.last);
  if (span.status === 'forecast') {
    const issued = span.issued === undefined ? '' : `, vydáno ${formatIssued(span.issued)}`;
    return `${years}: prognóza ${esc(span.source)}${issued}`;
  }
  const same = span.values.every((value) => value === span.values[0]);
  const rule = same && span.values[0] !== undefined ? ` ${fmtPercentShort(span.values[0])}` : '';
  return `${years}: předpoklad (${esc(span.source)})${rule}`;
}

function fmtValue(file: SeriesFile, value: number): string {
  return file.unit === '%' ? fmtPercent(value) : fmtAmountInput(value);
}

/** The series by id, or the first one. */
function pick(series: readonly SeriesFile[], id: string): SeriesFile | undefined {
  return series.find((file) => file.id === id) ?? series[0];
}

export { describeSpan, fmtValue, pick, spansOf, statusLabel, statusOf, yearRange, yearsOf };
