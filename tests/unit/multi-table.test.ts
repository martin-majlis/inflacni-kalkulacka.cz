/** UC-02 mode b): the editable table, without a browser. */
import { describe, expect, it, vi } from 'vitest';
import { V0, setup, find, select, text, sums, url, AC_021 } from './multi-helpers';
import {
  link,
  cells,
  table,
  cellAt,
  enter,
  commit,
  textarea,
  paste,
  rowError,
  checked,
} from './multi-table-helpers';

describe('mode of the input', () => {
  it.each([
    [link('2000-2026:1000'), 'range'],
    [link('2000:1000'), 'table'],
    [link('2000:1,2005:500'), 'table'],
    [link('2000-2005:abc'), 'range'],
    [link('abc'), 'table'],
    [`?mode=multi&data=${V0}`, 'range'],
  ])('follows from %s', async (search, mode) => {
    await setup(search);

    expect(checked()).toBe(mode);
  });

  it('switches to the table and back without changing the amounts', async () => {
    const { settled } = await setup(AC_021);
    find('input[value="table"]').click();
    await settled();

    expect(table()).toHaveLength(27);
    expect(url().get('values')).toBe('2000-2026:1000');

    find('input[value="range"]').click();
    await settled();

    expect(table()).toHaveLength(0);
    expect(find('#multi-values').closest('[hidden]')).toBeNull();
  });
});

