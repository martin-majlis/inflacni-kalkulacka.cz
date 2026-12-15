/** Data of the chart of the "one amount" scenario, derived from the request. No DOM here. */
import { conversionEstimates, weakestStatus, yearTable } from '../calc/convert';
import type { SingleRequest, YearRow } from '../calc/convert';
import { buildSeries } from '../calc/series';
import type { SingleChartData } from '../chart/single';
import type { SeriesFile } from '../data/types';
import {
  chartSummary,
  estimateLegend,
  nominalLegend,
  pointDetails,
  pointLabel,
  pointTitle,
  pricesDetail,
  PRICES_SUMMARY,
  SERIES_LEGEND,
} from '../texts/chart';
import { PRICES_LEGEND, seriesLegend } from '../texts/series';
import { pricesByYear } from './comparison-model';

/** The plotted data plus the texts around the canvas. */
interface SingleChartView extends SingleChartData {
  /** Text alternative of the canvas: the main sentence of the result (NF-06). */
  readonly description: string;
  readonly summary: string;
  readonly nominalLegend: string;
  readonly estimateLegend: string | null;
  readonly seriesLegend: string;
  /** Null without the second series. */
  readonly compareLegend: string | null;
}

/** `cpi` is given when the chosen series is compared with consumer prices (UC-07). */
function singleChartView(
  file: SeriesFile,
  { amount, from, to }: SingleRequest,
  { description, cpi }: { readonly description: string; readonly cpi?: SeriesFile | undefined },
): SingleChartView {
  const series = buildSeries(file);
  const rows = yearTable(series, amount, from);
  const prices = cpi && pricesByYear(cpi, { amount, from });
  const toPoint = (row: YearRow): SingleChartData['points'][number] => {
    const estimates = conversionEstimates(series, from, row.year);
    const compare = prices?.[row.year] ?? null;
    const details = pointDetails(row, file.terms);
    return {
      year: row.year,
      amount: row.amount,
      estimated: estimates.length > 0,
      label: row.year === from || row.year === to ? pointLabel(row.year, row.amount) : null,
      title: pointTitle({ year: row.year, status: weakestStatus([row.status, ...estimates]) }),
      details:
        compare === null ? details : [...details, pricesDetail(compare.amount, compare.estimated)],
      ...(prices === undefined ? {} : { compare }),
    };
  };
  const summary = chartSummary({
    amount,
    from,
    firstYear: file.first_year,
    lastYear: file.max_year,
  });
  const points = rows.map((row) => toPoint(row));
  // Consumer prices add the note only where their line is dashed on screen.
  const dashedPrices = points.some((point) => point.compare?.estimated === true);
  return {
    points,
    reference: amount,
    description,
    summary: cpi === undefined ? summary : `${summary} ${PRICES_SUMMARY}`,
    nominalLegend: nominalLegend(amount),
    estimateLegend: estimateLegend(file) ?? (dashedPrices && cpi ? estimateLegend(cpi) : null),
    seriesLegend: cpi === undefined ? SERIES_LEGEND : seriesLegend(file.name),
    compareLegend: cpi === undefined ? null : PRICES_LEGEND,
  };
}

export { singleChartView };
export type { SingleChartView };
