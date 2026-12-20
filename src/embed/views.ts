/** The data of the chart of the scenario the model is in; the charts of the others get none. */
import { growthView } from '../ui/growth-model';
import type { GrowthChartView } from '../ui/growth-chart-data';
import { multiChartView } from '../ui/multi-chart-data';
import type { MultiChartView } from '../ui/multi-chart-data';
import { multiView } from '../ui/multi-model';
import { shownSeries } from '../ui/multi-series';
import type { SingleChartView } from '../ui/single-chart-data';
import { singleView } from '../ui/single-model';
import type { ViewModel } from '../ui/store';

interface ChartViews {
  readonly single: SingleChartView | undefined;
  readonly multi: MultiChartView | undefined;
  readonly growth: GrowthChartView | undefined;
}

function chartViews(model: ViewModel): ChartViews {
  const mode = model.parsed.state?.mode;
  const multi = multiView(model);
  return {
    single: mode === 'single' ? singleView(model)?.chart : undefined,
    multi:
      mode === 'multi' && multi !== undefined
        ? multiChartView(multi, shownSeries(model) ?? { name: '' })
        : undefined,
    growth: mode === 'growth' ? growthView(model)?.chart : undefined,
  };
}

export { chartViews };
