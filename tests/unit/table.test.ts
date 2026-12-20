/** Table of all years of UC-01: view model, DOM and the change of the target year. */
import { describe, expect, it, vi } from 'vitest';
import type { SeriesFile } from '../../src/data/types';
import { fmtPercentChange } from '../../src/texts/table';
import { createRenderer } from '../../src/ui/render';
import type { OnChange } from '../../src/ui/form-controls';
import { singleTableView } from '../../src/ui/single-table-data';
import { createStore } from '../../src/ui/store';
import { createYearTable } from '../../src/ui/table';
import type { OnSelectYear } from '../../src/ui/table';
import { longLoader } from '../fixtures/app';
import { defined } from './url-helpers';

const plain = (text: string | null | undefined): string => (text ?? '').replaceAll(' ', ' ');

/** 2000–2010, 10 % a year, all final. */
const FINAL: SeriesFile = {
  schema: 1,
  id: 'cpi',
  name: 'n',
  short_name: 's',
  kind: 'rate',
  unit: '%',
  period: 'year',
  source: {
    institution: 'i',
    title: 't',
    dataset: 'd',
    url: 'u',
    retrieved: '2026-01-01',
    license: 'l',
  },
  first_year: 2000,
  last_final_year: 2008,
  max_year: 2010,
  notes: [],
  values: Object.fromEntries(
    Array.from({ length: 11 }, (_, index) => [String(2000 + index), { v: 10 }]),
  ),
};

/** The same with 2009 as a forecast and 2010 as an assumption. */
const FILE: SeriesFile = {
  ...FINAL,
  values: {
    ...FINAL.values,
    '2009': { v: 10, status: 'forecast' },
    '2010': { v: 10, status: 'assumption' },
  },
};

const view = (from: number, to: number, file = FILE) =>
  singleTableView(file, { amount: 1000, from, to });

const row = (from: number, to: number, year: number) =>
  defined(view(from, to).rows.find((item) => item.year === year));

describe('singleTableView', () => {
  it('has a row for every year of the series', () => {
    expect(view(2002, 2004).rows.map(({ year }) => year)).toStrictEqual(
      Array.from({ length: 11 }, (_, index) => 2000 + index),
    );
  });

  it('gives the amount, the change of the year and the change since the source year', () => {
    const { amount, change, cumulative } = row(2002, 2004, 2004);

    expect([amount, change, cumulative].map((text) => plain(text))).toStrictEqual([
      '1 210 Kč',
      '+10,0 %',
      '+21,0 %',
    ]);
    expect(plain(row(2002, 2004, 2001).cumulative)).toBe('−9,1 %');
  });

  it('writes amounts from a million in whole crowns (use-cases 4.3)', () => {
    const { rows } = singleTableView(FILE, { amount: 1_000_000, from: 2000, to: 2002 });

    expect(plain(rows[2]?.amount)).toBe('1 210 000 Kč');
  });

  it('has no change in the first year of the series', () => {
    expect(row(2002, 2004, 2000).change).toBe('–');
  });

  it.each([
    [2008, ''],
    [2009, 'prognóza'],
    [2010, 'odhad'],
  ])('labels %i as "%s"', (year, tag) => {
    expect(row(2002, 2004, year).tag).toBe(tag);
  });

  it.each([
    [2000, 'odhad'],
    [2008, 'odhad'],
    [2009, 'odhad'],
    [2010, 'odhad'],
  ])('labels %i converted from an assumed year as "%s" (use-cases 4.4)', (year, tag) => {
    expect(row(2010, 2004, year).tag).toBe(tag);
  });

  it('labels final years converted from a forecast year', () => {
    expect([row(2009, 2004, 2000).tag, row(2009, 2004, 2008).tag]).toStrictEqual([
      'prognóza',
      'prognóza',
    ]);
  });

  it.each([
    { to: 2004, year: 2002, role: 'výchozí rok' },
    { to: 2004, year: 2004, role: 'cílový rok' },
    { to: 2002, year: 2002, role: 'výchozí rok, cílový rok' },
    { to: 2004, year: 2003, role: '' },
  ])('from 2002 to $to names the row $year "$role"', ({ to, year, role }) => {
    expect(row(2002, to, year).role).toBe(role);
  });

  it('keeps two years around the source and target year', () => {
    const near = view(2000, 2008)
      .rows.filter((item) => item.near)
      .map(({ year }) => year);

    expect(near).toStrictEqual([2000, 2001, 2002, 2006, 2007, 2008, 2009, 2010]);
  });

  it('uses the wording of the series', () => {
    expect(view(2002, 2004).changeHeading).toBe('Inflace v roce');
    expect(view(2002, 2004, { ...FILE, terms: 'level_growth' }).changeHeading).toBe('Změna v roce');
  });

  it.each([
    [0.01, '0,0 %'],
    [-0.01, '0,0 %'],
    [2.44, '+2,4 %'],
  ])('writes the change %f as %s', (value, text) => {
    expect(plain(fmtPercentChange(value))).toBe(text);
  });
});

function yearButton(root: ParentNode, year: number): HTMLButtonElement {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('.table__year')];
  return defined(buttons.find((button) => button.textContent === String(year)));
}

const toggleOf = (root: ParentNode): HTMLButtonElement =>
  defined(root.querySelector<HTMLButtonElement>('.year-table__toggle') ?? undefined);

