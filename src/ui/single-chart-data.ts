/** Data of the chart of the "one amount" scenario, derived from the request. No DOM here. */
import { yearTable } from '../calc/convert';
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
} from '../texts/chart';

/** The plotted data plus the texts around the canvas. */
interface SingleChartView extends SingleChartData {
  /** Text alternative of the canvas: the main sentence of the result (NF-06). */
  readonly description: string;
  readonly summary: string;
  readonly nominalLegend: string;
  readonly estimateLegend: string | null;
}

function singleChartView(
  file: SeriesFile,
  { amount, from, to }: SingleRequest,
  description: string,
): SingleChartView {
  const rows = yearTable(buildSeries(file), amount, from);
  const toPoint = (row: YearRow): SingleChartData['points'][number] => ({
    year: row.year,
    amount: row.amount,
    estimated: row.status !== 'final',
    label: row.year === from || row.year === to ? pointLabel(row.year, row.amount) : null,
    title: pointTitle(row),
    details: pointDetails(row, file.terms),
  });
  return {
    points: rows.map((row) => toPoint(row)),
    reference: amount,
    description,
    summary: chartSummary({ amount, from, firstYear: file.first_year, lastYear: file.max_year }),
    nominalLegend: nominalLegend(amount),
    estimateLegend: estimateLegend(file),
  };
}

export { singleChartView };
export type { SingleChartView };
