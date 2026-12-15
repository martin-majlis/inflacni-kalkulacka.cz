/**
 * Shared part of all charts: registration of the used Chart.js pieces only, the reference line and
 * point label plugins, theme changes and reduced motion.
 */
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import type { ChartConfiguration, ChartType, Plugin } from 'chart.js';
import { fmtShort } from '../format/number';
import { readTheme } from './theme';
import type { ChartTheme } from './theme';

/** Smallest text of a chart in px (NF-04). */
const FONT_SIZE = 12;
const ANIMATION_MS = 300;
/** Size of one tile of the hatching and width of its stripe, in px. */
const TILE = 5;
const STRIPE = 1.75;
const LABEL_PADDING = 4;
const LABEL_GAP = 8;
const LABEL_HEIGHT = FONT_SIZE + 2 * LABEL_PADDING;

/** A horizontal line at one value of the y axis. */
interface ReferenceLineOptions {
  readonly value: number;
  readonly color: string;
}

/** Permanent labels beside points of the first dataset. */
interface PointLabelOptions {
  readonly labels: readonly { readonly index: number; readonly text: string }[];
  readonly color: string;
  readonly background: string;
  readonly border: string;
  readonly font: string;
}

declare module 'chart.js' {
  // The type parameter has to repeat the one of the augmented interface.
  interface PluginOptionsByType<TType extends ChartType> {
    referenceLine?: ReferenceLineOptions;
    pointLabels?: PointLabelOptions;
  }
}

const referenceLine: Plugin = {
  id: 'referenceLine',
  beforeDatasetsDraw: ({ ctx, chartArea, scales }, _args, options: ReferenceLineOptions) => {
    const y = scales.y?.getPixelForValue(options.value);
    if (y === undefined || !Number.isFinite(y)) {
      return;
    }
    ctx.save();
    ctx.strokeStyle = options.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(chartArea.left, y);
    ctx.lineTo(chartArea.right, y);
    ctx.stroke();
    ctx.restore();
  },
};

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
}

const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && Math.abs(a.y - b.y) < LABEL_HEIGHT;

/** Above the point, right of `left` (not over the ticks of the axis), inside the canvas; below it when there is no room or another label is there. */
function placeLabel(
  point: { readonly x: number; readonly y: number },
  width: number,
  {
    canvasWidth,
    left = 0,
    taken,
  }: { readonly canvasWidth: number; readonly left?: number; readonly taken: readonly Box[] },
): Box {
  const x = Math.max(left, Math.min(point.x - width / 2, canvasWidth - width));
  const above = { x, y: point.y - LABEL_GAP - LABEL_HEIGHT, width };
  const free = above.y >= 0 && !taken.some((box) => overlaps(above, box));
  return free ? above : { x, y: point.y + LABEL_GAP, width };
}

const pointLabels: Plugin = {
  id: 'pointLabels',
  afterDatasetsDraw: (chart, _args, options: PointLabelOptions) => {
    const { ctx } = chart;
    const points = chart.getDatasetMeta(0).data;
    const taken: Box[] = [];
    ctx.save();
    ctx.font = `600 ${FONT_SIZE}px ${options.font}`;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 1;
    // A chart without labels gets empty options.
    const labels = (options.labels ?? []).flatMap(({ index, text }) => {
      const point = points[index];
      return point === undefined ? [] : [{ point, text }];
    });
    for (const { point, text } of labels) {
      const width = ctx.measureText(text).width + 2 * LABEL_PADDING;
      const box = placeLabel(point, width, {
        canvasWidth: chart.width,
        left: chart.chartArea.left,
        taken,
      });
      taken.push(box);
      ctx.fillStyle = options.background;
      ctx.strokeStyle = options.border;
      ctx.beginPath();
      ctx.roundRect(box.x, box.y, box.width, LABEL_HEIGHT, LABEL_PADDING);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = options.color;
      ctx.fillText(text, box.x + LABEL_PADDING, box.y + LABEL_HEIGHT / 2);
    }
    ctx.restore();
  },
};

// Not test setup: Chart.js needs its parts registered once, when the module loads.
// oxlint-disable-next-line vitest/require-hook
Chart.register(
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  referenceLine,
  pointLabels,
);

