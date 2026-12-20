/** The charts of the calculator in the embed (UC-10): one panel per scenario, one of them shown. */
import type { ChartPanel } from '../ui/chart-panel';
import { createGrowthChartPanel } from '../ui/growth-chart';
import type { GrowthChartView } from '../ui/growth-chart-data';
import { createMultiChartPanel } from '../ui/multi-chart';
import type { MultiChartView } from '../ui/multi-chart-data';
import { createSingleChartPanel } from '../ui/single-chart';
import type { SingleChartView } from '../ui/single-chart-data';
import type { ViewModel } from '../ui/store';
import { chartViews } from './views';

interface Charts {
  readonly single: ChartPanel<SingleChartView>;
  readonly multi: ChartPanel<MultiChartView>;
  readonly growth: ChartPanel<GrowthChartView>;
}

function createCharts(): Charts {
  return {
    single: createSingleChartPanel(() => {
      // A click on a year selects nothing: there is no form.
    }),
    multi: createMultiChartPanel(),
    growth: createGrowthChartPanel(),
  };
}

/** Shows the chart of the scenario of the model and hides the others; all of them without one. */
function showChart(charts: Charts, model: ViewModel, shown: boolean): void {
  const views = shown ? chartViews(model) : undefined;
  charts.single.show(views?.single);
  charts.multi.show(views?.multi);
  charts.growth.show(views?.growth);
}

export { createCharts, showChart };
