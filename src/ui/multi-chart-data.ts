/** Data of the chart of the "amounts by year" scenario, derived from the result. No DOM here. */
import type { MultiChartData } from '../chart/multi';
import {
  barDetails,
  estimateBarsLegend,
  multiChartSummary,
  pointTitle,
  realBarsLegend,
  targetLabel,
  targetLegend,
} from '../texts/chart';
import type { MultiRowView, MultiView } from './multi-model';

/** The plotted data plus the texts around the canvas. */
interface MultiChartView extends MultiChartData {
  /** Text alternative of the canvas: the main sentence of the result (NF-06). */
  readonly description: string;
  readonly summary: string;
  readonly realLegend: string;
  readonly targetLegend: string;
  readonly estimateLegend: string | null;
}

/** One group of bars; a year without an amount stays empty (UC-02 A4). */
function toGroup(
  year: number,
  row: MultiRowView | undefined,
  target: number,
): MultiChartData['years'][number] {
  const status = row?.status ?? 'final';
  const estimated = (row?.estimates.length ?? 0) > 0;
  return {
    year,
    nominal: row?.nominal ?? null,
    real: row?.real ?? null,
    estimated,
    title: pointTitle({ year, status }),
    details: row === undefined ? [] : barDetails(row, target, estimated),
  };
}

function multiChartView({ target, rows, texts }: MultiView): MultiChartView {
  const byYear = new Map(rows.map((row) => [row.year, row]));
  // The axis has no holes and reaches the target year, so that its line can be drawn.
  const ends = [target, ...byYear.keys()];
  const first = Math.min(...ends);
  const last = Math.max(...ends);
  const years = Array.from({ length: last - first + 1 }, (_, at) => first + at);
  return {
    years: years.map((year) => toGroup(year, byYear.get(year), target)),
    target,
    targetLabel: targetLabel(target),
    description: texts.sentence,
    summary: multiChartSummary({ first, last, target, estimate: texts.forecastNote !== null }),
    realLegend: realBarsLegend(target),
    targetLegend: targetLegend(target),
    estimateLegend: estimateBarsLegend(rows.flatMap((row) => row.estimates)),
  };
}

export { multiChartView };
export type { MultiChartView };
