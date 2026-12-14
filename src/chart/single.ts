/**
 * Line chart of the "one amount" scenario (UC-01): what the amount corresponds to in every year of
 * the series. Gets finished numbers and texts, computes nothing.
 */
import type { ChartConfiguration } from 'chart.js';
import { fmtShort } from '../format/number';
import { baseOptions, mountChart } from './common';
import type { ChartTheme } from './theme';

/** Dash of the estimated part of the line (use-cases 4.4). */
const DASH = [6, 5];
const POINT_RADIUS = 6;

interface SingleChartPoint {
  readonly year: number;
  readonly amount: number;
  /** Forecast or assumption: drawn dashed. */
  readonly estimated: boolean;
  /** Permanent label of the highlighted points (source and target year). */
  readonly label: string | null;
  readonly title: string;
  readonly details: readonly string[];
}

interface SingleChartData {
  readonly points: readonly SingleChartPoint[];
  /** The nominal amount, drawn as a horizontal line. */
  readonly reference: number;
}

/** Dashed and in the forecast colour where a segment leads to an estimated year. */
function segmentStyle({ points }: SingleChartData, theme: ChartTheme) {
  const estimated = (index: number): boolean => points[index]?.estimated === true;
  return {
    borderDash: ({ p1DataIndex }: { readonly p1DataIndex: number }) =>
      estimated(p1DataIndex) ? DASH : undefined,
    borderColor: ({ p1DataIndex }: { readonly p1DataIndex: number }) =>
      estimated(p1DataIndex) ? theme.forecast : undefined,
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

function pluginOptions(
  { points, reference }: SingleChartData,
  theme: ChartTheme,
  tooltip: ReturnType<typeof baseOptions>['tooltip'],
) {
  return {
    tooltip: {
      ...tooltip,
      callbacks: {
        title: (items: readonly { readonly dataIndex: number }[]) =>
          points[items[0]?.dataIndex ?? -1]?.title ?? '',
        label: (item: { readonly dataIndex: number }) => [
          ...(points[item.dataIndex]?.details ?? []),
        ],
      },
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
  const axis = { border: { color: theme.grid }, grid: { color: theme.grid } };
  const ticks = { color: theme.axis, font };
  return {
    type: 'line',
    data: {
      labels: data.points.map((point) => String(point.year)),
      datasets: [lineDataset(data, theme)],
    },
    options: {
      ...options,
      ...clickOptions(data, onSelect),
      font,
      // Room for the label of the highest point.
      layout: { padding: { top: 28, right: 8 } },
      scales: {
        x: {
          ...axis,
          grid: { display: false },
          // Years must not touch each other on a phone.
          ticks: { ...ticks, maxRotation: 0, autoSkipPadding: 12 },
        },
        y: {
          ...axis,
          beginAtZero: true,
          ticks: { ...ticks, callback: (value) => fmtShort(Number(value)) },
        },
      },
      plugins: pluginOptions(data, theme, tooltip),
    },
  };
}

/** Returns the function that draws (and redraws) the chart on the canvas. */
function renderSingleChart(
  canvas: HTMLCanvasElement,
  onSelect: (year: number) => void,
): (data: SingleChartData) => void {
  const draw = mountChart<'line'>(canvas);
  return (data) => {
    draw((theme) => singleChartConfig(data, theme, onSelect));
  };
}

export { renderSingleChart, segmentStyle, singleChartConfig };
export type { SingleChartData, SingleChartPoint };
