/** Panel of the chart of the "one amount" scenario. */
import type { renderSingleChart } from '../chart/single';
import { CHART_TITLE, SERIES_LEGEND } from '../texts/chart';
import { chartPanel, createParts } from './chart-panel';
import type { ChartPanel } from './chart-panel';
import { element } from './dom';
import type { SingleChartView } from './single-chart-data';

interface ChartModule {
  readonly renderSingleChart: typeof renderSingleChart;
}

function createSingleChartPanel(
  onSelect: (year: number) => void,
  load: () => Promise<ChartModule> = () => import('../chart/single'),
): ChartPanel<SingleChartView> {
  const parts = createParts(CHART_TITLE);
  const nominal = element('li', 'swatch swatch--nominal');
  const estimate = element('li', 'swatch swatch--forecast');
  parts.legend.append(element('li', 'swatch swatch--real', SERIES_LEGEND), nominal, estimate);
  return chartPanel<SingleChartView>(
    parts,
    async () => {
      const { renderSingleChart } = await load();
      return renderSingleChart(parts.canvas, onSelect);
    },
    (view) => {
      nominal.textContent = view.nominalLegend;
      estimate.textContent = view.estimateLegend;
      estimate.hidden = view.estimateLegend === null;
    },
  );
}

export { createSingleChartPanel };
