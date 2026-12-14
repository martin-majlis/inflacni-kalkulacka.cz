/**
 * Container shared by the charts: title, canvas, legend and description. A chart module (and with
 * it Chart.js) is loaded only when there is something to draw, so that the result does not wait.
 */
import { CHART_FAILED } from '../texts/chart';
import { element } from './dom';

interface ChartParts {
  readonly figure: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly legend: HTMLUListElement;
  readonly summary: HTMLElement;
}

interface ChartPanel<TView> {
  readonly element: HTMLElement;
  readonly show: (view: TView | undefined) => void;
}

/** Loads the chart module and returns the function that draws on the canvas. */
type LoadRender<TView> = () => Promise<(view: TView) => void>;

interface ViewTexts {
  /** Text alternative of the canvas (NF-06). */
  readonly description: string;
  readonly summary: string;
}

function createParts(title: string): ChartParts {
  const figure = element('figure', 'chart');
  const box = element('div', 'chart__canvas');
  const canvas = element('canvas');
  canvas.setAttribute('role', 'img');
  box.append(canvas);
  const legend = element('ul', 'chart__legend');
  const summary = element('figcaption', 'chart__summary');
  figure.append(element('h2', 'chart__title', title), box, legend, summary);
  figure.hidden = true;
  return { figure, canvas, legend, summary };
}

/** `fill` writes what differs between the charts, i.e. the legend. */
function chartPanel<TView extends ViewTexts>(
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM elements are mutable
  { figure, canvas, summary }: ChartParts,
  load: LoadRender<TView>,
  fill: (view: TView) => void,
): ChartPanel<TView> {
  let latest: TView | undefined;
  let pending: Promise<((view: TView) => void) | undefined> | undefined;

  /** A failed load is tried again with the next change. */
  async function loadChart(): Promise<((view: TView) => void) | undefined> {
    try {
      return await load();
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
      summary.textContent = view.summary;
      fill(view);
      void draw();
    },
  };
}

export { chartPanel, createParts };
export type { ChartPanel };
