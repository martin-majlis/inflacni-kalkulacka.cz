/**
 * Line chart of the "one amount" scenario (UC-01): what the amount corresponds to in every year of
 * the series. Gets finished numbers and texts, computes nothing.
 */
import type { ChartConfiguration } from 'chart.js';
import { baseOptions, tooltipCallbacks, yearScales } from './common';
import { renderer } from './renderer';
import type { Renderer } from './renderer';
import type { ChartTheme } from './theme';

/** Dash of the estimated part of the line (use-cases 4.4). */
const DASH = [6, 5];
const POINT_RADIUS = 6;

interface SingleChartPoint {
  readonly year: number;
  readonly amount: number;
  /** The amount depends on a forecast or an assumption: drawn dashed. */
  readonly estimated: boolean;
  /** Permanent label of the highlighted points (source and target year). */
  readonly label: string | null;
  readonly title: string;
  readonly details: readonly string[];
  /** By consumer prices, where the chosen series is another one; null for a year CPI lacks. */
  readonly compare?: { readonly amount: number; readonly estimated: boolean } | null;
}

interface SingleChartData {
  readonly points: readonly SingleChartPoint[];
  /** The nominal amount, drawn as a horizontal line. */
  readonly reference: number;
}

interface Segment {
  readonly p0DataIndex: number;
  readonly p1DataIndex: number;
}

/** Dashed and in the forecast colour where a segment touches an estimated amount. */
function segmentStyle({ points }: SingleChartData, theme: ChartTheme) {
  const estimated = ({ p0DataIndex, p1DataIndex }: Segment): boolean =>
    points[p0DataIndex]?.estimated === true || points[p1DataIndex]?.estimated === true;
  return {
    borderDash: (segment: Segment) => (estimated(segment) ? DASH : undefined),
    borderColor: (segment: Segment) => (estimated(segment) ? theme.forecast : undefined),
  };
}

function lineDataset(data: SingleChartData, theme: ChartTheme) {
  const { points } = data;
  return {
    data: points.map((point) => point.amount),
    borderColor: theme.line,
    borderWidth: 3,
    pointRadius: points.map((point) => (point.label === null ? 0 : POINT_RADIUS)),
    pointHoverRadius: POINT_RADIUS,
    pointBackgroundColor: theme.line,
    pointBorderColor: theme.surface,
    pointBorderWidth: 2,
    segment: segmentStyle(data, theme),
  };
}

/** The second series: thinner than the chosen one, dashed where it is estimated as well. */
function compareDataset({ points }: SingleChartData, theme: ChartTheme) {
  return {
    data: points.map((point) => point.compare?.amount ?? null),
    borderColor: theme.compare,
    backgroundColor: theme.compare,
    borderWidth: 2,
    pointRadius: 0,
    pointHoverRadius: 4,
    segment: {
      borderDash: ({ p0DataIndex, p1DataIndex }: Segment) =>
        points[p0DataIndex]?.compare?.estimated === true ||
        points[p1DataIndex]?.compare?.estimated === true
          ? DASH
          : undefined,
    },
  };
}

function datasets(data: SingleChartData, theme: ChartTheme) {
  const compared = data.points.some((point) => (point.compare ?? null) !== null);
  return [lineDataset(data, theme), ...(compared ? [compareDataset(data, theme)] : [])];
}

function pluginOptions(
  { points, reference }: SingleChartData,
  theme: ChartTheme,
  tooltip: ReturnType<typeof baseOptions>['tooltip'],
) {
  return {
    tooltip: {
      ...tooltip,
      // One entry per year: its lines cover both series.
      filter: ({ datasetIndex }: { readonly datasetIndex: number }) => datasetIndex === 0,
      callbacks: tooltipCallbacks(points),
    },
    referenceLine: { value: reference, color: theme.nominal },
    pointLabels: {
      labels: points.flatMap(({ label }, index) =>
        label === null ? [] : [{ index, text: label }],
      ),
      color: theme.text,
      background: theme.surface,
      border: theme.border,
      font: theme.font,
    },
  };
}

/** A click or tap over a year selects it (UC-01 A6), wherever its tooltip would show. */
function clickOptions({ points }: SingleChartData, onSelect: (year: number) => void) {
  return {
    onClick: (_event: unknown, elements: readonly { readonly index: number }[]) => {
      const point = points[elements[0]?.index ?? -1];
      if (point !== undefined) {
        onSelect(point.year);
      }
    },
    onHover: ({ native }: { readonly native: Event | null }, elements: readonly unknown[]) => {
      if (native?.target instanceof HTMLElement) {
        native.target.style.cursor = elements.length > 0 ? 'pointer' : 'default';
      }
    },
  };
}

function singleChartConfig(
  data: SingleChartData,
  theme: ChartTheme,
  onSelect: (year: number) => void,
): ChartConfiguration<'line'> {
  const { tooltip, font, ...options } = baseOptions(theme);
  return {
    type: 'line',
    data: {
      labels: data.points.map((point) => String(point.year)),
      datasets: datasets(data, theme),
    },
    options: {
      ...options,
      ...clickOptions(data, onSelect),
      font,
      // Room for the label of the highest point.
      layout: { padding: { top: 28, right: 8 } },
      scales: yearScales(theme),
      plugins: pluginOptions(data, theme, tooltip),
    },
  };
}

/** Returns the function that draws (and redraws) the chart on the canvas. */
function renderSingleChart(
  canvas: HTMLCanvasElement,
  onSelect: (year: number) => void,
): Renderer<SingleChartData> {
  return renderer<SingleChartData, 'line'>(canvas, (data, theme) =>
    singleChartConfig(data, theme, onSelect),
  );
}

export { renderSingleChart, segmentStyle, singleChartConfig };
export type { SingleChartData, SingleChartPoint };
