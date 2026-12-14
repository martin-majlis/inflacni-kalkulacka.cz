/** UC-03: the shared link and the banners about data versions, on a fixture with two versions. */
import { readFile } from 'node:fs/promises';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';
import { newerView } from '../../src/ui/banners';
import { REPLACE_DELAY_MS, syncHistory } from '../../src/ui/history';
import { createRenderer } from '../../src/ui/render';
import { createShareBar, shareUrl } from '../../src/ui/share';
import type { ShareTarget } from '../../src/ui/share';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { defined } from './url-helpers';

const OLD = '2026-12-14';
const NEW = '2027-01-20';
const PAGE = `<div id="slot-alerts"></div><div id="slot-switcher"></div>
<div id="slot-calculator"></div><footer id="site-footer"></footer>`;

/** The files are validated in data-v0.test.ts, so the typed cast is safe. */
async function read<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(`tests/fixtures/data/${path}`, 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

type Loader = ReturnType<typeof createDataLoader>;

const loader: Loader = {
  manifest: () => read<Manifest>('manifest.json'),
  series: async (versionId) => ({
    found: true,
    series: await read<SeriesFile>(`${versionId}/cpi.json`),
    earliestVersionId: OLD,
  }),
};

async function setup(search: string) {
  window.history.replaceState(null, '', `/beta/${search}`);
  document.body.innerHTML = PAGE;
  const store = createStore({ loader });
  const seen: ViewModel[] = [];
  let done = Promise.resolve();
  store.subscribe((model) => {
    seen.push(model);
  });
  store.subscribe(
    createRenderer((patch, change) => {
      done = store.update(patch, change);
    }),
  );
  onTestFinished(syncHistory(store, window, vi.fn<(error: unknown) => void>()));
  await store.load(window.location.search);
  return { store, settled: () => done, model: () => defined(seen.at(-1)) };
}

/** Text of the page with plain spaces. */
const text = (selector: string): string =>
  (document.querySelector(selector)?.textContent ?? '').replaceAll(' ', ' ');

const press = (label: string): void => {
  const buttons = [...document.querySelectorAll('button')];
  defined(buttons.find((button) => button.textContent === label)).click();
};

describe('newer data (A1)', () => {
  it('keeps the numbers of the old version and offers the new one (AC-03.3)', async () => {
    const { settled } = await setup(`?mode=single&value=1000&year=2000&target=2025&data=${OLD}`);

    expect(text('.result__value')).toBe('2 145 Kč');
    expect(text('#slot-alerts')).toContain(
      'z dat zveřejněných 14. 12. 2026. S aktuálními daty (20. 1. 2027) vychází 2 149 Kč místo 2 145 Kč.',
    );

    press('Přepočítat s aktuálními daty');
    await settled();

    expect(text('.result__value')).toBe('2 149 Kč');
    expect(text('#slot-alerts')).toBe('');
    expect(window.location.search).toContain(`data=${NEW}`);
  });

  it('compares the sums of the amounts by year', async () => {
    const { model } = await setup(`?mode=multi&values=2000-2001:1000&target=2025&data=${OLD}`);

    expect(newerView(model())?.versionId).toBe(NEW);
    expect(text('#slot-alerts')).toContain('S aktuálními daty');
  });

  it.each([
    `?mode=single&value=1000&year=2000&target=2010&data=${OLD}`,
    `?mode=single&value=1000&year=2000&target=2025&data=${NEW}`,
  ])('shows nothing when the number is the same: %s', async (search) => {
    await setup(search);

    expect(text('#slot-alerts')).toBe('');
  });

  it('keeps the old result when the current data cannot be loaded', async () => {
    const series = vi.fn<Loader['series']>(loader.series);
    series.mockImplementationOnce(loader.series);
    series.mockRejectedValueOnce(new Error('offline'));
    const store = createStore({ loader: { ...loader, series } });
    const seen: ViewModel[] = [];
    store.subscribe((model) => {
      seen.push(model);
    });
    await store.load(`?data=${OLD}`);

    expect(seen.at(-1)?.result).toBeDefined();
    expect(seen.at(-1)?.newer).toBeUndefined();
  });
});

describe('data version of a link (A2, A3)', () => {
  it('warns about a missing version, uses the nearest newer and rewrites the URL', async () => {
    const { store } = await setup('?mode=single&data=2027-01-01');

    expect(text('#slot-alerts')).toContain(
      `Datová verze 2027-01-01 neexistuje, použita verze ${NEW}.`,
    );
    expect(window.location.search).toContain(`data=${NEW}`);

    await store.update({ value: '5' }, 'input');

    expect(text('#slot-alerts')).toContain('neexistuje');
  });

  it('adds the current version to a link without one', async () => {
    await setup('?mode=single');

    expect(window.location.search).toContain(`data=${NEW}`);
  });

  it('adds it without losing ignored items', async () => {
    const { model } = await setup('?mode=multi&values=2000:1,x');

    expect(window.location.search).toContain(`data=${NEW}`);
    expect(new URLSearchParams(window.location.search).get('values')).toBe('2000:1,x');
    expect(shareUrl(model(), window.location.href)).toBe(window.location.href);
  });
});

describe('shared link', () => {
  it.each([
    [`?mode=single&data=${OLD}`, { value: '5' }],
    ['?mode=multi&values=2000:1,x', { target: '2020' }],
  ])('equals the address bar after a change of %s (AC-03.2)', async (search, patch) => {
    const { store, model } = await setup(`${search}#main`);
    await store.update(patch, 'input');

    await vi.waitFor(
      () => {
        expect(shareUrl(model(), window.location.href)).toBe(
          window.location.href.replace('#main', ''),
        );
      },
      { timeout: REPLACE_DELAY_MS * 4 },
    );
  });

  it('is offered only with a result', async () => {
    const { model } = await setup('?mode=single&year=1980');

    expect(shareUrl(model(), window.location.href)).toBeUndefined();
  });

  it('is offered in the card of the scenario shown', async () => {
    const { settled } = await setup('?mode=single');

    expect(document.querySelector('.calc__grid:not([hidden]) .result .share')).not.toBeNull();

    document.querySelector<HTMLInputElement>('input[value="multi"]')?.click();
    await settled();

    expect(document.querySelector('.calc__grid:not([hidden]) .result .share')).not.toBeNull();
    expect(document.querySelectorAll('.share')).toHaveLength(1);
  });
});

const LINK = 'https://example.org/?mode=single';

function bar(target: ShareTarget) {
  const share = createShareBar(target);
  document.body.replaceChildren(share.element);
  share.update(LINK);
  return share;
}

const field = (): HTMLInputElement =>
  defined(document.querySelector<HTMLInputElement>('.share__field') ?? undefined);

describe('share bar', () => {
  it('copies the link and confirms it until the link changes', async () => {
    const writeText = vi.fn<(link: string) => Promise<void>>(() => Promise.resolve());
    const share = bar({ clipboard: { writeText } });

    press('Kopírovat odkaz');

    await vi.waitFor(() => {
      expect(text('[role="status"]')).toBe('Odkaz zkopírován');
    });

    expect(writeText).toHaveBeenCalledWith(LINK);

    share.update(`${LINK}&value=5`);

    expect(text('[role="status"]')).toBe('');
  });

  it.each<[string, ShareTarget]>([
    ['there is no clipboard', {}],
    ['writing is refused', { clipboard: { writeText: () => Promise.reject(new Error('no')) } }],
  ])('shows the link selected when %s', async (_name, target) => {
    bar(target);

    press('Kopírovat odkaz');

    await vi.waitFor(() => {
      expect([field().hidden]).toStrictEqual([false]);
    });

    expect(field().value).toBe(LINK);
    expect(document.activeElement).toBe(field());
  });

  it('has no "Share" button without the Web Share API', () => {
    bar({});

    expect(
      [...document.querySelectorAll('button:not([hidden])')].map((button) => button.textContent),
    ).toStrictEqual(['Kopírovat odkaz']);
  });

  it('passes the link to the Web Share API and ignores its cancelling', async () => {
    const aborted = Object.assign(new Error('closed'), { name: 'AbortError' });
    const share = vi.fn<NonNullable<ShareTarget['share']>>(() => Promise.reject(aborted));
    bar({ share });
    press('Sdílet');

    expect(share).toHaveBeenCalledWith({ title: document.title, url: LINK });

    await Promise.resolve();

    expect([field().hidden]).toStrictEqual([true]);
  });

  it('shows the link when sharing fails', async () => {
    bar({ share: () => Promise.reject(new Error('denied')) });
    press('Sdílet');

    await vi.waitFor(() => {
      expect(field().value).toBe(LINK);
    });
  });
});
