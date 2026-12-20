/** UC-02 mode a) and its result, on the V0 data, without a browser. */
import { describe, expect, it, vi } from 'vitest';
import {
  V0,
  setup,
  find,
  input,
  singleAmount,
  select,
  plain,
  text,
  sums,
  url,
  formValues,
  type,
  choose,
  AC_021,
} from './multi-helpers';

describe('amounts by year', () => {
  it('has a scrolling wrap that the keyboard reaches and a screen reader names', async () => {
    await setup(AC_021);
    const wrap = find('.multi-table').closest('.table-wrap');

    expect(wrap?.getAttribute('tabindex')).toBe('0');
    expect(wrap?.getAttribute('role')).toBe('region');
    expect(wrap?.getAttribute('aria-label')).toBe('Částky po letech');
  });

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
    expect(text('.multi-table tfoot')).toBe('Celkemprognóza27 00043 628');
    expect(find('.multi-list')).toHaveProperty('hidden', true);
  });

  it('labels final years whose amount is converted through a forecast (use-cases 4.4)', async () => {
    await setup(AC_021);

    expect(text('.multi-table tr[data-year="2000"] .tag')).toBe('prognóza');
    expect(find('.multi-table tr[data-year="2000"]').className).toBe('is-forecast');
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

    expect(text('#multi-values-error')).toContain('„1,000.50“');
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

    expect(find('.multi-editor')).toHaveProperty('hidden', false);
    expect(find('#multi-values').closest('[hidden]')).not.toBeNull();

    find('input[value="range"]').click();
    await settled();

    expect(find('.multi-list')).toHaveProperty('hidden', false);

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
    // UC-03 A3: only the data version is added, the ignored line is kept.
    expect(window.location.search).toBe(`${legacy}&data=${V0}`);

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
