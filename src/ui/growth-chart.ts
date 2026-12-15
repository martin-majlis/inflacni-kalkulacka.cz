/** Panel of the chart of the "real change" scenario. */
import type { renderGrowthChart } from '../chart/growth';
import { GROWTH_CHART_TITLE } from '../texts/chart';
import { chartPanel, createParts } from './chart-panel';
import type { ChartPanel } from './chart-panel';
import { element } from './dom';
import type { GrowthChartView } from './growth-chart-data';

interface ChartModule {
  readonly renderGrowthChart: typeof renderGrowthChart;
}

function createGrowthChartPanel(
  load: () => Promise<ChartModule> = () => import('../chart/growth'),
): ChartPanel<GrowthChartView> {
  const parts = createParts(GROWTH_CHART_TITLE);
  const real = element('li', 'swatch swatch--bar swatch--real');
  const estimate = element('li', 'swatch swatch--bar swatch--hatched');
  const compare = element('li', 'swatch swatch--bar swatch--compare');
  parts.legend.append(real, compare, estimate);
  return chartPanel<GrowthChartView>(
    parts,
    async () => {
      const { renderGrowthChart } = await load();
      return renderGrowthChart(parts.canvas);
    },
    (view) => {
      const title = parts.figure.querySelector('.chart__title');
      if (title !== null) {
        title.textContent = view.title;
      }
      real.textContent = view.realLegend;
      compare.textContent = view.compareLegend;
      compare.hidden = view.compareLegend === null;
      estimate.textContent = view.estimateLegend;
      estimate.hidden = view.estimateLegend === null;
    },
  );
}

export { createGrowthChartPanel };
