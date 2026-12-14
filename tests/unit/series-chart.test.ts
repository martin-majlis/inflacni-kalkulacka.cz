/** The second series of the three charts (UC-07), with the synthetic data set TEST-W. */
/* oxlint-disable import/max-dependencies -- one test of all three charts */
import { describe, expect, it, vi } from 'vitest';
import { growthChartConfig } from '../../src/chart/growth';
import { multiChartConfig } from '../../src/chart/multi';
import { singleChartConfig } from '../../src/chart/single';
import type { ChartTheme } from '../../src/chart/theme';
import { comparisonOf, pricesByRow } from '../../src/ui/comparison-model';
import { growthView } from '../../src/ui/growth-model';
import { multiChartView } from '../../src/ui/multi-chart-data';
import { multiView } from '../../src/ui/multi-model';
import { singleView } from '../../src/ui/single-model';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { loaderWith, spaced, TEST_W } from './series-load-helpers';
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

async function model(query: string, series = 'wage') {
  const store = createStore({ loader: loaderWith() });
  const models: ViewModel[] = [];
  store.subscribe((next) => {
    models.push(next);
  });
  await store.load(`?${query}&data=${TEST_W}&series=${series}`);
  return defined(models.at(-1));
}

const compareData = (datasets: readonly { readonly borderColor?: unknown }[]) =>
  datasets.filter((dataset) => dataset.borderColor === 'compare').length;

const onSelect = vi.fn<(year: number) => void>();

describe('second series of the charts', () => {
  it('draws prices beside the line of one amount', async () => {
    const { chart } = defined(
      singleView(await model('mode=single&value=1000&year=2000&target=2025')),
    );

    expect(compareData(singleChartConfig(chart, THEME, onSelect).data.datasets)).toBe(1);
    expect(spaced(chart.points.at(-1)?.details.at(-1))).toBe('Podle cen (inflace): 2 145 Kč');
    expect(chart.compareLegend).toBe('Podle cen (inflace)');
  });

  it('draws prices over the bars of amounts by year', async () => {
    const state = await model('mode=multi&values=2000:1000,2025:1000&target=2025');
    const compared = defined(comparisonOf(state));
    const chart = multiChartView(defined(multiView(state)), {
      name: 'Mzda',
      terms: 'level_growth',
      prices: pricesByRow(compared.cpi, defined(state.parsed.state)),
    });

    expect(compareData(multiChartConfig(chart, THEME).data.datasets)).toBe(1);
    expect(chart.years.at(-1)?.compare?.amount).toBe(1000);
  });

  it('draws a second pair of bars for the real change', async () => {
    const { chart } = defined(
      growthView(await model('mode=growth&values=2000:1000,2025:3000&target=2025')),
    );

    expect(compareData(growthChartConfig(chart, THEME).data.datasets)).toBe(1);
    expect(chart.realLegend).toBe('Podle řady: Průměrná hrubá měsíční mzda');
  });

  it('has none for consumer prices', async () => {
    const view = singleView(await model('mode=single&value=1000&year=2000&target=2025', 'cpi'));
    const { chart } = defined(view);

    expect(compareData(singleChartConfig(chart, THEME, onSelect).data.datasets)).toBe(0);
    expect(chart.compareLegend).toBeNull();
  });
});
