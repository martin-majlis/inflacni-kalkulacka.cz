/** Data of the chart of the "amounts by year" scenario, derived from the result. No DOM here. */
import type { MultiChartData } from '../chart/multi';
import {
  barDetails,
  estimateBarsLegend,
  multiChartSummary,
  pointTitle,
  pricesDetail,
  PRICES_SUMMARY,
  realBarsLegend,
  targetLabel,
  targetLegend,
} from '../texts/chart';
import type { Terms } from '../data/types';
import { PRICES_LEGEND, seriesLegend } from '../texts/series';
import type { PricesByYear } from './comparison-model';
import type { MultiRowView, MultiView } from './multi-model';

/** The plotted data plus the texts around the canvas. */
interface MultiChartView extends MultiChartData {
  /** Text alternative of the canvas: the main sentence of the result (NF-06). */
  readonly description: string;
  readonly summary: string;
  readonly realLegend: string;
  readonly targetLegend: string;
  readonly estimateLegend: string | null;
  /** Null without the second series. */
  readonly compareLegend: string | null;
}

/** What the chart needs to know about the chosen series (UC-07). */
interface ChartSeries {
  readonly name: string;
  readonly terms?: Terms | undefined;
  /** By consumer prices, by year; only where the chosen series is another one. */
  readonly prices?: PricesByYear | undefined;
}

const NO_SERIES: ChartSeries = { name: '' };

/** One group of bars; a year without an amount stays empty (UC-02 A4). */
function toGroup(
  year: number,
  row: MultiRowView | undefined,
  { target, series }: { readonly target: number; readonly series: ChartSeries },
): MultiChartData['years'][number] {
  const status = row?.status ?? 'final';
  const estimated = (row?.estimates.length ?? 0) > 0;
  const details =
    row === undefined ? [] : barDetails(row, target, { estimated, terms: series.terms });
  const compare = series.prices?.[year];
  return {
    year,
    nominal: row?.nominal ?? null,
    real: row?.real ?? null,
    estimated,
    title: pointTitle({ year, status }),
    details:
      compare === undefined
        ? details
        : [...details, pricesDetail(compare.amount, compare.estimated)],
    ...(compare === undefined ? {} : { compare }),
  };
}

function multiChartView(
  { target, rows, texts }: MultiView,
  series: ChartSeries = NO_SERIES,
): MultiChartView {
  const byYear = new Map(rows.map((row) => [row.year, row]));
  // The axis has no holes and reaches the target year, so that its line can be drawn.
  const ends = [target, ...byYear.keys()];
  const first = Math.min(...ends);
  const last = Math.max(...ends);
  const years = Array.from({ length: last - first + 1 }, (_, at) => first + at);
  const { terms, prices, name } = series;
  const estimate = texts.forecastNote !== null;
  const summary = multiChartSummary({
    first,
    last,
    target,
    estimate,
    ...(terms === undefined ? {} : { terms }),
  });
  return {
    years: years.map((year) => toGroup(year, byYear.get(year), { target, series })),
    target,
    targetLabel: targetLabel(target),
    description: texts.sentence,
    summary: prices === undefined ? summary : `${summary} ${PRICES_SUMMARY}`,
    realLegend: prices === undefined ? realBarsLegend(target, terms) : seriesLegend(name),
    targetLegend: targetLegend(target),
    estimateLegend: estimateBarsLegend(rows.flatMap((row) => row.estimates)),
    compareLegend: prices === undefined ? null : PRICES_LEGEND,
  };
}

export { multiChartView };
export type { ChartSeries, MultiChartView };