/** Diagonal stripes in the series colour; the plain colour where a canvas cannot make them. */
function hatch(color: string, background: string): CanvasPattern | string {
  const tile = document.createElement('canvas');
  tile.width = TILE;
  tile.height = TILE;
  const ctx = tile.getContext('2d');
  if (ctx === null) {
    return color;
  }
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, TILE, TILE);
  ctx.strokeStyle = color;
  ctx.lineWidth = STRIPE;
  ctx.beginPath();
  // The corner strokes continue the diagonal across the edges of the tile.
  for (const shift of [-TILE, 0, TILE]) {
    ctx.moveTo(shift, TILE);
    ctx.lineTo(shift + TILE, 0);
  }
  ctx.stroke();
  return ctx.createPattern(tile, 'repeat') ?? color;
}

/** Options every chart starts with: sizing by the container, motion, font and tooltip colours. */
function baseOptions(theme: ChartTheme) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const font = { family: theme.font, size: FONT_SIZE };
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: still ? (false as const) : { duration: ANIMATION_MS },
    color: theme.axis,
    font,
    // A tap anywhere over a year shows its tooltip (NF-04).
    interaction: { mode: 'index' as const, intersect: false },
    tooltip: {
      backgroundColor: theme.surface,
      titleColor: theme.text,
      bodyColor: theme.text,
      borderColor: theme.border,
      borderWidth: 1,
      displayColors: false,
      titleFont: font,
      bodyFont: font,
    },
  };
}

/** Axes of a chart of years: every year of the x axis, amounts in short form on the y axis. */
function yearScales(theme: ChartTheme) {
  const axis = { border: { color: theme.grid }, grid: { color: theme.grid } };
  const ticks = { color: theme.axis, font: { family: theme.font, size: FONT_SIZE } };
  return {
    x: {
      ...axis,
      grid: { display: false },
      // Years must not touch each other on a phone.
      ticks: { ...ticks, maxRotation: 0, autoSkipPadding: 12 },
    },
    y: {
      ...axis,
      beginAtZero: true,
      ticks: { ...ticks, callback: (value: number | string) => fmtShort(Number(value)) },
    },
  };
}

/** Title and lines of a tooltip, taken from the year under the pointer. */
function tooltipCallbacks(
  years: readonly { readonly title: string; readonly details: readonly string[] }[],
) {
  return {
    title: (items: readonly { readonly dataIndex: number }[]) =>
      years[items[0]?.dataIndex ?? -1]?.title ?? '',
    label: (item: { readonly dataIndex: number }) => [...(years[item.dataIndex]?.details ?? [])],
  };
}

type ChartBuilder<TType extends ChartType> = (theme: ChartTheme) => ChartConfiguration<TType>;

/**
 * Binds a chart to a canvas. The returned function draws what the builder describes; the last
 * builder is run again when the colour scheme changes, so that the colours follow the tokens.
 * `still` draws at once, without animation: a print does not wait for one.
 */
function mountChart<TType extends ChartType>(
  canvas: HTMLCanvasElement,
): (build: ChartBuilder<TType>, still?: boolean) => void {
  // Without canvas support the text beside the chart has to do.
  if (typeof CanvasRenderingContext2D === 'undefined') {
    return () => {
      // Nothing to draw on.
    };
  }
  let chart: Chart<TType> | undefined;
  let latest: ChartBuilder<TType> | undefined;
  const draw = (still = false): void => {
    if (latest === undefined) {
      return;
    }
    const config = latest(readTheme(canvas.parentElement ?? document.documentElement));
    if (still && config.options !== undefined) {
      config.options.animation = false;
    }
    if (chart === undefined) {
      chart = new Chart<TType>(canvas, config);
      return;
    }
    chart.data = config.data;
    if (config.options !== undefined) {
      chart.options = config.options;
    }
    chart.update();
  };
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    draw();
  });
  return (build, still) => {
    latest = build;
    draw(still);
  };
}

export { baseOptions, hatch, mountChart, placeLabel, tooltipCallbacks, yearScales };