describe('table of the amounts', () => {
  it('has a row per year of the link and recomputes while typing', async () => {
    const { settled } = await setup(link('2000:1000,2001:2000'));
    const rows = cells('amount');
    const node = enter('amount', 0, '3000');
    await settled();

    expect(cells('amount')).toStrictEqual(rows);
    expect([node.value, document.activeElement]).toStrictEqual(['3000', node]);
    expect(sums()[0]).toBe('5 000 Kč');

    await vi.waitFor(() => {
      expect(url().get('values')).toBe('2000:3000,2001:2000');
    });
  });

  it('keeps both rows of a year entered twice and says they were summed', async () => {
    const { settled } = await setup(link('2000:1,2001:2'));
    commit(enter('year', 1, '2000'));
    await settled();

    expect(table()).toStrictEqual(['2000:1', '2000:2']);
    expect(url().get('values')).toBe('2000:1,2000:2');
    expect(text('#slot-alerts')).toContain('Rok 2000 je zadán 2×');

    select('target').value = '2020';
    select('target').dispatchEvent(new Event('change'));
    await settled();

    expect(table()).toStrictEqual(['2000:1', '2000:2']);
  });

  it('keeps both rows of a year entered twice after a reload and a scenario switch', async () => {
    const { settled } = await setup(link('2000:1,2000:2'));

    expect(table()).toStrictEqual(['2000:1', '2000:2']);
    expect(url().get('values')).toBe('2000:1,2000:2');
    expect(text('#slot-alerts')).toContain('Rok 2000 je zadán 2×');

    find('input[value="single"]').click();
    await settled();
    find('input[value="multi"]').click();
    await settled();

    expect(table()).toStrictEqual(['2000:1', '2000:2']);
  });

  it('marks an invalid row, computes the others and keeps it in the link (AC-02.4)', async () => {
    const { settled } = await setup(link('20x0:1000,2001:5'));

    expect(rowError(1)).toBe('Řádek 1: rok „20x0“ není platný.');
    expect(cellAt('year', 0).getAttribute('aria-invalid')).toBe('true');
    expect(text('#slot-alerts')).toContain('1 řádek byl ignorován.');
    expect(sums()[0]).toBe('5 Kč');

    commit(enter('amount', 1, '1;2'));
    cellAt('amount', 1).blur();
    await settled();

    expect(url().get('values')).toBe('20x0:1000,2001:1%3B2');
  });

  it('shows the typed text again after a reload, not a replacement of it', async () => {
    await setup(link('20x0:1000,2001:1%253B2'));

    expect(table()).toStrictEqual(['20x0:1000', '2001:1;2']);
    expect(rowError(2)).toContain('„1;2“');
    expect(text('#slot-alerts')).toContain('Žádný řádek není platný.');
  });

  it('does not mark the row while the user moves between its cells', async () => {
    const { settled } = await setup(link('2000:5,2001:7'));
    const year = enter('year', 0, '20x0');
    commit(year);
    await settled();
    cellAt('amount', 0).focus();

    expect(rowError(1)).toBe('');

    cellAt('year', 1).focus();

    expect(rowError(1)).toBe('Řádek 1: rok „20x0“ není platný.');
  });

  it('sends nothing for a cell that is removed while the rows are rebuilt', async () => {
    const { settled } = await setup(link('2000:5'));
    enter('amount', 0, '7');
    const list = find('.multi-rows');
    const replace = list.replaceChildren.bind(list);
    // What Chromium does with a focused, changed input.
    vi.spyOn(list, 'replaceChildren').mockImplementation((...nodes) => {
      commit(cellAt('amount', 0));
      replace(...nodes);
    });
    window.history.replaceState(null, '', link('2001:9'));
    window.dispatchEvent(new PopStateEvent('popstate'));
    await settled();
    await vi.waitFor(() => {
      expect(table()).toStrictEqual(['2001:9']);
    });

    expect(url().get('values')).toBe('2001:9');
  });

  it('writes a year outside the series to the address and lets it be corrected', async () => {
    const { settled } = await setup(link('2000:5,2001:7'));
    commit(enter('year', 1, '1980'));
    await settled();

    expect(url().get('values')).toBe('2000:5,1980:7');
    expect(find('.multi-result .result')).toHaveProperty('hidden', true);

    cellAt('year', 1).blur();

    expect(rowError(2)).toContain('Rok 1980 není podporován.');

    commit(enter('year', 1, '1999'));
    await settled();

    expect(find('.multi-result .result')).toHaveProperty('hidden', false);
  });

  it('adds and deletes rows', async () => {
    const { settled } = await setup(link('2000:5,2001:7'));
    find('.multi-actions button').click();

    expect([table(), document.activeElement]).toStrictEqual([
      ['2000:5', '2001:7', ':'],
      cellAt('year', 2),
    ]);

    find('[aria-label="Smazat řádek 1"]').click();
    await settled();

    expect(table()).toStrictEqual(['2001:7', ':']);
    expect(url().get('values')).toBe('2001:7');

    find('.multi-actions .btn--text').click();
    await settled();

    expect([table(), url().get('values')]).toStrictEqual([[':'], '']);
    expect(text('#slot-alerts')).toContain('Zadejte aspoň jednu částku');
  });

  it('makes three rows of three lines pasted from a spreadsheet (AC-02.3)', async () => {
    const { settled } = await setup(link('1999:1,2005:2'));
    find('.multi-actions .btn--text').click();
    await settled();

    expect([paste(cellAt('year', 0), '2000\t1000\n2001\t1 200,50\n2002\t900\n')]).toStrictEqual([
      true,
    ]);

    await settled();

    expect(table()).toStrictEqual(['2000:1 000', '2001:1 200,50', '2002:900']);
    expect(url().get('values')).toBe('2000:1000,2001:1200.5,2002:900');
  });

  it('takes amounts in the currency format of a spreadsheet', async () => {
    const { settled } = await setup(link('1999:1'));
    paste(textarea(), '2000\t1 000 Kč\n2001\t1\u00A0200,50\u00A0Kč\n2002\tx Kč');
    await settled();

    expect(table()).toStrictEqual(['1999:1', '2000:1 000', '2001:1 200,50', '2002:x Kč']);
    expect(rowError(4)).toContain('„x Kč“');

    commit(enter('amount', 0, '5 Kč'));
    await settled();

    expect(rowError(1)).toBe('');
    expect(url().get('values')).toBe('1999:5,2000:1000,2001:1200.5,2002:x Kč');
  });

  it('empties the paste box with "delete all", also after a refused paste', async () => {
    const { settled } = await setup(link('2000:5'));
    textarea().value = '2001;7\n'.repeat(1000);
    commit(textarea());

    expect(textarea().value).not.toBe('');

    find('.multi-actions .btn--text').click();
    await settled();

    expect([textarea().value, table()]).toStrictEqual(['', [':']]);
    expect(text('.multi-table-status')).toBe('');
  });

  it('takes rows from the paste box and from text typed into it', async () => {
    const { settled } = await setup(link('2000:5'));
    const box = textarea();
    paste(box, '2001;7');
    await settled();
    box.value = '2002;9';
    commit(box);
    await settled();

    expect([url().get('values'), box.value]).toStrictEqual(['2000:5,2001:7,2002:9', '']);
  });

  it('pastes nothing when the table cannot hold it', async () => {
    await setup(link('2000:5'));
    paste(find('#multi-paste'), '2001;7\n'.repeat(1000));

    expect(table()).toStrictEqual(['2000:5']);
    expect(text('.multi-table-status')).toContain('Nic se nevložilo');
  });

  it('moves the default target with the highest year', async () => {
    const { settled } = await setup(link('2000:5,2001:7'));
    commit(enter('year', 1, '2027'));
    await settled();

    expect(select('target').value).toBe('2027');
  });

  it('commits with Enter', async () => {
    const { settled } = await setup(link('2000:5,2001:7'));
    const node = enter('amount', 0, '1000,5');
    node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settled();

    expect(node.value.replaceAll(' ', ' ')).toBe('1 000,50');
    expect(url().get('values')).toBe('2000:1000.5,2001:7');
  });
});

describe('old links in the table', () => {
  const legacy = '?values=2000%3B1000%0Axx%3B1';

  it('keeps every line when a cell is edited', async () => {
    const { settled } = await setup(legacy);
    commit(enter('amount', 0, '2000'));
    await settled();

    expect(url().get('values')).toBe('2000:2000,xx:1');
    expect(url().get('mode')).toBe('multi');
  });

  it('keeps its target across the scenario switch', async () => {
    const { settled } = await setup(legacy);
    const before = select('target').value;
    find('input[value="single"]').click();
    await settled();
    find('input[value="multi"]').click();
    await settled();

    expect([select('target').value, url().get('values')]).toStrictEqual([
      before,
      '2000;1000\nxx;1',
    ]);
  });
});
