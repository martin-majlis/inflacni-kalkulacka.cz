/** Data of the UC-02 chart, its Chart.js configuration and the panel around the canvas. */
import { describe, expect, it, vi } from 'vitest';
import { hatch } from '../../src/chart/common';
import { multiChartConfig, targetLine } from '../../src/chart/multi';
import type { ChartTheme } from '../../src/chart/theme';
import { createMultiChartPanel } from '../../src/ui/multi-chart';
import { multiChartView } from '../../src/ui/multi-chart-data';
import { multiView } from '../../src/ui/multi-model';
import type { MultiRowView, MultiView } from '../../src/ui/multi-model';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { V0, cpi, loader } from './multi-helpers';
import { defined } from './url-helpers';

const row = (
  year: number,
  nominal: number,
  estimates: MultiRowView['estimates'] = [],
): MultiRowView => ({
  year,
  nominal,
  k: 2,
  real: nominal * 2,
  status: estimates[0] ?? 'final',
  estimates,
});

const VIEW: MultiView = {
  target: 2005,
  nominalSum: 300,
  realSum: 600,
  rows: [row(2000, 100), row(2002, 200, ['forecast'])],
  file: cpi,
  result: {
    nominalSum: 300,
    realSum: 600,
    diffPct: 100,
    rows: [],
    hasForecast: false,
    forecastYears: [],
  },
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
  compare: 'compare',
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

  it('marks the converted value as an estimate in the tooltip', () => {
    const details = view.years[2]?.details.map((line) => plain(line));

    expect(details?.at(-1)).toBe('V cenách roku 2005: 400 Kč (odhad)');
  });

  it('draws 27 groups for 27 years and no estimate legend without one', () => {
    const rows = Array.from({ length: 27 }, (_, at) => row(2000 + at, 1000));
    const all = multiChartView({ ...VIEW, target: 2026, rows });

    expect(all.years).toHaveLength(27);
    expect(all.estimateLegend).toBeNull();
  });
});

/** The hatched years and the legend of the chart of a link, on the V0 data. */
async function hatched(search: string) {
  const store = createStore({ loader });
  const listener = vi.fn<(model: ViewModel) => void>();
  store.subscribe(listener);
  await store.load(`?mode=multi&${search}&data=${V0}`);
  const [model] = defined(listener.mock.lastCall);
  const chart = multiChartView(defined(multiView(model)));
  const years = chart.years.filter((year) => year.estimated).map((year) => year.year);
  return { years, legend: chart.estimateLegend };
}

describe('hatching of converted amounts on the V0 data (use-cases 4.4)', () => {
  it('marks every final year converted into a forecast target', async () => {
    const { years, legend } = await hatched('values=2000-2026:1000&target=2026');

    expect([years.length, years[0], years.at(-1)]).toStrictEqual([26, 2000, 2025]);
    expect(legend).toBe('Šrafovaně: prognóza');
  });

  it('names both kinds for a target behind the forecast', async () => {
    const { years, legend } = await hatched('values=2000-2020:1000&target=2030');

    expect(years).toHaveLength(21);
    expect(legend).toBe('Šrafovaně: prognóza a předpoklad');
  });

  it('marks a later year converted into a final target', async () => {
    const { years, legend } = await hatched('values=2020:1000,2030:1000&target=2025');

    expect(years).toStrictEqual([2030]);
    expect(legend).toBe('Šrafovaně: prognóza a předpoklad');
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
    // The entered amounts stay solid, only converted ones are outlined and hatched.
    expect(config.data.datasets.map((dataset) => dataset.borderWidth)).toStrictEqual([
      undefined,
      [0, 0, 1, 0, 0, 0],
    ]);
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
