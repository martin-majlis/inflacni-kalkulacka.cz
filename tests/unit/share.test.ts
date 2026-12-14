/** UC-03: the shared link and the banners about data versions, on a fixture with two versions. */
import { readFile } from 'node:fs/promises';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';
import { REPLACE_DELAY_MS, syncHistory } from '../../src/ui/history';
import { createRenderer } from '../../src/ui/render';
import { ANNOUNCE_DELAY_MS } from '../../src/ui/single-result';
import { shareUrl } from '../../src/ui/share';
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
    await setup(`?mode=multi&values=2000-2001:1000&target=2025&data=${OLD}`);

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

const visibleCard = (): Element | null =>
  document.querySelector('.calc__grid:not([hidden]) .result');

describe('accessibility of the newer data banner', () => {
  it.each([
    ['single', `?mode=single&value=1000&year=2000&target=2025&data=${OLD}`],
    ['multi', `?mode=multi&values=2000-2001:1000&target=2025&data=${OLD}`],
  ])('moves the focus to the result card after recomputing: %s', async (_mode, search) => {
    const { settled } = await setup(search);

    press('Přepočítat s aktuálními daty');
    await settled();

    expect(document.activeElement).toBe(visibleCard());
    expect(visibleCard()?.getAttribute('tabindex')).toBe('-1');
  });

  it('changes only after a pause while the amount is typed', async () => {
    const { store } = await setup(`?mode=single&value=1000&year=2000&target=2025&data=${OLD}`);
    const notice = document.querySelector('#slot-alerts .notice');
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });

    await store.update({ value: '5' }, 'input');
    await store.update({ value: '50000' }, 'input');
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS - 1);

    expect(document.querySelector('#slot-alerts .notice')).toBe(notice);
    expect(text('#slot-alerts')).toContain('místo 2 145 Kč');

    await vi.advanceTimersByTimeAsync(1);

    expect(text('#slot-alerts')).toContain('místo 107 249 Kč');

    const updated = document.querySelector('#slot-alerts .notice');

    await store.update({}, 'commit');

    expect(document.querySelector('#slot-alerts .notice')).toBe(updated);
  });
});

describe('the button of the newer data banner', () => {
  it('stays the same element when the number changes on blur (IKA-78)', async () => {
    const { store, settled } = await setup(
      `?mode=single&value=1000&year=2000&target=2025&data=${OLD}`,
    );
    const button = defined(
      [...document.querySelectorAll<HTMLElement>('#slot-alerts button')].at(0),
    );

    // A click: the press blurs the field, which shows the newest number before the release.
    await store.update({ value: '50000' }, 'input');
    await store.update({ value: '50000' }, 'commit');

    expect(text('#slot-alerts')).toContain('místo 107 249 Kč');
    expect(document.querySelector('#slot-alerts button')).toBe(button);

    button.click();
    await settled();

    expect(window.location.search).toContain(`value=50000&year=2000&target=2025&data=${NEW}`);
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

  it('drops foreign parameters from a link with ignored items', async () => {
    const { model } = await setup('?values=2000%3B1%0Ax&utm_source=a&fbclid=b&format=json');

    expect([...new URLSearchParams(window.location.search).keys()]).toStrictEqual([
      'values',
      'data',
    ]);
    expect(shareUrl(model(), window.location.href)).toBe(window.location.href);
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
