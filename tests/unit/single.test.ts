/** Acceptance criteria of UC-01 and UC-06 on the V0 data, without a browser. */
import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';
import { fmtAmountInput } from '../../src/format/number';
import { createSingleForm } from '../../src/ui/single-form';
import type { OnChange } from '../../src/ui/single-form';
import { formInputs, singleView } from '../../src/ui/single-model';
import { ANNOUNCE_DELAY_MS, createResultPanel } from '../../src/ui/single-result';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { defined } from './url-helpers';

const V0 = '2026-12-14';

/** The files are validated by `npm run data:validate`, so the typed cast is safe. */
async function read<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(`public/data/${path}`, 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

const loader: ReturnType<typeof createDataLoader> = {
  manifest: () => read<Manifest>('manifest.json'),
  series: async () => ({
    found: true,
    series: await read<SeriesFile>(`${V0}/cpi.json`),
    earliestVersionId: V0,
  }),
};

async function modelOf(search: string): Promise<ViewModel> {
  const seen: ViewModel[] = [];
  const store = createStore({ loader });
  store.subscribe((model) => {
    seen.push(model);
  });
  await store.load(search);
  return defined(seen.at(-1));
}

const part = (root: Element, selector: string): HTMLElement =>
  defined(root.querySelector<HTMLElement>(selector) ?? undefined);

const plain = (text: string | undefined): string => (text ?? '').replaceAll(' ', ' ');

describe('singleView', () => {
  it.each([
    [`?mode=single&value=1000&year=2000&target=2025&data=${V0}`, '2 145 Kč'],
    ['?year=2000&value=1000&target=2025', '2 145 Kč'],
    [`?mode=single&value=1000&year=2025&target=2000&data=${V0}`, '466 Kč'],
    ['', '2 145 Kč'],
  ])('computes %s', async (search, headline) => {
    const view = singleView(await modelOf(search));

    expect(plain(view?.texts.headline)).toBe(headline);
  });

  it('marks a result that depends on estimates (AC-06.0)', async () => {
    const view = singleView(await modelOf('?mode=single&value=1000&year=2025&target=2030'));

    expect(plain(view?.texts.headline)).toBe('1 106 Kč');
    expect(view?.texts.forecastNote?.label).toBe('odhad');
  });

  it('writes the defaults to the URL (AC-01.8)', async () => {
    const model = await modelOf('');

    expect(model.canonical).toBe(`mode=single&value=1000&year=2000&target=2025&data=${V0}`);
  });

  it('reads both decimal separators alike (AC-01.5)', async () => {
    const comma = await modelOf('?mode=single&value=12+345,67');
    const dot = await modelOf('?mode=single&value=12345.67');

    expect(comma.result).toStrictEqual(dot.result);
    expect(comma.canonical).toContain('value=12345.67');
  });

  it('has nothing to show for errors and keeps the texts of the old link', async () => {
    const model = await modelOf('?year=1980');

    expect(singleView(model)).toBeUndefined();
    expect(formInputs(model)).toStrictEqual({ amount: 10_000, year: '1980', target: '2025' });
  });

  it.each([
    ['?value=abc', '2020'],
    ['?year=2000&value=abc', '1995'],
    ['?year=1995&value=abc', '2000'],
  ])('shows the target the old link %s will use', async (search, target) => {
    const model = await modelOf(search);
    const fixed = await modelOf(search.replace('abc', '500'));

    expect(formInputs(model).target).toBe(target);
    expect(fixed.parsed.state?.target).toBe(Number(target));
  });
});

describe('form and result of the V0 data', () => {
  it('labels an estimate by text and class and groups the estimated years', async () => {
    const model = await modelOf('?mode=single&value=1000&year=2025&target=2030');
    const panel = createResultPanel();
    panel.show(singleView(model));
    const tag = part(panel.element, '.tag');

    expect(tag).toHaveProperty('hidden', false);
    expect(tag.textContent).toBe('odhad');
    expect(panel.element.querySelector('.result--forecast')).not.toBeNull();

    const form = createSingleForm(vi.fn<OnChange>());
    form.sync(formInputs(model), defined(model.series[0]), 'load');

    const groups = [
      ...form.element.querySelectorAll<HTMLOptGroupElement>('#single-target optgroup'),
    ];

    expect(groups.map((group) => [group.label, group.children.length])).toStrictEqual([
      ['Prognóza', 1],
      ['Odhad (předpoklad)', 7],
    ]);
  });
});

describe('fmtAmountInput', () => {
  it.each([
    [1000, '1 000'],
    [1000.5, '1 000,50'],
    [12_345.678, '12 345,678'],
    [-5, '−5'],
  ])('writes %s', (amount, text) => {
    expect(plain(fmtAmountInput(amount))).toBe(text);
  });
});

describe('announcement', () => {
  it('reads a changed result once, after a pause', async () => {
    vi.useFakeTimers();
    const panel = createResultPanel();
    const live = part(panel.element, '[role="status"]');
    panel.show(singleView(await modelOf('')));
    vi.advanceTimersByTime(ANNOUNCE_DELAY_MS);

    expect(live.textContent).toBe('');

    panel.show(singleView(await modelOf('?mode=single&year=2001')));
    panel.show(singleView(await modelOf('?mode=single&year=2002')));

    expect(live.textContent).toBe('');

    vi.advanceTimersByTime(ANNOUNCE_DELAY_MS);

    expect(live.textContent).toContain('2002');

    vi.useRealTimers();
  });
});
