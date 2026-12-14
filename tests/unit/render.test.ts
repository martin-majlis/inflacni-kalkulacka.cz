import { describe, expect, it, vi } from 'vitest';
import { showErrors } from '../../src/ui/errors';
import type { OnFix } from '../../src/ui/errors';
import { createRenderer, renderLoadFailure } from '../../src/ui/render';
import type { OnChange } from '../../src/ui/form-controls';
import { createStore } from '../../src/ui/store';
import { OLD_ID, fakeLoader, longLoader } from '../fixtures/app';
import { defined } from './url-helpers';

const PAGE = `<div id="slot-alerts"></div><div id="slot-switcher"></div>
<div id="slot-calculator"></div><footer id="site-footer"></footer>`;

const text = (selector: string): string => document.querySelector(selector)?.textContent ?? '';

async function setup(search: string, loader = fakeLoader) {
  document.body.innerHTML = PAGE;
  const store = createStore({ loader });
  let done = Promise.resolve();
  const onChange = vi.fn<OnChange>((patch, change) => {
    done = store.update(patch, change);
  });
  store.subscribe(createRenderer(onChange));
  await store.load(search);
  return { store, onChange, settled: () => done };
}

const find = (selector: string): HTMLElement =>
  defined(document.querySelector<HTMLElement>(selector) ?? undefined);
const amount = (): HTMLInputElement =>
  defined(document.querySelector<HTMLInputElement>('#single-value') ?? undefined);
const year = (): HTMLSelectElement =>
  defined(document.querySelector<HTMLSelectElement>('#single-year') ?? undefined);
const chosen = (name: string): string =>
  defined(document.querySelector<HTMLSelectElement>(`#single-${name}`) ?? undefined).value;
const value = (): string => text('.result__value').replaceAll('\u00A0', ' ');

function type(input: HTMLInputElement, typed: string): void {
  input.value = typed;
  input.dispatchEvent(new Event('input'));
}

function choose(select: HTMLSelectElement, option: string): void {
  select.value = option;
  select.dispatchEvent(new Event('change'));
}

