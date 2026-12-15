/**
 * Bar chart of the "real change" scenario (UC-04): the two values in prices of the same year, with
 * the change between them written above. Gets finished numbers and texts, computes nothing.
 */
import type { ChartConfiguration, ChartType, Plugin } from 'chart.js';
import { baseOptions, hatch, mountChart, tooltipCallbacks, yearScales } from './common';
import type { ChartTheme } from './theme';

/** Room above the bars for the change and the label of the higher bar, in px. */
const TOP = 52;
/** Baseline of the change, from the top of the canvas. */
const CHANGE_Y = 16;
const CHANGE_SIZE = 14;

interface GrowthChartBar {
  /** In prices of the target year. */
  readonly amount: number;
  /** The amount depends on a forecast or an assumption: the bar is hatched. */
  readonly estimated: boolean;
  readonly axisLabel: readonly string[];
  /** Permanent label of the bar. */
  readonly label: string;
  readonly title: string;
  readonly details: readonly string[];
  /** By consumer prices, where the chosen series is another one. */
  readonly compare?: { readonly amount: number; readonly estimated: boolean };
}

interface GrowthChartData {
  /** The earlier year first. */
  readonly bars: readonly GrowthChartBar[];
  readonly change: string;
}

interface ChangeLabelOptions {
  readonly text: string;
  readonly color: string;
  readonly font: string;
}

declare module 'chart.js' {
  // The type parameter has to repeat the one of the augmented interface.
  interface PluginOptionsByType<TType extends ChartType> {
    changeLabel?: ChangeLabelOptions;
  }
}

/** The real change, centred over both bars; squeezed rather than cut on a narrow phone. */
const changeLabel: Plugin<'bar'> = {
  id: 'changeLabel',
  afterDatasetsDraw: ({ ctx, width }, _args, options: Readonly<ChangeLabelOptions>) => {
    ctx.save();
    ctx.font = options.font;
    ctx.fillStyle = options.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(options.text, width / 2, CHANGE_Y, width);
    ctx.restore();
  },
};

function barDataset(bars: readonly GrowthChartBar[], theme: ChartTheme) {
  const color = theme.line;
  const stripes = bars.some((bar) => bar.estimated) ? hatch(color, theme.surface) : color;
  return {
    data: bars.map((bar) => bar.amount),
    backgroundColor: bars.map((bar) => (bar.estimated ? stripes : color)),
    borderColor: color,
    // The outline keeps the shape of a hatched bar.
    borderWidth: bars.map((bar) => (bar.estimated ? 1 : 0)),
    maxBarThickness: 120,
  };
}

/** The second bar of each year, by consumer prices; hatched where it is an estimate. */
function compareDataset(bars: readonly GrowthChartBar[], theme: ChartTheme) {
  const color = theme.compare;
  const estimated = bars.map((bar) => bar.compare?.estimated === true);
  const stripes = estimated.includes(true) ? hatch(color, theme.surface) : color;
  return {
    data: bars.map((bar) => bar.compare?.amount ?? null),
    backgroundColor: estimated.map((is) => (is ? stripes : color)),
    borderColor: color,
    borderWidth: estimated.map((is) => (is ? 1 : 0)),
    maxBarThickness: 120,
  };
}

function datasets(bars: readonly GrowthChartBar[], theme: ChartTheme) {
  const compared = bars.some((bar) => bar.compare !== undefined);
  return [barDataset(bars, theme), ...(compared ? [compareDataset(bars, theme)] : [])];
}

/** The axis of the bar charts, with the year of both bars however narrow the phone is. */
function bothYears(theme: ChartTheme) {
  const { x, y } = yearScales(theme);
  return { x: { ...x, ticks: { ...x.ticks, autoSkip: false, maxRotation: 0 } }, y };
}

function growthChartConfig(
  { bars, change }: GrowthChartData,
  theme: ChartTheme,
): ChartConfiguration<'bar'> {
  const { tooltip, font, ...options } = baseOptions(theme);
  return {
    type: 'bar',
    data: {
      labels: bars.map((bar) => [...bar.axisLabel]),
      datasets: datasets(bars, theme),
    },
    options: {
      ...options,
      font,
      layout: { padding: { top: TOP, right: 8 } },
      scales: bothYears(theme),
      plugins: {
        tooltip: {
          ...tooltip,
          // One entry per year: its lines cover both bars.
          filter: ({ datasetIndex }) => datasetIndex === 0,
          callbacks: tooltipCallbacks(bars),
        },
        pointLabels: {
          labels: bars.map(({ label }, index) => ({ index, text: label })),
          color: theme.text,
          background: theme.surface,
          border: theme.border,
          font: theme.font,
        },
        changeLabel: {
          text: change,
          color: theme.text,
          font: `700 ${String(CHANGE_SIZE)}px ${font.family}`,
        },
      },
    },
    plugins: [changeLabel],
  };
}

/** Returns the function that draws (and redraws) the chart on the canvas. */
function renderGrowthChart(
  canvas: HTMLCanvasElement,
): (data: GrowthChartData, still?: boolean) => void {
  const draw = mountChart<'bar'>(canvas);
  return (data, still) => {
    draw((theme) => growthChartConfig(data, theme), still);
  };
}

export { changeLabel, growthChartConfig, renderGrowthChart };
export type { GrowthChartBar, GrowthChartData };
