/** What a chart module gives the page: drawing on the canvas and a picture for download. */
import { Chart } from 'chart.js';
import type { ChartConfiguration, ChartType } from 'chart.js';
import { mountChart } from './common';
import { readTheme } from './theme';
import type { ChartTheme } from './theme';

/** Size of a picture of a chart in layout px; `scale` is the number of its pixels per one. */
interface SnapshotSize {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
}

/**
 * A picture of the chart on a canvas of its own, in the light colours whatever the scheme of the
 * page is: not responsive, without animation or events, `scale` times sharper than the layout.
 * Undefined where a canvas cannot be drawn on.
 */
function snapshotChart<TType extends ChartType>(
  config: (theme: ChartTheme) => ChartConfiguration<TType>,
  { width, height, scale }: SnapshotSize,
): HTMLCanvasElement | undefined {
  if (typeof CanvasRenderingContext2D === 'undefined') {
    return undefined;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const described = config(readTheme(document.documentElement, 'light'));
  Object.assign(described, {
    options: {
      // oxlint-disable-next-line typescript/no-misused-spread -- the options are plain objects
      ...described.options,
      responsive: false,
      animation: false,
      devicePixelRatio: scale,
      events: [],
    },
  });
  const chart = new Chart<TType>(canvas, described);
  // Destroying the chart gives the canvas its old size back, which empties it.
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.getContext('2d')?.drawImage(canvas, 0, 0);
  chart.destroy();
  return copy;
}

/** Draws (and redraws) the data on the canvas; `snapshot` gives a picture of them for export. */
type Renderer<TData> = ((data: TData, still?: boolean) => void) & {
  readonly snapshot?: (data: TData, size: SnapshotSize) => HTMLCanvasElement | undefined;
};

/** Binds the chart described by `describe` to the canvas. */
function renderer<TData, TType extends ChartType>(
  canvas: HTMLCanvasElement,
  describe: (data: TData, theme: ChartTheme) => ChartConfiguration<TType>,
): Renderer<TData> {
  const draw = mountChart<TType>(canvas);
  return Object.assign(
    (data: TData, still?: boolean): void => {
      draw((theme) => describe(data, theme), still);
    },
    {
      snapshot: (data: TData, size: SnapshotSize) =>
        snapshotChart<TType>((theme) => describe(data, theme), size),
    },
  );
}

export { renderer };
export type { Renderer };
