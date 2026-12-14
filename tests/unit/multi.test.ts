/** UC-02 mode a) and its result, on the V0 data, without a browser. */
import { readFile } from 'node:fs/promises';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';
import { syncHistory } from '../../src/ui/history';
import { multiMessages, rangeValues } from '../../src/ui/multi-model';
import { createRenderer } from '../../src/ui/render';
import { createStore } from '../../src/ui/store';
import { defined } from './url-helpers';

const V0 = '2026-12-14';
const PAGE = `<div id="slot-alerts"></div><div id="slot-switcher"></div>
<div id="slot-calculator"></div><footer id="site-footer"></footer>`;

/** The files are validated by `npm run data:validate`, so the typed cast is safe. */
async function read<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(`public/data/${path}`, 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

const manifest = await read<Manifest>('manifest.json');
const cpi = await read<SeriesFile>(`${V0}/cpi.json`);
const loader: ReturnType<typeof createDataLoader> = {
  manifest: () => Promise.resolve(manifest),
  series: (versionId) =>
    Promise.resolve({ found: true, series: cpi, earliestVersionId: versionId }),
};

async function setup(search: string) {
  window.history.replaceState(null, '', `/${search}`);
  document.body.innerHTML = PAGE;
  const store = createStore({ loader });
  let done = Promise.resolve();
  store.subscribe(
    createRenderer((patch, change) => {
      done = store.update(patch, change);
    }),
  );
  const dispose = syncHistory(store, window, vi.fn<(error: unknown) => void>());
  onTestFinished(dispose);
  await store.load(window.location.search);
  return { store, settled: () => done };
}

const find = (selector: string): HTMLElement =>
  defined(document.querySelector<HTMLElement>(selector) ?? undefined);
const input = (): HTMLInputElement =>
  defined(document.querySelector<HTMLInputElement>('#multi-values') ?? undefined);
const singleAmount = (): HTMLInputElement =>
  defined(document.querySelector<HTMLInputElement>('#single-value') ?? undefined);
const select = (name: string): HTMLSelectElement =>
  defined(document.querySelector<HTMLSelectElement>(`#multi-${name}`) ?? undefined);
const plain = (value: string): string => value.replaceAll(' ', ' ');
const text = (selector: string): string =>
  plain(document.querySelector(selector)?.textContent ?? '');
const sums = (): string[] =>
  ['nominal', 'real'].map((kind) => text(`.multi-sum--${kind} .result__value`));
const url = (): URLSearchParams => new URLSearchParams(window.location.search);
const formValues = (): string[] => [
  plain(input().value),
  select('from').value,
  select('to').value,
  select('target').value,
];

function type(typed: string): void {
  input().value = typed;
  input().dispatchEvent(new Event('input'));
}

function choose(name: string, option: string): void {
  select(name).value = option;
  select(name).dispatchEvent(new Event('change'));
}

const AC_021 = `?mode=multi&values=2000-2026:1000&target=2026&data=${V0}`;

describe('amounts by year', () => {
  it('shows both sums, the sentence, the table and the forecast label (AC-02.1)', async () => {
    await setup(AC_021);

    expect(sums()).toStrictEqual(['27 000 Kč', '43 628 Kč']);
    expect(formValues()).toStrictEqual(['1 000', '2000', '2026', '2026']);
    expect(text('.multi-result .result .tag')).toBe('odhad');
    expect(text('.multi-result .result__sentence')).toContain('o 61,6 % více');
  });

  it('lists every year with the total and labels the forecast one', async () => {
    await setup(AC_021);

    expect(document.querySelectorAll('.multi-table tbody tr')).toHaveLength(27);
    expect(text('.multi-table tr[data-year="2026"] .tag')).toBe('prognóza');
    expect(text('.multi-table tfoot')).toBe('Celkem27 00043 628');
    expect(find('.multi-list')).toHaveProperty('hidden', true);
  });

  it('formats the amount on blur and on Enter', async () => {
    const { settled } = await setup(AC_021);
    input().value = '1000,5';
    find('form[aria-label="Zadání částek po letech"]').dispatchEvent(
      new Event('submit', { cancelable: true }),
    );
    await settled();
    input().dispatchEvent(new Event('blur'));

    expect(plain(input().value)).toBe('1 000,50');
    expect(url().get('values')).toBe('2000-2026:1000.5');
  });

  it('recomputes while typing without rebuilding the form', async () => {
    const { settled } = await setup(`?mode=multi&values=2000-2001:1000&data=${V0}`);
    const field = input();
    field.focus();
    type('2000,5');
    await settled();

    expect([input(), document.activeElement]).toStrictEqual([field, field]);
    expect(field.value).toBe('2000,5');
    expect(sums()[0]).toBe('4 001 Kč');

    await vi.waitFor(() => {
      expect(url().get('values')).toBe('2000-2001:2000.5');
    });
  });

  it('keeps the default target with the last year and the range in order', async () => {
    const { settled } = await setup(`?mode=multi&values=2000-2001:1000&data=${V0}`);

    expect(select('target').value).toBe('2025');

    choose('to', '2027');
    await settled();

    expect(select('target').value).toBe('2027');

    choose('from', '2028');
    await settled();

    expect([select('from').value, select('to').value]).toStrictEqual(['2028', '2028']);

    choose('target', '2010');
    choose('to', '2029');
    await settled();

    expect(select('target').value).toBe('2010');
  });

  it('reports an invalid amount at its field and shows no sum', async () => {
    const { settled } = await setup(AC_021);
    type('1,000.50');
    await settled();

    expect(text('#multi-values-error')).toContain('„1.000.50“');
    expect(input().value).toBe('1,000.50');
    expect(find('.multi-result .result')).toHaveProperty('hidden', true);
  });

  it('opens one row in the single scenario and keeps the list (AC-02.7)', async () => {
    const { settled } = await setup(`?mode=multi&values=2000:1,2005:500&target=2020&data=${V0}`);
    find('.multi-table tr[data-year="2005"] td').click();
    await settled();

    expect(window.location.search).toBe(`?mode=single&value=500&year=2005&target=2020&data=${V0}`);
    expect(document.activeElement).toBe(find('#single-value'));

    find('input[value="multi"]').click();
    await settled();

    expect(url().get('values')).toBe('2000:1,2005:500');
  });

  it('shows a list of different amounts without the fields of the same amount', async () => {
    const { settled } = await setup(`?mode=multi&values=2000:1,2005:500&data=${V0}`);

    expect(find('.multi-list')).toHaveProperty('hidden', false);
    expect(find('#multi-values').closest('[hidden]')).not.toBeNull();

    find('.multi-list button').click();
    await settled();

    expect(url().get('values')).toBe('2000-2005:1');
    expect(find('.multi-list')).toHaveProperty('hidden', true);
  });

  it('keeps an old link with ignored lines in the address', async () => {
    const legacy = '?values=2000%3B1000%0Axx%3B1%0A2001%3B2000';
    const { settled } = await setup(legacy);

    expect(text('#slot-alerts')).toContain('1 řádek byl ignorován.');
    expect(sums()[0]).toBe('3 000 Kč');
    expect(window.location.search).toBe(legacy);

    choose('target', '2010');
    await settled();

    expect(url().get('values')).toBe('2000;1000\nxx;1\n2001;2000');
    expect(text('#slot-alerts')).toContain('1 řádek byl ignorován.');
  });

  it('writes the scenario to the address also when the amount left behind is invalid', async () => {
    const { settled } = await setup(`?mode=single&value=500&year=2001&data=${V0}`);
    const amount = singleAmount();
    amount.value = 'abc';
    amount.dispatchEvent(new Event('input'));
    await settled();
    find('input[value="multi"]').click();
    await settled();

    expect(url().get('values')).toBe('2001-2025:1000');

    find('input[value="single"]').click();
    await settled();

    expect([url().get('mode'), url().get('value')]).toStrictEqual(['single', 'abc']);
  });
});

describe('multi model', () => {
  it.each([
    ['1 000,50', '2000-2001:1000.5'],
    ['1,000.50', '2000-2001:1.000.50'],
    ['', '2000-2001:'],
  ])('writes the amount %j as one item', (typed, values) => {
    expect(rangeValues('2000', '2001', typed)).toBe(values);
  });

  it.each([
    ['', 'values', 'Zadejte aspoň jednu částku'],
    ['&values=2000-2001:', 'values', 'Částka chybí'],
    ['&values=2001-2000:1', 'to', 'Koncový rok je menší'],
    ['&values=1980-2001:1', 'from', 'Rok 1980 není podporován'],
    ['&values=2000-2099:1', 'to', 'není podporován'],
  ])('puts the error of %j at the field %s', async (query, field, message) => {
    const store = createStore({ loader });
    const found = vi.fn<(at: string | undefined, text: string | undefined) => void>();
    store.subscribe((model) => {
      const [first] = multiMessages(model, String).form;
      found(first?.field, first?.text);
    });
    await store.load(`?mode=multi${query}`);

    expect(found).toHaveBeenCalledWith(field, expect.stringContaining(message));
  });
});
