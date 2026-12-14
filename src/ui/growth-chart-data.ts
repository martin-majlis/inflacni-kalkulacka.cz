/** Data of the chart of the "real change" scenario, derived from the result. No DOM here. */
import { conversionEstimates, weakestStatus } from '../calc/convert';
import type { GrowthResult } from '../calc/growth';
import { buildSeries } from '../calc/series';
import type { GrowthChartData } from '../chart/growth';
import type { SeriesFile } from '../data/types';
import { fmtKc, fmtShort } from '../format/number';
import {
  estimateBarsLegend,
  growthBarDetails,
  growthBarLabel,
  growthChangeLabel,
  growthChartSummary,
  pointTitle,
  realBarsLegend,
} from '../texts/chart';

/** The plotted data plus the texts around the canvas. */
interface GrowthChartView extends GrowthChartData {
  /** Text alternative of the canvas: the main sentence of the result (NF-06). */
  readonly description: string;
  readonly summary: string;
  readonly realLegend: string;
  readonly estimateLegend: string | null;
}

interface Options {
  readonly target: number;
  readonly description: string;
}

interface Side {
  readonly entry: GrowthResult['a'];
  readonly real: number;
}

/** The two values in prices of the target year, the earlier one first. */
function growthChartView(
  file: SeriesFile,
  result: GrowthResult,
  { target, description }: Options,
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
    return {
      amount: real,
      estimated,
      axisLabel: growthBarLabel(entry.year, target),
      label: fmtShort(real),
      title: pointTitle({ year: entry.year, status: weakestStatus([status, ...statuses]) }),
      details: growthBarDetails({ nominal: entry.amount, real }, target, estimated),
    };
  });
  const change = growthChangeLabel({
    terms: file.terms,
    text: realPct === null ? fmtKc(realAbs) : null,
    percent: realPct,
    estimate: result.percentForecastYears.length > 0,
  });
  const estimate = bars.some((bar) => bar.estimated);
  return {
    bars,
    change,
    description,
    summary: growthChartSummary({ target, estimate }),
    realLegend: realBarsLegend(target),
    estimateLegend: estimateBarsLegend(estimates.flat()),
  };
}

export { growthChartView };
export type { GrowthChartView };
