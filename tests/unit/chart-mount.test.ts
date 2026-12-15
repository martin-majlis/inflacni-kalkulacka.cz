/** The shared chart wrapper and its plugins, with Chart.js and the canvas faked. */
import { describe, expect, it, vi } from 'vitest';
import { renderSingleChart } from '../../src/chart/single';
import type { SingleChartData } from '../../src/chart/single';
import { defined } from './url-helpers';

interface FakePlugin {
  readonly id: string;
  readonly beforeDatasetsDraw?: (chart: unknown, args: unknown, options: unknown) => void;
  readonly afterDatasetsDraw?: (chart: unknown, args: unknown, options: unknown) => void;
}

const fake = vi.hoisted(() => ({
  plugins: [] as unknown[],
  charts: [] as unknown[],
  updates: 0,
  destroyed: 0,
}));

// Only `Chart` is used at run time; the other parts are merely passed to `register`.
// A typed mock would have to fake the whole module.
// oxlint-disable-next-line vitest/prefer-import-in-mock
vi.mock('chart.js', () => {
  class Chart {
    data: unknown;
    options: unknown;

    static register(...parts: readonly unknown[]): void {
      fake.plugins.push(...parts);
    }

    constructor(_canvas: unknown, config: { readonly data: unknown; readonly options: unknown }) {
      this.data = config.data;
      this.options = config.options;
      fake.charts.push(this);
    }

    update(): void {
      fake.updates += 1;
    }

    destroy(): void {
      fake.destroyed += 1;
    }
  }
  const parts = ['BarController', 'BarElement', 'CategoryScale', 'LinearScale'];
  const others = ['LineController', 'LineElement', 'PointElement', 'Tooltip'];
  return {
    Chart,
    ...Object.fromEntries([...parts, ...others].map((name) => [name, { id: name }])),
  };
});

const DATA: SingleChartData = {
  points: [{ year: 2000, amount: 1, estimated: false, label: 'a', title: 't', details: [] }],
  reference: 1,
};

function fakeBrowser({ reducedMotion }: { readonly reducedMotion: boolean }) {
  fake.charts.length = 0;
  const listeners: (() => void)[] = [];
  vi.stubGlobal('CanvasRenderingContext2D', Object);
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reducedMotion && query.includes('reduced-motion'),
    addEventListener: (_type: string, listener: () => void) => {
      listeners.push(listener);
    },
  }));
  return listeners;
}

const plugin = (id: string): FakePlugin =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  defined((fake.plugins as FakePlugin[]).find((part) => part.id === id));

function fakeContext() {
  return {
    save: vi.fn<() => void>(),
    restore: vi.fn<() => void>(),
    beginPath: vi.fn<() => void>(),
    moveTo: vi.fn<(x: number, y: number) => void>(),
    lineTo: vi.fn<(x: number, y: number) => void>(),
    stroke: vi.fn<() => void>(),
    fill: vi.fn<() => void>(),
    roundRect: vi.fn<() => void>(),
    fillText: vi.fn<(text: string, x: number, y: number) => void>(),
    measureText: () => ({ width: 40 }),
  };
}

describe('mountChart', () => {
  it('creates the chart once, then updates it and redraws on a scheme change', () => {
    const listeners = fakeBrowser({ reducedMotion: false });
    const render = renderSingleChart(
      document.createElement('canvas'),
      vi.fn<(year: number) => void>(),
    );

    render(DATA);
    render({ ...DATA, reference: 2 });
    for (const listener of listeners) {
      listener();
    }

    expect(fake.charts).toHaveLength(1);
    expect(fake.updates).toBe(2);
  });

  it('does not animate when reduced motion is preferred (NF-08)', () => {
    fakeBrowser({ reducedMotion: true });

    renderSingleChart(document.createElement('canvas'), vi.fn<(year: number) => void>())(DATA);

    expect(fake.charts[0]).toHaveProperty('options.animation', false);
  });

  it('draws at once, without animation, when asked to stand still', () => {
    fakeBrowser({ reducedMotion: false });
    const render = renderSingleChart(
      document.createElement('canvas'),
      vi.fn<(year: number) => void>(),
    );

    render(DATA);

    expect(fake.charts[0]).not.toHaveProperty('options.animation', false);

    render(DATA, true);

    expect(fake.charts[0]).toHaveProperty('options.animation', false);
  });

  it('makes a picture of its own: light, sharp, not responsive and still (UC-09)', () => {
    fakeBrowser({ reducedMotion: false });
    const render = renderSingleChart(
      document.createElement('canvas'),
      vi.fn<(year: number) => void>(),
    );
    const picture = render.snapshot?.(DATA, { width: 700, height: 300, scale: 3 });

    expect(picture?.width).toBe(700);
    expect(fake.charts[0]).toHaveProperty('options.responsive', false);
    expect(fake.charts[0]).toHaveProperty('options.devicePixelRatio', 3);
    expect(fake.charts[0]).toHaveProperty('options.animation', false);
    expect(fake.destroyed).toBe(1);
  });

  it('gives no picture without canvas support', () => {
    vi.unstubAllGlobals();

    const render = renderSingleChart(
      document.createElement('canvas'),
      vi.fn<(year: number) => void>(),
    );

    expect(render.snapshot?.(DATA, { width: 7, height: 3, scale: 3 })).toBeUndefined();
  });

  it('draws nothing without canvas support', () => {
    vi.unstubAllGlobals();
    fake.charts.length = 0;

    renderSingleChart(document.createElement('canvas'), vi.fn<(year: number) => void>())(DATA);

    expect(fake.charts).toHaveLength(0);
  });
});

describe('plugins', () => {
  it('draws the reference line across the chart area', () => {
    const ctx = fakeContext();
    const chart = {
      ctx,
      chartArea: { left: 10, right: 90 },
      scales: { y: { getPixelForValue: () => 50 } },
    };

    plugin('referenceLine').beforeDatasetsDraw?.(chart, {}, { value: 1, color: 'c' });

    expect(ctx.moveTo).toHaveBeenCalledWith(10, 50);
    expect(ctx.lineTo).toHaveBeenCalledWith(90, 50);
  });

  it('writes the labels beside existing points only', () => {
    const ctx = fakeContext();
    const chart = {
      ctx,
      width: 300,
      chartArea: { left: 40 },
      getDatasetMeta: () => ({ data: [{ x: 100, y: 100 }] }),
    };
    const labels = [
      { index: 0, text: 'první' },
      { index: 5, text: 'mimo' },
    ];

    plugin('pointLabels').afterDatasetsDraw?.(chart, {}, { labels });

    expect(ctx.fillText).toHaveBeenCalledTimes(1);
  });
});
