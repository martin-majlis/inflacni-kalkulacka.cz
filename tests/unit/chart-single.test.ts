/** Data of the UC-01 chart, its Chart.js configuration and the panel around the canvas. */
import type { ActiveElement, Chart, ChartEvent } from 'chart.js';
import { describe, expect, it, vi } from 'vitest';
import { placeLabel } from '../../src/chart/common';
import { segmentStyle, singleChartConfig } from '../../src/chart/single';
import type { ChartTheme } from '../../src/chart/theme';
import { estimateLegend } from '../../src/texts/chart';
import { createSingleChartPanel } from '../../src/ui/single-chart';
import { singleChartView } from '../../src/ui/single-chart-data';
import { CPI } from '../fixtures/app';
import { defined } from './url-helpers';

const FILE = {
  ...CPI,
  values: {
    ...CPI.values,
    '2003': { v: 2, status: 'assumption' as const },
  },
};

const VIEW = singleChartView(
  FILE,
  { amount: 1000, from: 2000, to: 2002 },
  { description: 'Věta.' },
);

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

const plain = (text: string | null | undefined): string => (text ?? '').replaceAll(' ', ' ');

describe('singleChartView', () => {
  it('has one point for every year of the series relative to the source year', () => {
    expect(VIEW.points.map((point) => [point.year, Math.round(point.amount)])).toStrictEqual([
      [2000, 1000],
      [2001, 1100],
      [2002, 1210],
      [2003, 1234],
    ]);
    expect(VIEW.reference).toBe(1000);
    expect(VIEW.description).toBe('Věta.');
  });

  it('labels the source and target year and marks estimates (AC-01.6)', () => {
    expect(VIEW.points.map((point) => plain(point.label))).toStrictEqual([
      '2000: 1 000 Kč',
      '',
      '2002: 1 210 Kč',
      '',
    ]);
    expect(VIEW.points.map((point) => point.estimated)).toStrictEqual([false, false, false, true]);
  });

  it('describes a year in the tooltip', () => {
    const first = VIEW.points[0];
    const last = VIEW.points[3];

    expect(first?.title).toBe('Rok 2000');
    expect(first?.details.map((line) => plain(line))).toStrictEqual(['Částka: 1 000 Kč']);
    expect(last?.title).toBe('Rok 2003 – předpoklad');
    expect(last?.details.map((line) => plain(line))).toStrictEqual([
      'Částka: 1 234 Kč',
      'Inflace v roce: 2,0 %',
    ]);
  });
});

describe('amounts converted from an estimated year', () => {
  const view = singleChartView(
    FILE,
    { amount: 1000, from: 2003, to: 2000 },
    { description: 'Věta.' },
  );

  it('are estimates in final years too, all but the source year itself (use-cases 4.4)', () => {
    expect(view.points.map((point) => point.estimated)).toStrictEqual([true, true, true, false]);
    expect(view.points[0]?.title).toBe('Rok 2000 – předpoklad');
  });

  it('dashes the segment that ends in the exact source year', () => {
    const segment = segmentStyle(view, THEME);

    expect(segment.borderDash({ p0DataIndex: 2, p1DataIndex: 3 })).toStrictEqual([6, 5]);
  });
});

describe('estimateLegend', () => {
  it('names what is dashed, or nothing', () => {
    const values = {
      '2026': { v: 2.2, status: 'forecast' as const },
      '2027': { v: 2, status: 'assumption' as const },
    };

    expect(plain(estimateLegend({ kind: 'rate', values }))).toBe(
      'Čárkovaně: prognóza a předpoklad 2 %',
    );
    expect(estimateLegend({ kind: 'level', values })).toBe('Čárkovaně: prognóza a předpoklad');
    expect(estimateLegend(CPI)).toBeNull();
  });
});

