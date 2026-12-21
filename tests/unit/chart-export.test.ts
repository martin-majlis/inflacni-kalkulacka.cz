/** The picture of a chart (UC-09): wrapping of its text and the button that downloads it. */
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { composeImage } from '../../src/chart/export';
import { wrapText, wrapUrl } from '../../src/chart/wrap';
import { chartPanel, createParts } from '../../src/ui/chart-panel';
import type { csvOf } from '../../src/ui/csv-model';
import type { ExportInfo, exportInfoOf } from '../../src/ui/export-model';
import { showExportOf } from '../../src/ui/chart-export';
import type { ViewModel } from '../../src/ui/store';
import { defined } from './url-helpers';

const mocks = vi.hoisted(() => ({
  compose: vi.fn<typeof composeImage>(),
  info: vi.fn<typeof exportInfoOf>(),
  csv: vi.fn<typeof csvOf>(),
}));

vi.mock(import('../../src/ui/csv-model'), () => ({ csvOf: mocks.csv }));

vi.mock(import('../../src/ui/export-model'), () => ({ exportInfoOf: mocks.info }));

vi.mock(import('../../src/chart/export'), async (original) => ({
  ...(await original()),
  composeImage: mocks.compose,
}));

/** Every character is 10 wide. */
const measure = (text: string): number => text.length * 10;

describe('wrapUrl', () => {
  it('breaks after an ampersand and cuts what is still too long', () => {
    expect(wrapUrl('http://a/?x=1&y=2&z=3', 150, measure)).toStrictEqual([
      'http://a/?x=1&',
      'y=2&z=3',
    ]);
    expect(wrapUrl('http://a/?x=12&y=2026-12-14', 130, measure)).toStrictEqual([
      'http://a/?',
      'x=12&',
      'y=2026-12-14',
    ]);
    expect(wrapUrl('abcdefghij', 40, measure)).toStrictEqual(['abcd', 'efgh', 'ij']);
  });
});

describe('wrapText', () => {
  it('keeps an amount with a no-break space together', () => {
    expect(wrapText('aaa 48\u00A0971\u00A0Kč', 100, measure)).toStrictEqual([
      'aaa',
      '48\u00A0971\u00A0Kč',
    ]);
  });

  it('breaks the text between words', () => {
    expect(wrapText('aaa bbb ccc', 70, measure)).toStrictEqual(['aaa bbb', 'ccc']);
  });

  it('cuts an address that has no place to break at', () => {
    expect(wrapText('see https://example.org/long', 80, measure)).toStrictEqual([
      'see',
      'https://',
      'example.',
      'org/long',
    ]);
  });

  it('gives no line for an empty text', () => {
    expect(wrapText('  ', 80, measure)).toStrictEqual([]);
  });
});

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only passed on to a mock
const MODEL = {} as unknown as ViewModel;

interface View {
  readonly description: string;
  readonly summary: string;
}

const INFO: ExportInfo = {
  content: { headline: '2 145 Kč', sentence: 's', source: ['Zdroj'], url: 'https://x.cz/?a=1' },
  filename: 'inflacni-kalkulacka-2145-kc-2025.png',
};

type Snapshot = (view: View, size: unknown) => HTMLCanvasElement | undefined;

/** Enough of a drawing surface to be told that there is one. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
const fakeContext = (): CanvasRenderingContext2D => ({}) as CanvasRenderingContext2D;

/** A panel whose chart gives `snapshot`, with one legend item. */
function panel({
  snapshot,
  canvas = true,
}: { readonly snapshot?: Snapshot; readonly canvas?: boolean } = {}) {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    canvas ? fakeContext() : null,
  );
  const render = Object.assign(
    vi.fn<(view: View, still?: boolean) => void>(),
    snapshot === undefined ? {} : { snapshot },
  );
  onTestFinished(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    mocks.compose.mockReset();
    mocks.info.mockReset();
    mocks.csv.mockReset();
  });
  const parts = createParts('t');
  const item = document.createElement('li');
  item.className = 'swatch swatch--real';
  item.textContent = 'Odpovídající částka';
  parts.legend.append(item);
  const chart = chartPanel<View>(
    parts,
    () => Promise.resolve(render),
    () => {
      // The legend is written above.
    },
  );
  document.body.replaceChildren(chart.element);
  chart.show({ description: 'd', summary: 's' });
  showExportOf(MODEL);
  return chart;
}

const button = (): HTMLButtonElement =>
  defined(document.querySelector<HTMLButtonElement>('.chart__actions button') ?? undefined);
const status = (): string => document.querySelector('.chart__status')?.textContent ?? '';

