/**
 * Container of the chart: title, canvas, legend and description. The chart module (and with it
 * Chart.js) is loaded only when there is something to draw, so that the result does not wait.
 */
import type { renderSingleChart } from '../chart/single';
import { CHART_FAILED, CHART_TITLE, SERIES_LEGEND } from '../texts/chart';
import { element } from './dom';
import type { SingleChartView } from './single-chart-data';

interface ChartModule {
  readonly renderSingleChart: typeof renderSingleChart;
}

interface ChartPanel {
  readonly element: HTMLElement;
  readonly show: (view: SingleChartView | undefined) => void;
}

interface Parts {
  readonly figure: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly nominal: HTMLElement;
  readonly estimate: HTMLElement;
  readonly summary: HTMLElement;
}

function createParts(): Parts {
  const figure = element('figure', 'chart');
  const box = element('div', 'chart__canvas');
  const canvas = element('canvas');
  canvas.setAttribute('role', 'img');
  box.append(canvas);
  const legend = element('ul', 'chart__legend');
  const nominal = element('li', 'swatch swatch--nominal');
  const estimate = element('li', 'swatch swatch--forecast');
  legend.append(element('li', 'swatch swatch--real', SERIES_LEGEND), nominal, estimate);
  const summary = element('figcaption', 'chart__summary');
  figure.append(element('h2', 'chart__title', CHART_TITLE), box, legend, summary);
  return { figure, canvas, nominal, estimate, summary };
}

function createSingleChartPanel(
  onSelect: (year: number) => void,
  load: () => Promise<ChartModule> = () => import('../chart/single'),
): ChartPanel {
  const { figure, canvas, nominal, estimate, summary } = createParts();
  figure.hidden = true;
  let latest: SingleChartView | undefined;
  let pending: Promise<ReturnType<ChartModule['renderSingleChart']> | undefined> | undefined;

  /** A failed load is tried again with the next change. */
  async function loadChart(): Promise<ReturnType<ChartModule['renderSingleChart']> | undefined> {
    try {
      const { renderSingleChart } = await load();
      return renderSingleChart(canvas, onSelect);
    } catch {
      pending = undefined;
      summary.textContent = CHART_FAILED;
      return undefined;
    }
  }

  async function draw(): Promise<void> {
    pending ??= loadChart();
    const render = await pending;
    // Draws the newest data, whatever arrived while the module was loading.
    if (render !== undefined && latest !== undefined) {
      render(latest);
    }
  }

  return {
    element: figure,
    show: (view) => {
      latest = view;
      figure.hidden = view === undefined;
      if (view === undefined) {
        return;
      }
      canvas.setAttribute('aria-label', view.description);
      nominal.textContent = view.nominalLegend;
      estimate.textContent = view.estimateLegend;
      estimate.hidden = view.estimateLegend === null;
      summary.textContent = view.summary;
      void draw();
    },
  };
}

export { createSingleChartPanel };
