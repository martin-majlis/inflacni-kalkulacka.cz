/** Panel of the chart of the "amounts by year" scenario. */
import type { renderMultiChart } from '../chart/multi';
import { MULTI_CHART_TITLE, NOMINAL_BARS_LEGEND } from '../texts/chart';
import { chartPanel, createParts } from './chart-panel';
import type { ChartPanel } from './chart-panel';
import { element } from './dom';
import type { MultiChartView } from './multi-chart-data';

interface ChartModule {
  readonly renderMultiChart: typeof renderMultiChart;
}

function createMultiChartPanel(
  load: () => Promise<ChartModule> = () => import('../chart/multi'),
): ChartPanel<MultiChartView> {
  const parts = createParts(MULTI_CHART_TITLE);
  const real = element('li', 'swatch swatch--bar swatch--real');
  const estimate = element('li', 'swatch swatch--bar swatch--hatched');
  const target = element('li', 'swatch swatch--target');
  const nominal = element('li', 'swatch swatch--bar swatch--nominal', NOMINAL_BARS_LEGEND);
  const compare = element('li', 'swatch swatch--compare');
  parts.legend.append(nominal, real, compare, estimate, target);
  return chartPanel<MultiChartView>(
    parts,
    async () => {
      const { renderMultiChart } = await load();
      return renderMultiChart(parts.canvas);
    },
    (view) => {
      real.textContent = view.realLegend;
      compare.textContent = view.compareLegend;
      compare.hidden = view.compareLegend === null;
      target.textContent = view.targetLegend;
      estimate.textContent = view.estimateLegend;
      estimate.hidden = view.estimateLegend === null;
    },
  );
}

export { createMultiChartPanel };
