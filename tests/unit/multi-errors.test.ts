/** Errors of the "amounts by year" scenario: nothing typed or linked may get lost (IKA-74). */
import { describe, expect, it, vi } from 'vitest';
import { multiMessages, rangeValues } from '../../src/ui/multi-model';
import { createStore } from '../../src/ui/store';
import { V0, loader, setup, find, input, text, url, type, AC_021 } from './multi-helpers';

describe('amounts by year with errors (IKA-74)', () => {
  it.each([
    'values=2000:5000,2001:7000&target=1800',
    'values=1900:5,2000:7000',
    'values=2000:5000,1900:1',
  ])('offers no replacement of the list of %s', async (query) => {
    await setup(`?mode=multi&${query}&data=${V0}`);

    expect(find('.multi-list button')).toHaveProperty('hidden', true);
    expect(text('.multi-list p')).not.toContain('tabulka');
  });

  it('keeps the amounts when the target is fixed', async () => {
    const { settled } = await setup(
      `?mode=multi&values=2000:5000,2001:7000&target=1800&data=${V0}`,
    );
    find('#multi-target-error button').click();
    await settled();

    expect(url().get('values')).toBe('2000:5000,2001:7000');
    expect(find('.multi-list button')).toHaveProperty('hidden', false);
  });

  it.each(['abc', '2000:abc,2001:xx'])('fills in no amount for %s', async (values) => {
    await setup(`?mode=multi&values=${values}&data=${V0}`);

    expect(input().value).toBe('');
    expect(find('.multi-list')).toHaveProperty('hidden', true);
  });

  it('moves the focus to the amount after the replacement', async () => {
    const { settled } = await setup(`?mode=multi&values=2000:1,2005:500&data=${V0}`);
    find('input[value="range"]').click();
    await settled();
    find('.multi-list button').focus();
    find('.multi-list button').click();
    await settled();

    expect(document.activeElement).toBe(input());
  });

  it('writes one message per field for years outside the series', async () => {
    await setup(`?mode=multi&values=1900-2010:5&data=${V0}`);

    expect(document.querySelectorAll('#multi-from-error p')).toHaveLength(1);
    expect(text('#multi-from-error')).toContain('Nepodporované roky 1900–');
  });

  it('keeps the list of notices short', async () => {
    await setup(`?mode=multi&values=1900-2010:5,x,y,z,w,v&data=${V0}`);

    expect(document.querySelectorAll('#slot-alerts .notice--error').length).toBeLessThan(6);
  });

  it('keeps the fields when two cells are pasted into the amount', async () => {
    const { settled } = await setup(AC_021);
    type('1000\t2000');
    await settled();

    expect(find('#multi-values').closest('[hidden]')).toBeNull();
    expect(text('#multi-values-error')).toContain('není platná částka');
  });

  it.each([
    ['mode=multi&values=2005-2010:abc', '2005-2010:abc'],
    ['mode=multi&values=2000:5,2001:7&target=1800', '2000:5,2001:7'],
    ['mode=multi&values=2000:5,x', '2000:5,x'],
    ['values=2000%3B5%0Axx%3B1', '2000;5\nxx;1'],
  ])('keeps the inputs of %s across the scenario switch', async (query, values) => {
    const { settled } = await setup(`?${query}`);
    find('input[value="single"]').click();
    await settled();
    find('input[value="multi"]').click();
    await settled();

    expect(url().get('values')).toBe(values);
  });
});

describe('multi model', () => {
  it.each([
    ['1 000,50', '2000-2001:1000.5'],
    ['1,000.50', '2000-2001:1%2C000.50'],
    ['1000\t2000', '2000-2001:1000%092000'],
    ['1000;2000', '2000-2001:1000%3B2000'],
    ['', '2000-2001:'],
  ])('writes the amount %j as one item', (typed, values) => {
    expect(rangeValues('2000', '2001', typed)).toBe(values);
  });

  it.each([
    ['', 'values', 'Zadejte aspoň jednu částku'],
    ['&values=2000-2001:', 'values', 'Částka chybí'],
    ['&values=2001-2000:1', 'to', 'Koncový rok je menší'],
    ['&values=1980-2001:1', 'from', 'Nepodporované roky 1980–1992'],
    ['&values=2000-2099:1', 'to', 'Nepodporované roky 2034–2099'],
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
