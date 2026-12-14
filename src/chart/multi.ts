/**
 * Bar chart of the "amounts by year" scenario (UC-02): for every year the nominal amount beside its
 * value in prices of the target year. Gets finished numbers and texts, computes nothing.
 */
import type { ChartConfiguration, ChartType, Plugin } from 'chart.js';
import { baseOptions, hatch, mountChart, tooltipCallbacks, yearScales } from './common';
import type { ChartTheme } from './theme';

/** Dash of the estimated part of a line (use-cases 4.4). */
const DASH = [6, 5];
/** Room above the bars for the label of the target year. */
const TOP = 24;

interface MultiChartYear {
  readonly year: number;
  /** Null for a year without an amount. */
  readonly nominal: number | null;
  readonly real: number | null;
  /** The converted amount depends on a forecast or an assumption: its bar is hatched. */
  readonly estimated: boolean;
  readonly title: string;
  readonly details: readonly string[];
  /** By consumer prices, where the chosen series is another one. */
  readonly compare?: { readonly amount: number; readonly estimated: boolean };
}

interface MultiChartData {
  /** Consecutive years, the target one among them. */
  readonly years: readonly MultiChartYear[];
  readonly target: number;
  readonly targetLabel: string;
}

interface Segment {
  readonly p0DataIndex: number;
  readonly p1DataIndex: number;
}

/** The vertical line at the target year and its label. */
interface TargetLineOptions {
  readonly index: number;
  readonly text: string;
  readonly color: string;
  readonly font: string;
}

declare module 'chart.js' {
  // The type parameter has to repeat the one of the augmented interface.
  interface PluginOptionsByType<TType extends ChartType> {
    targetLine?: TargetLineOptions;
  }
}

/** Behind the bars, so that it runs between the two bars of the target year. */
const targetLine: Plugin<'bar'> = {
  id: 'targetLine',
  beforeDatasetsDraw: (
    { ctx, chartArea, scales, width },
    _args,
    options: Readonly<TargetLineOptions>,
  ) => {
    const x = scales.x?.getPixelForValue(options.index);
    if (x === undefined || !Number.isFinite(x)) {
      return;
    }
    ctx.save();
    ctx.strokeStyle = options.color;
    ctx.fillStyle = options.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, chartArea.top - 6);
    ctx.lineTo(x, chartArea.bottom);
    ctx.stroke();
    ctx.font = options.font;
    ctx.textBaseline = 'bottom';
    const half = ctx.measureText(options.text).width / 2;
    // The first and last year are at the edge; the label stays inside the canvas.
    ctx.textAlign = 'center';
    ctx.fillText(options.text, Math.max(half, Math.min(x, width - half)), chartArea.top - 8);
    ctx.restore();
  },
};

const BAR_SIZE = { categoryPercentage: 0.85, barPercentage: 1 };

/** The amounts as entered: always solid, they are the user's own input. */
function nominalDataset(years: readonly MultiChartYear[], color: string) {
  return {
    ...BAR_SIZE,
    data: years.map((year) => year.nominal),
    backgroundColor: color,
    borderColor: color,
  };
}

/** The converted amounts, hatched where they are estimates (use-cases 4.4). */
function realDataset(
  years: readonly MultiChartYear[],
  { color, background }: { readonly color: string; readonly background: string },
) {
  const stripes = years.some((year) => year.estimated) ? hatch(color, background) : color;
  return {
    ...BAR_SIZE,
    data: years.map((year) => year.real),
    backgroundColor: years.map((year) => (year.estimated ? stripes : color)),
    borderColor: color,
    // The outline keeps the shape of a hatched bar.
    borderWidth: years.map((year) => (year.estimated ? 1 : 0)),
  };
}

/** The second series is a line over the bars, so that it differs by shape and not by colour only. */
function compareDataset(years: readonly MultiChartYear[], color: string) {
  return {
    type: 'line' as const,
    data: years.map((year) => year.compare?.amount ?? null),
    borderColor: color,
    backgroundColor: color,
    borderWidth: 2,
    pointStyle: 'rectRot' as const,
    pointRadius: 3,
    order: -1,
    segment: {
      borderDash: ({ p0DataIndex, p1DataIndex }: Segment) =>
        years[p0DataIndex]?.compare?.estimated === true ||
        years[p1DataIndex]?.compare?.estimated === true
          ? DASH
          : undefined,
    },
  };
}

function datasets(years: readonly MultiChartYear[], theme: ChartTheme) {
  const compared = years.some((year) => year.compare !== undefined);
  return [
    nominalDataset(years, theme.nominal),
    realDataset(years, { color: theme.line, background: theme.surface }),
    ...(compared ? [compareDataset(years, theme.compare)] : []),
  ];
}

function multiChartConfig(
  data: MultiChartData,
  theme: ChartTheme,
): ChartConfiguration<'bar' | 'line'> {
  const { years, target, targetLabel } = data;
  const { tooltip, font, ...options } = baseOptions(theme);
  return {
    type: 'bar',
    data: {
      labels: years.map((year) => String(year.year)),
      datasets: datasets(years, theme),
    },
    options: {
      ...options,
      font,
      layout: { padding: { top: TOP, right: 8 } },
      scales: yearScales(theme),
      plugins: {
        tooltip: {
          ...tooltip,
          // One entry per year: its lines cover both bars.
          filter: ({ datasetIndex }) => datasetIndex === 0,
          callbacks: tooltipCallbacks(years),
        },
        targetLine: {
          index: years.findIndex((year) => year.year === target),
          text: targetLabel,
          color: theme.text,
          font: `600 ${String(font.size)}px ${font.family}`,
        },
      },
    },
    plugins: [targetLine],
  };
}

/** Returns the function that draws (and redraws) the chart on the canvas. */
function renderMultiChart(
  canvas: HTMLCanvasElement,
): (data: MultiChartData, still?: boolean) => void {
  const draw = mountChart<'bar' | 'line'>(canvas);
  return (data, still) => {
    draw((theme) => multiChartConfig(data, theme), still);
  };
}

export { multiChartConfig, renderMultiChart, targetLine };
export type { MultiChartData };
