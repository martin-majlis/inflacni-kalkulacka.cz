/** Chart.js configuration of the UC-04 chart. */
import { describe, expect, it, vi } from 'vitest';
import { hatch } from '../../src/chart/common';
import { changeLabel, growthChartConfig } from '../../src/chart/growth';
import type { ChartTheme } from '../../src/chart/theme';
import { growthView } from '../../src/ui/growth-model';
import { modelOf } from '../fixtures/v0-app';
import { defined } from './url-helpers';

const THEME: ChartTheme = {
  line: 'line',
  nominal: 'nominal',
  compare: 'compare',
  forecast: 'forecast',
  grid: 'grid',
  axis: 'axis',
  text: 'text',
  surface: 'surface',
  border: 'border',
  font: 'sans',
};

describe('growthChartConfig', () => {
  it('draws two bars with their years, the estimated one outlined', async () => {
    // jsdom has no canvas: the stripes fall back to the plain colour.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { chart } = defined(
      growthView(await modelOf('?mode=growth&values=2025:100,2030:100&target=2025')),
    );
    const { data, options } = growthChartConfig(chart, THEME);

    expect(data.labels).toStrictEqual([['2025'], ['2030', 'v cenách', 'roku 2025']]);
    expect(data.datasets[0]?.borderWidth).toStrictEqual([0, 1]);
    expect(options?.plugins?.changeLabel?.text).toBe(chart.change);
  });

  it('writes the change in the middle of the canvas, never wider than it', () => {
    const ctx = {
      save: vi.fn<() => void>(),
      restore: vi.fn<() => void>(),
      fillText: vi.fn<(...args: readonly unknown[]) => void>(),
    };
    // Only the fields above are used; Chart.js passes a whole chart.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const plugin = changeLabel as unknown as {
      readonly afterDatasetsDraw: (chart: unknown, args: unknown, options: unknown) => void;
    };

    plugin.afterDatasetsDraw({ ctx, width: 300 }, {}, { text: 'změna' });

    expect(ctx.fillText).toHaveBeenCalledExactlyOnceWith('změna', 150, 16, 300);
  });
});

describe('hatch', () => {
  it('paints diagonal stripes of the colour over the background', () => {
    const tile = {
      fillRect: vi.fn<(...args: readonly unknown[]) => void>(),
      beginPath: vi.fn<() => void>(),
      moveTo: vi.fn<(...args: readonly unknown[]) => void>(),
      lineTo: vi.fn<(...args: readonly unknown[]) => void>(),
      stroke: vi.fn<() => void>(),
      createPattern: () => 'pattern',
    };
    const context = { ...tile, createPattern: () => 'pattern' };
    // Only the methods above are used; jsdom has no canvas of its own.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);

    expect(hatch('red', 'white')).toBe('pattern');
    expect(context.stroke).toHaveBeenCalledTimes(1);
  });
});