/** Names of the files the page offered for download. */
function stubDownload(): string[] {
  const names: string[] = [];
  Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn<() => void>() });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  return names;
}

function fakeCanvas(blob: Blob | null): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.toBlob = (done) => {
    done(blob);
  };
  return canvas;
}

const FAILED = 'Obrázek se nepodařilo vytvořit.';

describe('download button', () => {
  it('is a real button with a Czech name, below the legend', () => {
    panel();

    expect(button().textContent).toBe('Stáhnout graf (PNG)');
    expect(button().type).toBe('button');
    expect(document.querySelector('.chart__legend + .chart__actions')).not.toBeNull();
  });

  it('is not offered where there is no canvas to draw on', () => {
    panel({ canvas: false });

    expect(button()).toHaveProperty('hidden', true);
    expect(document.querySelector('.chart__actions')).toHaveProperty('hidden', false);
  });

  it('forgets what it said when another result is shown', async () => {
    panel({ snapshot: vi.fn<Snapshot>() });
    button().click();
    await vi.waitFor(() => {
      expect(status()).toBe(FAILED);
    });

    showExportOf(MODEL);

    expect(status()).toBe('');
  });

  it('downloads the picture under the name of the result and reports it politely', async () => {
    mocks.info.mockReturnValue(INFO);
    mocks.compose.mockReturnValue(fakeCanvas(new Blob(['png'], { type: 'image/png' })));
    const names = stubDownload();
    const snapshot = vi.fn<Snapshot>(() => document.createElement('canvas'));
    panel({ snapshot });
    button().click();

    await vi.waitFor(() => {
      expect(status()).toBe('Obrázek grafu stažen.');
    });

    expect(names).toStrictEqual(['inflacni-kalkulacka-2145-kc-2025.png']);
    expect(snapshot).toHaveBeenCalledWith({ description: 'd', summary: 's' }, expect.anything());
    expect(mocks.compose).toHaveBeenCalledWith(
      {
        ...INFO.content,
        legend: [{ text: 'Odpovídající částka', kinds: ['swatch', 'swatch--real'] }],
      },
      expect.anything(),
    );
    expect(document.querySelector('.chart__status')?.getAttribute('role')).toBe('status');
    expect(button().getAttribute('aria-busy')).toBeNull();
  });

  it('says so when the chart cannot give a picture', async () => {
    mocks.info.mockReturnValue(INFO);
    const names = stubDownload();
    panel();
    button().click();

    await vi.waitFor(() => {
      expect(status()).toBe(FAILED);
    });

    expect(names).toStrictEqual([]);
  });

  it('says so when there is no result to describe', async () => {
    const names = stubDownload();
    panel({ snapshot: () => document.createElement('canvas') });
    button().click();

    await vi.waitFor(() => {
      expect(status()).toBe(FAILED);
    });

    expect(names).toStrictEqual([]);
  });

  it('says so when the canvas gives no PNG', async () => {
    mocks.info.mockReturnValue(INFO);
    mocks.compose.mockReturnValue(fakeCanvas(null));
    panel({ snapshot: () => document.createElement('canvas') });
    button().click();

    await vi.waitFor(() => {
      expect(status()).toBe(FAILED);
    });
  });
});

const csvButton = (): HTMLButtonElement =>
  defined(
    [...document.querySelectorAll<HTMLButtonElement>('.chart__actions button')].find(
      (item) => item.textContent === 'Stáhnout data (CSV)',
    ),
  );

describe('the CSV button', () => {
  it('is a real button next to the one of the picture, offered without a canvas too', () => {
    panel({ canvas: false });

    expect(csvButton().type).toBe('button');
    expect(csvButton()).toHaveProperty('hidden', false);
    expect(button().nextElementSibling).toBe(csvButton());
  });

  it('downloads the file under its name and reports it politely', async () => {
    mocks.csv.mockReturnValue({ text: '\uFEFFRok\r\n', filename: 'data.csv' });
    const names = stubDownload();
    panel();
    csvButton().click();

    await vi.waitFor(() => {
      expect(status()).toBe('Data stažena.');
    });

    expect(names).toStrictEqual(['data.csv']);
    expect(csvButton().getAttribute('aria-busy')).toBeNull();
  });

  it.each([
    ['there is no result', () => mocks.csv.mockClear()],
    [
      'the file cannot be made',
      () =>
        mocks.csv.mockImplementation(() => {
          throw new Error('no');
        }),
    ],
  ])('says so when %s', async (_name, arrange) => {
    arrange();
    const names = stubDownload();
    panel();
    csvButton().click();

    await vi.waitFor(() => {
      expect(status()).toBe('Data se nepodařilo vytvořit.');
    });

    expect(names).toStrictEqual([]);
  });
});