describe('singleChartConfig', () => {
  const config = singleChartConfig(VIEW, THEME, vi.fn<(year: number) => void>());
  const dataset = defined(config.data.datasets[0]);

  it('plots the amounts and highlights the labelled points', () => {
    expect(config.data.labels).toStrictEqual(['2000', '2001', '2002', '2003']);
    expect(dataset.pointRadius).toStrictEqual([6, 0, 6, 0]);
    expect(config.options?.plugins?.referenceLine?.value).toBe(1000);
    expect(config.options?.plugins?.pointLabels?.labels).toMatchObject([
      { index: 0 },
      { index: 2 },
    ]);
  });

  it('dashes the segments that lead to estimated years', () => {
    const segment = segmentStyle(VIEW, THEME);

    expect(segment.borderDash({ p0DataIndex: 1, p1DataIndex: 2 })).toBeUndefined();
    expect(segment.borderDash({ p0DataIndex: 2, p1DataIndex: 3 })).toStrictEqual([6, 5]);
    expect(segment.borderColor({ p0DataIndex: 2, p1DataIndex: 3 })).toBe('forecast');
  });
});

describe('placeLabel', () => {
  const canvas = { canvasWidth: 300, taken: [] };

  it('keeps the label off the ticks of the axis', () => {
    expect(placeLabel({ x: 40, y: 100 }, 80, { ...canvas, left: 60 }).x).toBe(60);
  });

  it('keeps the label inside the canvas', () => {
    expect(placeLabel({ x: 5, y: 100 }, 80, canvas).x).toBe(0);
    expect(placeLabel({ x: 299, y: 100 }, 80, canvas).x).toBe(220);
  });

  it('moves below the point at the top edge or over another label', () => {
    const first = placeLabel({ x: 100, y: 100 }, 80, canvas);

    expect(first.y).toBeLessThan(100);
    expect(placeLabel({ x: 100, y: 5 }, 80, canvas).y).toBeGreaterThan(5);
    expect(placeLabel({ x: 110, y: 100 }, 80, { ...canvas, taken: [first] }).y).toBeGreaterThan(
      100,
    );
  });
});

describe('chart panel', () => {
  it('shows the texts and draws the newest data once the module is loaded', async () => {
    const render = vi.fn<(data: unknown) => void>();
    const load = vi.fn<() => Promise<{ renderSingleChart: () => typeof render }>>(() =>
      Promise.resolve({ renderSingleChart: () => render }),
    );
    const panel = createSingleChartPanel(vi.fn<(year: number) => void>(), load);
    const next = { ...VIEW, description: 'Jiná věta.' };

    panel.show(VIEW);
    panel.show(next);
    await vi.waitFor(() => {
      expect(render).toHaveBeenLastCalledWith(next);
    });

    expect(load).toHaveBeenCalledTimes(1);
    expect(panel.element.querySelector('canvas')?.getAttribute('aria-label')).toBe('Jiná věta.');
    expect(panel.element).toHaveProperty('hidden', false);

    // oxlint-disable-next-line unicorn/no-useless-undefined -- "nothing to show" is the argument.
    panel.show(undefined);

    expect(panel.element).toHaveProperty('hidden', true);
  });

  it('says so when the chart cannot be loaded and tries again', async () => {
    const load = vi.fn<() => Promise<never>>(() => Promise.reject(new Error('offline')));
    const panel = createSingleChartPanel(vi.fn<(year: number) => void>(), load);

    panel.show(VIEW);
    await vi.waitFor(() => {
      expect(panel.element.querySelector('figcaption')?.textContent).toContain('nepodařilo');
    });
    panel.show(VIEW);
    await vi.waitFor(() => {
      expect(load).toHaveBeenCalledTimes(2);
    });
  });
});

describe('click on the chart (UC-01 A6)', () => {
  const onSelect = vi.fn<(year: number) => void>();
  const { options } = singleChartConfig(VIEW, THEME, onSelect);
  const canvas = document.createElement('canvas');
  // Only the native event is read by the handlers; Chart.js passes more.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const event = { native: { target: canvas } as unknown as Event } as ChartEvent;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const chart = null as unknown as Chart;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const over = [{ index: 2 }] as ActiveElement[];

  it('selects the year under the pointer and nothing outside', () => {
    options?.onClick?.(event, [], chart);
    options?.onClick?.(event, over, chart);

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(2002);
  });

  it('shows a pointer over a year', () => {
    options?.onHover?.(event, over, chart);
    const overYear = canvas.style.cursor;
    options?.onHover?.(event, [], chart);

    expect([overYear, canvas.style.cursor]).toStrictEqual(['pointer', 'default']);
  });
});