describe('renderer', () => {
  it('shows the form, the result and the footer of the data version', async () => {
    await setup(`?data=${OLD_ID}`);

    expect([amount().value.replaceAll('\u00A0', ' '), amount().inputMode]).toStrictEqual([
      '1 000',
      'decimal',
    ]);
    expect([chosen('year'), chosen('target'), value()]).toStrictEqual(['2000', '2002', '1 210 Kč']);
    expect(text('.explain')).toContain('Co to znamená');
    expect(text('#site-footer')).toContain(OLD_ID);
    expect(text('#slot-alerts')).toBe('');
  });

  it('starts with the forecast label and the series slot hidden', async () => {
    await setup('?mode=single');

    expect(find('.result .tag')).toHaveProperty('hidden', true);
    expect(find('[data-slot="series"]')).toHaveProperty('hidden', true);
  });

  it('recomputes while typing without rebuilding the form', async () => {
    const { settled } = await setup('?mode=single');
    const input = amount();
    input.focus();
    type(input, '12345.67');
    await settled();

    expect(amount()).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('12345.67');
    expect(value()).toBe('14 938 Kč');

    input.dispatchEvent(new Event('blur'));

    expect(input.value.replaceAll('\u00A0', ' ')).toBe('12 345,67');
  });

  it('formats and commits on Enter and follows a select', async () => {
    const { onChange, settled } = await setup('?mode=single');
    amount().value = '1000,5';
    find('form').dispatchEvent(new Event('submit', { cancelable: true }));
    choose(year(), '2002');
    await settled();

    expect(amount().value.replaceAll('\u00A0', ' ')).toBe('1 000,50');
    expect(onChange).toHaveBeenLastCalledWith({ year: '2002' }, 'commit');
    expect(value()).toBe('1 001 Kč');
    expect(text('.result__sentence')).toContain('Stejný rok');
    expect(find('.explain')).toHaveProperty('hidden', true);
  });

  it('shows errors at their fields and no result', async () => {
    await setup('?mode=single&year=1980&value=abc');

    expect([amount().value, year().value]).toStrictEqual(['abc', '1980']);
    expect(amount().getAttribute('aria-invalid')).toBe('true');
    expect(text('#single-year-error')).toContain('Rok 1980 není podporován');
    expect(find('.result')).toHaveProperty('hidden', true);
  });

  it('does not repeat an unchanged error and moves focus after a fix', async () => {
    const { settled } = await setup('?mode=single&year=1980');
    const message = find('#single-year-error p');
    type(amount(), '5');
    await settled();

    expect(find('#single-year-error p')).toBe(message);

    find('#single-year-error button').click();

    expect(document.activeElement).toBe(year());

    await settled();

    expect([year().value, text('#single-year-error')]).toStrictEqual(['2000', '']);
    expect(year().getAttribute('aria-invalid')).toBeNull();
  });

  it('switches the scenario in the URL state', async () => {
    const { settled, onChange } = await setup('?mode=single&value=500&year=2001');
    find('input[value="multi"]').click();
    await settled();

    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ mode: 'multi', values: '2001-2002:500' }),
      'commit',
    );
    expect(find('.calc__grid')).toHaveProperty('hidden', true);
    expect(text('#slot-alerts')).toBe('');
  });

  it('loses nothing on the way back to one amount', async () => {
    const { settled } = await setup('?mode=single&value=500&year=2001');
    find('input[value="multi"]').click();
    await settled();
    find('input[value="single"]').click();
    await settled();

    expect([amount().value, year().value]).toStrictEqual(['500', '2001']);
    expect(find('.calc__grid')).toHaveProperty('hidden', false);
  });

  it.each([['abc'], ['']])('keeps the inputs when switching with the amount %j', async (typed) => {
    const { settled } = await setup('?mode=single&value=5000&year=2001&target=2002');
    type(amount(), typed);
    await settled();
    find('input[value="multi"]').click();
    await settled();
    find('input[value="single"]').click();
    await settled();

    expect([amount().value, chosen('year'), chosen('target')]).toStrictEqual([
      typed,
      '2001',
      '2002',
    ]);
  });

  it.each([
    ['?value=abc', '2009', '2004'],
    ['?year=2002&value=abc', '2002', '2007'],
  ])('keeps the target shown for the old link %s', async (search, shownYear, shownTarget) => {
    const { settled } = await setup(search, longLoader);
    const before = [chosen('year'), chosen('target')];
    type(amount(), '500');
    await settled();

    expect([chosen('year'), chosen('target')]).toStrictEqual(before);
    expect(before).toStrictEqual([shownYear, shownTarget]);
  });

  it('keeps the notice of a missing version after a change', async () => {
    const { store } = await setup('?mode=single&data=2020-01-01');
    const notice = find('#slot-alerts .notice');

    await store.update({ year: '2001' }, 'commit');

    expect(find('#slot-alerts .notice')).toBe(notice);

    await store.load('?mode=single');

    expect(text('#slot-alerts')).toBe('');
  });

  it('shows notices for ignored items and duplicate years', async () => {
    await setup('?mode=multi&values=2000:1,2000:2,x');

    expect(text('#slot-alerts')).toContain('1 řádek byl ignorován.');
    expect(text('#slot-alerts')).toContain('Rok 2000 je zadán 2×');
  });

  it('lists only the first duplicate years and counts the rest', async () => {
    const years = [2000, 2001, 2002, 2003, 2004];
    await setup(`?mode=multi&values=${years.map((one) => `${one}:1,${one}:1`).join(',')}`);

    expect(text('#slot-alerts')).toContain('Rok 2002 je zadán 2×');
    expect(text('#slot-alerts')).not.toContain('Rok 2003');
    expect(text('#slot-alerts')).toContain('Částky byly sečteny i u 2 dalších let.');
  });

  it('shows other errors as notices with a fix', async () => {
    const { onChange } = await setup('?mode=single&view=nonsense');

    find('#slot-alerts button').click();

    expect(onChange).toHaveBeenCalledWith({ view: undefined }, 'commit');
    expect(document.activeElement).toBe(amount());
  });

  it('reports a failed load', () => {
    document.body.innerHTML = PAGE;
    const slot = document.querySelector('#slot-calculator');
    slot?.insertAdjacentHTML('beforeend', '<p data-placeholder>Kalkulačka se připravuje.</p>');
    renderLoadFailure();

    expect(text('#slot-alerts')).toContain('Data se nepodařilo načíst');
    expect(text('#slot-calculator')).toBe('');
  });
});

describe('showErrors', () => {
  it('links the message to the control of the field', () => {
    const form = document.createElement('form');
    form.innerHTML = `<div class="field">
      <input id="amount" name="value" aria-describedby="amount-hint" /></div>`;
    document.body.replaceChildren(form);
    showErrors(form, [{ field: 'value', text: 'Špatně.' }], vi.fn<OnFix>());
    const input = form.querySelector('input');

    expect(input?.getAttribute('aria-invalid')).toBe('true');
    expect(input?.getAttribute('aria-describedby')).toBe('amount-hint amount-error');
    expect(text('#amount-error')).toBe('Špatně.');
    expect(form.querySelector('.notice')).toBeNull();
  });
});
