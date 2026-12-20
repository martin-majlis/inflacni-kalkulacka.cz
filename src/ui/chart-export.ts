/**
 * "Download the chart (PNG)" (UC-09): the button under a chart and the download of its picture.
 * The picture is made on a canvas off screen, only when asked for; its code is fetched then.
 */
import type { LegendItem } from '../chart/export';
import { EXPORT_BUTTON, EXPORT_DONE, EXPORT_FAILED } from '../texts/chart';
import { element } from './dom';
import { embedCodeOf } from './embed-code-model';
import { createEmbedControl } from './embed-code';
import type { EmbedControl } from './embed-code';
import { exportInfoOf } from './export-model';
import type { ExportInfo } from './export-model';
import type { ViewModel } from './store';

interface PictureSize {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
}

/** A picture of the chart in the size asked for; undefined where it cannot be made. */
type Snapshot = (size: PictureSize) => HTMLCanvasElement | undefined;

/** The charts of all scenarios are in the page, but only the one of the result on screen is shown. */
const shown: { info?: () => ExportInfo | undefined } = {};

/** The status lines of all buttons: what was said about a result is not true of the next one. */
const statuses = new Set<HTMLElement>();

/** The embed codes of all charts (UC-10): they show the code of the result on screen. */
const embeds = new Set<EmbedControl>();

/** The page tells which result it shows; the address is worked out when the picture is made. */
function showExportOf(model: Readonly<ViewModel>): void {
  for (const status of statuses) {
    status.textContent = '';
  }
  shown.info = () => exportInfoOf(model, window.location.href);
  for (const embed of embeds) {
    embed.show(() => embedCodeOf(model, window.location.href));
  }
}

/** The visible items of the legend of a chart. */
function legendOf(legend: HTMLElement): readonly LegendItem[] {
  return [...legend.children]
    .flatMap((item) => (item instanceof HTMLElement && item.hidden === false ? [item] : []))
    .map((item) => ({ text: item.textContent ?? '', kinds: [...item.classList] }));
}

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- a blob is mutable
function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM elements are mutable
function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  // oxlint-disable-next-line promise/avoid-new -- `toBlob` takes a callback
  return new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
}

/** Makes the picture and downloads it; the message is for the status line. */
async function exportChart(snapshot: Snapshot | undefined, legend: HTMLElement): Promise<string> {
  const info = shown.info?.();
  if (info === undefined || snapshot === undefined) {
    return EXPORT_FAILED;
  }
  try {
    const { CHART_SIZE, composeImage } = await import('../chart/export');
    const chart = snapshot(CHART_SIZE);
    const image =
      chart === undefined
        ? undefined
        : composeImage({ ...info.content, legend: legendOf(legend) }, chart);
    const blob = image === undefined ? null : await toBlob(image);
    if (blob === null) {
      return EXPORT_FAILED;
    }
    download(blob, info.filename);
    return EXPORT_DONE;
  } catch {
    return EXPORT_FAILED;
  }
}

interface ExportControl {
  readonly element: HTMLElement;
  /** `picture` gives the snapshot function of the chart, once its module is there. */
  readonly bind: (legend: HTMLElement, picture: () => Promise<Snapshot | undefined>) => void;
}

/** A picture needs a canvas to draw on; without one there is no button to offer. */
const canCanvas = (): boolean => document.createElement('canvas').getContext('2d') !== null;

function createExportControl(): ExportControl {
  const root = element('div', 'chart__actions');
  const button = element('button', 'btn btn--secondary', EXPORT_BUTTON);
  button.type = 'button';
  button.hidden = !canCanvas();
  const embed = createEmbedControl();
  embed.show();
  embeds.add(embed);
  const status = element('p', 'chart__status');
  status.setAttribute('role', 'status');
  statuses.add(status);
  root.append(button, status, embed.element);
  return {
    element: root,
    bind: (legend, picture) => {
      button.addEventListener('click', () => {
        // Not `disabled`: that would drop the focus from the button.
        if (button.getAttribute('aria-busy') === 'true') {
          return;
        }
        button.setAttribute('aria-busy', 'true');
        status.textContent = '';
        void (async () => {
          try {
            status.textContent = await exportChart(await picture(), legend);
          } finally {
            button.removeAttribute('aria-busy');
          }
        })();
      });
    },
  };
}

export { createExportControl, showExportOf };
export type { ExportControl, Snapshot };
