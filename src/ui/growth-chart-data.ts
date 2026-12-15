/** Data of the chart of the "real change" scenario, derived from the result. No DOM here. */
import { conversionEstimates, weakestStatus } from '../calc/convert';
import type { GrowthResult } from '../calc/growth';
import { buildSeries } from '../calc/series';
import type { GrowthChartBar, GrowthChartData } from '../chart/growth';
import type { SeriesFile } from '../data/types';
import { fmtKc, fmtShort } from '../format/number';
import {
  estimateBarsLegend,
  growthBarDetails,
  growthBarLabel,
  growthChangeLabel,
  growthChartSummary,
  growthChartTitle,
  pointTitle,
  pricesDetail,
  PRICES_SUMMARY,
  realBarsLegend,
} from '../texts/chart';
import { PRICES_LEGEND, seriesLegend } from '../texts/series';
import type { PriceValue } from './comparison-model';

/** The plotted data plus the texts around the canvas. */
interface GrowthChartView extends GrowthChartData {
  /** Text alternative of the canvas: the main sentence of the result (NF-06). */
  readonly description: string;
  readonly summary: string;
  readonly title: string;
  readonly realLegend: string;
  /** Null without the second series. */
  readonly compareLegend: string | null;
  readonly estimateLegend: string | null;
}

interface Options {
  readonly target: number;
  readonly description: string;
  /** By consumer prices, where the chosen series is another one (UC-07). */
  readonly prices?: readonly PriceValue[] | undefined;
}

interface Side {
  readonly entry: GrowthResult['a'];
  readonly real: number;
}

/** The two values in prices of the target year, the earlier one first. */
/** The bar with the number by consumer prices beside it, where there is one. */
function withPrices(bar: GrowthChartBar, compare: PriceValue | undefined): GrowthChartBar {
  if (compare === undefined) {
    return bar;
  }
  const details = [...bar.details, pricesDetail(compare.amount, compare.estimated)];
  return { ...bar, compare, details };
}

/** What differs with the second series. */
function comparedWords(
  file: SeriesFile,
  { target, summary }: { readonly target: number; readonly summary: string },
  compared: boolean,
) {
  return compared
    ? {
        summary: `${summary} ${PRICES_SUMMARY}`,
        realLegend: seriesLegend(file.name),
        compareLegend: PRICES_LEGEND,
      }
    : { summary, realLegend: realBarsLegend(target, file.terms), compareLegend: null };
}

function growthChartView(
  file: SeriesFile,
  result: GrowthResult,
  { target, description, prices }: Options,
): GrowthChartView {
  const series = buildSeries(file);
  const { a, b, aInTargetPrices, bInTargetPrices, realPct, realAbs } = result;
  const sides: readonly Side[] = [
    { entry: a, real: aInTargetPrices },
    { entry: b, real: bInTargetPrices },
  ];
  const estimates = sides.map(({ entry }) => conversionEstimates(series, entry.year, target));
  const bars: GrowthChartData['bars'] = sides.map(({ entry, real }, index) => {
    const statuses = estimates[index] ?? [];
    const status = file.values[String(entry.year)]?.status ?? 'final';
    const estimated = statuses.length > 0;
    const bar = {
      amount: real,
      estimated,
      axisLabel: growthBarLabel(entry.year, target, file.terms),
      label: fmtShort(real),
      title: pointTitle({ year: entry.year, status: weakestStatus([status, ...statuses]) }),
      details: growthBarDetails({ nominal: entry.amount, real }, target, {
        estimated,
        terms: file.terms,
      }),
    };
    return withPrices(bar, prices?.[index]);
  });
  const change = growthChangeLabel({
    terms: file.terms,
    text: realPct === null ? fmtKc(realAbs) : null,
    percent: realPct,
    estimate: result.percentForecastYears.length > 0,
  });
  const estimate = bars.some((bar) => bar.estimated);
  const summary = growthChartSummary({ target, estimate, terms: file.terms });
  return {
    bars,
    change,
    description,
    ...comparedWords(file, { target, summary }, prices !== undefined),
    title: growthChartTitle(file.terms),
    estimateLegend: estimateBarsLegend(estimates.flat()),
  };
}

export { growthChartView };
export type { GrowthChartView };
