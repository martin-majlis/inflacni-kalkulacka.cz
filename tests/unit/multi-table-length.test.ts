/** Length of the link of the multi scenario (OQ-05). */
import { describe, expect, it } from 'vitest';
import { setup, find, text, sums } from './multi-helpers';
import { link, table, paste } from './multi-table-helpers';

// Valid rows are merged by year, so only ignored ones make a link this long.
const longList = (count: number): string => `2000:5${',nesmysl:1'.repeat(count)}`;

describe('length of the link (OQ-05)', () => {
  it.each([
    [100, false],
    [250, true],
  ])('warns about a long link with %i ignored items', async (count, warned) => {
    await setup(link(longList(count)));

    expect(text('#slot-alerts').includes('Odkaz je dlouhý')).toBe(warned);
    expect(find('.share .btn--primary')).toHaveProperty('disabled', false);
  });

  it('neither writes nor copies a link over the hard limit', async () => {
    const { settled } = await setup(link('2000:5'));
    const before = window.location.search;
    paste(find('#multi-paste'), 'nesmysl;123456789\n'.repeat(600));
    await settled();

    expect([table().length, sums()[0]]).toStrictEqual([601, '5 Kč']);
    expect(window.location.search).toBe(before);
    expect(text('#slot-alerts')).toContain('Odkaz je příliš dlouhý');
    expect(find('.share .btn--primary')).toHaveProperty('disabled', true);
    expect(text('.share__status')).toContain('nejde zkopírovat');
  });
});
