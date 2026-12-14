/** UC-02 mode b): what the table and the link make of the same amounts. */
import { describe, expect, it } from 'vitest';
import { setup, find, text, sums, url } from './multi-helpers';
import { link, table, enter, commit, textarea, paste, rowError } from './multi-table-helpers';

describe('table and link of the amounts', () => {
  it.each([
    link('2000:100%20K%C4%8D,2001:5'),
    '?values=2000%3B100%20K%C4%8D%0A2001%3B5&target=2001',
  ])('counts an amount with "Kč" of a link, as the table shows it: %s', async (search) => {
    await setup(search);

    expect(table()).toStrictEqual(['2000:100', '2001:5']);
    expect(rowError(1)).toBe('');
    expect(sums()[0]).toBe('105 Kč');
    expect(text('#slot-alerts')).not.toContain('ignorován');
  });

  it('keeps ":" and "," readable in the address of a typed list', async () => {
    const { settled } = await setup(link('2000:1,2001:2'));
    commit(enter('year', 1, '2000'));
    await settled();

    expect(window.location.search).toContain('values=2000:1,2000:2&');
  });

  it('writes the sums when the typed list is too long for a link', async () => {
    const { settled } = await setup(link('2000:5'));
    const lines = Array.from({ length: 700 }, (_, at) => `${2000 + (at % 20)}\t1000000`);
    paste(textarea(), lines.join('\n'));
    await settled();

    expect(url().get('values')).toBe('2000:35000005,2001-2019:35000000');
    expect(window.location.href.length).toBeLessThan(300);
    expect(table()).toHaveLength(701);
    expect(find('.share .btn--primary')).toHaveProperty('disabled', false);
  });
});
