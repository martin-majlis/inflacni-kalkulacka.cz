/**
 * Container shared by the charts: title, canvas, legend and description. A chart module (and with
 * it Chart.js) is loaded only when there is something to draw, so that the result does not wait.
 * A chart below the fold is drawn when it comes on screen (NF-10); its module is fetched when the
 * page is idle, so that printing can still draw it at once.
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

/** Draws the view on the canvas; `still` draws it at once, without animation. */
type Render<TView> = (view: TView, still?: boolean) => void;

/** Loads the chart module and returns the function that draws on the canvas. */
type LoadRender<TView> = () => Promise<Render<TView>>;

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

/** Runs `task` when the page has loaded and has nothing else to do. */
function whenIdle(task: () => void): void {
  const schedule = (): void => {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(task);
    } else {
      setTimeout(task, 0);
    }
  };
  if (document.readyState === 'complete') {
    schedule();
  } else {
    window.addEventListener('load', schedule, { once: true });
  }
}

/**
 * Returns a function that runs `draw` once `node` has come on screen: at once from then on, and
 * where that cannot be observed. `prepare` runs in idle time while the screen is waited for.
 */
function whenOnScreen(node: Element, draw: () => void, prepare: () => void): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    return draw;
  }
  let seen = false;
  let watching = false;
  return () => {
    if (seen) {
      draw();
      return;
    }
    if (watching) {
      return;
    }
    watching = true;
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM entries are mutable
    const observer = new IntersectionObserver((entries) => {
      // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM entries are mutable
      if (entries.some((entry) => entry.isIntersecting)) {
        seen = true;
        observer.disconnect();
        draw();
      }
    });
    observer.observe(node);
    whenIdle(prepare);
  };
}

/** Loads the module once; `ready` gives its renderer without waiting, once it is there. */
function createModule<TView>(load: LoadRender<TView>) {
  let render: Render<TView> | undefined;
  let pending: Promise<Render<TView> | undefined> | undefined;

  /** A failed load gives nothing and is tried again with the next call. */
  async function attempt(): Promise<Render<TView> | undefined> {
    try {
      render = await load();
      return render;
    } catch {
      pending = undefined;
      return undefined;
    }
  }

  return {
    ready: (): Render<TView> | undefined => render,
    fetch: (): Promise<Render<TView> | undefined> => (pending ??= attempt()),
  };
}

/**
 * Runs `draw` before a print of a page showing `figure`: a chart never scrolled to is printed too,
 * and nothing can be waited for then.
 */
function beforePrint(figure: Element, draw: () => void): void {
  window.addEventListener('beforeprint', () => {
    if (figure.closest('[hidden]') === null) {
      draw();
    }
  });
}

/** `fill` writes what differs between the charts, i.e. the legend. */
function chartPanel<TView extends ViewTexts>(
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM elements are mutable
  { figure, canvas, summary }: ChartParts,
  load: LoadRender<TView>,
  fill: (view: TView) => void,
): ChartPanel<TView> {
  let latest: TView | undefined;
  const module = createModule(load);

  async function draw(): Promise<void> {
    const render = await module.fetch();
    if (render === undefined) {
      summary.textContent = CHART_FAILED;
    } else if (latest !== undefined) {
      // Draws the newest data, whatever arrived while the module was loading.
      render(latest);
    }
  }

  const drawWhenSeen = whenOnScreen(
    figure,
    () => {
      void draw();
    },
    () => {
      void module.fetch();
    },
  );

  beforePrint(figure, () => {
    if (latest !== undefined) {
      module.ready()?.(latest, true);
    }
  });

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
      drawWhenSeen();
    },
  };
}

export { chartPanel, createParts };
export type { ChartPanel };
