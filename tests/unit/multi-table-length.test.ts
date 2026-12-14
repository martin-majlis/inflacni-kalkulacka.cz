/** Limits of the input of the multi scenario: the link (OQ-05) and the table. */
import { describe, expect, it, vi } from 'vitest';
import { find, select, setup, sums, text, url } from './multi-helpers';
import { commit, link, paste, table, textarea } from './multi-table-helpers';

// Hundreds of table rows in jsdom take more than the default 5 s on a loaded Raspberry Pi.
vi.setConfig({ testTimeout: 30_000 });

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

describe('list too long for the table', () => {
  it.each(['1000-1999:1,2000:5', `2000:1,${'x'.repeat(20_001)}`, `1000-1999:1,2000:5,abc`])(
    'can be deleted, and nothing points to a table (%#)',
    async (values) => {
      const { settled } = await setup(link(values, '&target=2020'));

      expect(find('.multi-rows')).toHaveProperty('hidden', true);
      expect(text('#slot-alerts')).not.toContain('v tabulce');

      find('.multi-actions .btn--text').click();
      await settled();

      expect([url().get('values'), table(), text('.multi-table-status')]).toStrictEqual([
        '',
        [':'],
        '',
      ]);
      expect(find('.multi-rows')).toHaveProperty('hidden', false);
    },
  );
});

describe('box to paste into', () => {
  it('keeps the typed text when the table cannot take it', async () => {
    await setup(link('2000:5'));
    const box = textarea();
    const typed = '2001;1\n'.repeat(1000);
    box.value = typed;
    commit(box);

    expect([box.value, table()]).toStrictEqual([typed, ['2000:5']]);
    expect(text('.multi-table-status')).toContain('Nic se nevložilo');
  });

  it('takes the text over when left without moving the focus', async () => {
    const { settled } = await setup(link('2000:5'));
    const box = textarea();
    const target = select('target');
    target.focus();
    box.value = '2001;7';
    commit(box);
    await settled();

    expect([box.value, table()]).toStrictEqual(['', ['2000:5', '2001:7']]);
    expect(document.activeElement).toBe(target);
  });
});
