/** Data of the UC-02 chart, its Chart.js configuration and the panel around the canvas. */
import { describe, expect, it, vi } from 'vitest';
import { hatch, multiChartConfig, targetLine } from '../../src/chart/multi';
import type { ChartTheme } from '../../src/chart/theme';
import { createMultiChartPanel } from '../../src/ui/multi-chart';
import { multiChartView } from '../../src/ui/multi-chart-data';
import type { MultiRowView, MultiView } from '../../src/ui/multi-model';

const row = (
  year: number,
  nominal: number,
  status: MultiRowView['status'] = 'final',
): MultiRowView => ({ year, nominal, k: 2, real: nominal * 2, status });

const VIEW: MultiView = {
  target: 2005,
  nominalSum: 300,
  realSum: 600,
  rows: [row(2000, 100), row(2002, 200, 'forecast')],
  texts: {
    headline: '600 Kč',
    sentence: 'Věta.',
    secondary: '',
    explanation: '',
    forecastNote: null,
  },
};

const THEME: ChartTheme = {
  line: 'line',
  nominal: 'nominal',
  forecast: 'forecast',
  grid: 'grid',
  axis: 'axis',
  text: 'text',
  surface: 'surface',
  border: 'border',
  font: 'sans',
};

const plain = (text: string): string => text.replaceAll('\u00A0', ' ');

describe('multiChartView', () => {
  const view = multiChartView(VIEW);

  it('has a group for every year up to the target, empty without an amount', () => {
    expect(view.years.map((year) => [year.year, year.nominal, year.real])).toStrictEqual([
      [2000, 100, 200],
      [2001, null, null],
      [2002, 200, 400],
      [2003, null, null],
      [2004, null, null],
      [2005, null, null],
    ]);
    expect(view.years.map((year) => year.estimated)).toStrictEqual([
      false,
      false,
      true,
      false,
      false,
      false,
    ]);
  });

  it('describes the chart and marks estimates in words', () => {
    expect(view.description).toBe('Věta.');
    expect(view.estimateLegend).toBe('Šrafovaně: prognóza');
    expect(view.years[2]?.title).toBe('Rok 2002 – prognóza');
    expect(view.years[0]?.details.map((line) => plain(line))).toStrictEqual([
      'Nominálně: 100 Kč',
      'V cenách roku 2005: 200 Kč',
    ]);
    expect(view.summary).toContain('pro roky 2000–2005');
  });

  it('draws 27 groups for 27 years and no estimate legend without one', () => {
    const rows = Array.from({ length: 27 }, (_, at) => row(2000 + at, 1000));
    const all = multiChartView({ ...VIEW, target: 2026, rows });

    expect(all.years).toHaveLength(27);
    expect(all.estimateLegend).toBeNull();
  });
});

describe('multiChartConfig', () => {
  it('plots the nominal and the converted amounts side by side', () => {
    // jsdom has no canvas; without a context the bars keep their plain colour.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const config = multiChartConfig(multiChartView(VIEW), THEME);

    expect(config.data.datasets.map((dataset) => dataset.borderColor)).toStrictEqual([
      'nominal',
      'line',
    ]);
    expect(config.data.datasets[1]?.data).toStrictEqual([200, null, 400, null, null, null]);
    expect(config.data.datasets[0]?.borderWidth).toStrictEqual([0, 0, 1, 0, 0, 0]);
    expect(config.options?.plugins?.targetLine).toMatchObject({ index: 5 });
  });

  it('keeps the colour where stripes cannot be painted', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    expect(hatch('red', 'white')).toBe('red');
  });
});

describe('target line', () => {
  it('keeps its label inside the canvas and skips an unknown year', () => {
    const ctx = {
      save: vi.fn<() => void>(),
      restore: vi.fn<() => void>(),
      beginPath: vi.fn<() => void>(),
      moveTo: vi.fn<(x: number, y: number) => void>(),
      lineTo: vi.fn<(x: number, y: number) => void>(),
      stroke: vi.fn<() => void>(),
      fillText: vi.fn<(text: string, x: number, y: number) => void>(),
      measureText: () => ({ width: 60 }),
    };
    const chart = (x: number) => ({
      ctx,
      width: 300,
      chartArea: { top: 24, bottom: 200 },
      scales: { x: { getPixelForValue: () => x } },
    });
    // Only the fields above are read; Chart.js passes a whole chart.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const plugin = targetLine as unknown as {
      readonly beforeDatasetsDraw: (chart: unknown, args: unknown, options: unknown) => void;
    };
    const draw = (x: number): void => {
      plugin.beforeDatasetsDraw(chart(x), {}, { text: 'cíl' });
    };

    draw(Number.NaN);
    draw(295);

    expect(ctx.fillText).toHaveBeenCalledExactlyOnceWith('cíl', 270, 16);
  });
});

describe('chart panel', () => {
  it('fills the legend and draws once the module is loaded', async () => {
    const render = vi.fn<(data: unknown) => void>();
    const panel = createMultiChartPanel(() => Promise.resolve({ renderMultiChart: () => render }));
    const view = multiChartView(VIEW);

    panel.show(view);
    await vi.waitFor(() => {
      expect(render).toHaveBeenLastCalledWith(view);
    });

    expect(panel.element.textContent).toContain('Šrafovaně: prognóza');
    expect(panel.element.querySelector('canvas')).toHaveProperty('ariaLabel', 'Věta.');

    // oxlint-disable-next-line unicorn/no-useless-undefined -- "nothing to show" is the argument.
    panel.show(undefined);

    expect(panel.element).toHaveProperty('hidden', true);
  });
});