describe('year table', () => {
  it('is a semantic table', () => {
    const table = createYearTable(vi.fn<OnSelectYear>());
    table.show(view(2002, 2009));
    const root = table.element;

    expect(plain(root.querySelector('caption')?.textContent)).toContain('1 000 Kč z roku 2002');
    expect(root.querySelectorAll('thead th[scope="col"]')).toHaveLength(4);
    expect(root.querySelectorAll('tbody th[scope="row"]')).toHaveLength(11);
  });

  it('has a scrolling wrap that the keyboard reaches and a screen reader names', () => {
    const table = createYearTable(vi.fn<OnSelectYear>());
    table.show(view(2002, 2009));
    const wrap = table.element.querySelector('.table-wrap');

    expect(wrap?.getAttribute('tabindex')).toBe('0');
    expect(wrap?.getAttribute('role')).toBe('region');
    expect(wrap?.getAttribute('aria-label')).toBe('Tabulka po letech');
  });

  it('marks the selected, estimated and far rows', () => {
    const table = createYearTable(vi.fn<OnSelectYear>());
    table.show(view(2002, 2009));
    const root = table.element;
    const rows = [...root.querySelectorAll('tbody tr')];

    expect(rows[2]?.className).toBe('is-highlight');
    expect(rows[9]?.className).toBe('is-highlight is-forecast');
    expect(rows[9]?.querySelector('.tag')?.textContent).toBe('prognóza');
    expect(rows[5]?.className).toBe('is-far');
    expect(yearButton(root, 2009).getAttribute('aria-current')).toBe('true');
  });

  it('reports the clicked year and keeps its rows on an update', () => {
    const onSelect = vi.fn<OnSelectYear>();
    const table = createYearTable(onSelect);
    table.show(view(2002, 2004));
    const button = yearButton(table.element, 2006);
    button.click();
    table.show(view(2002, 2006));

    expect(onSelect).toHaveBeenCalledExactlyOnceWith(2006);
    expect(yearButton(table.element, 2006)).toBe(button);
    expect(button.getAttribute('aria-current')).toBe('true');
    expect(yearButton(table.element, 2004).getAttribute('aria-current')).toBeNull();
  });

  it('keeps the clicked year in place when the page above it changes', () => {
    const scrollBy = vi.fn<(options: ScrollToOptions) => void>();
    vi.stubGlobal('scrollBy', scrollBy);
    const table = createYearTable(vi.fn<OnSelectYear>());
    table.show(view(2002, 2004));
    const button = yearButton(table.element, 2006);
    let top = 100;
    button.getBoundingClientRect = () => new DOMRect(0, top);
    button.click();
    top = 145;
    table.show(view(2002, 2006));
    table.show(view(2002, 2006));
    vi.unstubAllGlobals();

    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ top: 45, behavior: 'instant' });
  });

  it('expands and collapses the far years', () => {
    const table = createYearTable(vi.fn<OnSelectYear>());
    table.show(view(2002, 2004));
    const toggle = toggleOf(table.element);
    toggle.click();

    expect(table.element.className).toBe('year-table year-table--expanded');
    expect([toggle.textContent, toggle.getAttribute('aria-expanded')]).toStrictEqual([
      'Zobrazit méně',
      'true',
    ]);

    toggle.click();

    expect([toggle.textContent, toggle.getAttribute('aria-expanded')]).toStrictEqual([
      'Zobrazit vše',
      'false',
    ]);
  });

  it('keeps the button in place when it collapses, not when it expands', () => {
    const scrollBy = vi.fn<(options: ScrollToOptions) => void>();
    vi.stubGlobal('scrollBy', scrollBy);
    const table = createYearTable(vi.fn<OnSelectYear>());
    table.show(view(2002, 2004));
    const toggle = toggleOf(table.element);
    // Read before and after the collapse only.
    vi.spyOn(toggle, 'getBoundingClientRect')
      .mockReturnValueOnce(new DOMRect(0, 300))
      .mockReturnValueOnce(new DOMRect(0, -40));
    toggle.click();

    expect(scrollBy).not.toHaveBeenCalled();

    toggle.click();
    vi.unstubAllGlobals();

    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ top: -340, behavior: 'instant' });
  });

  it('is hidden without a result', () => {
    const table = createYearTable(vi.fn<OnSelectYear>());
    table.show(view(2002, 2004));
    table.show(void 0);

    expect(table.element).toHaveProperty('hidden', true);
  });
});

describe('click on a year in the page', () => {
  it('changes only the target year (AC-01.7)', async () => {
    document.body.innerHTML = `<div id="slot-alerts"></div><div id="slot-switcher"></div>
<div id="slot-calculator"></div><footer id="site-footer"></footer>`;
    const store = createStore({ loader: longLoader });
    let done = Promise.resolve();
    const onChange = vi.fn<OnChange>((patch, change) => {
      done = store.update(patch, change);
    });
    const queries: string[] = [];
    store.subscribe(createRenderer(onChange));
    store.subscribe(({ canonical }) => {
      queries.push(String(canonical));
    });
    await store.load('?mode=single&value=500&year=2002&target=2004');
    yearButton(document, 2006).click();
    await done;
    const [before, after] = queries.map((query) => new URLSearchParams(query));
    before?.set('target', '2006');

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ target: '2006' }, 'commit');
    expect(after?.toString()).toBe(before?.toString());
    expect(after?.get('mode')).toBe('single');
    expect(document.querySelector<HTMLSelectElement>('#single-target')?.value).toBe('2006');
  });
});
