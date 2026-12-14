import { describe, expect, it, vi } from 'vitest';
import { showErrors } from '../../src/ui/errors';
import type { OnFix } from '../../src/ui/errors';
import { render, renderLoadFailure } from '../../src/ui/render';
import { createStore } from '../../src/ui/store';
import { fakeLoader } from '../fixtures/app';

const PAGE = `<div id="slot-alerts"></div><div id="slot-switcher"></div>
<div id="slot-calculator"></div><footer id="site-footer"></footer>`;

const text = (selector: string): string => document.querySelector(selector)?.textContent ?? '';

async function show(search: string, onFix = vi.fn<OnFix>()): Promise<void> {
  document.body.innerHTML = PAGE;
  const store = createStore({ loader: fakeLoader });
  store.subscribe((model) => {
    render(model, onFix);
  });
  await store.load(search);
}

describe('render', () => {
  it('shows the placeholder result and the footer of the data version', async () => {
    await show('?mode=single&data=2026-12-15');

    expect(text('#slot-calculator pre')).toContain('"result"');
    expect(text('#site-footer')).toContain('2026-12-15');
    expect(text('#slot-alerts')).toBe('');
  });

  it('shows errors with a fix button and no result', async () => {
    const onFix = vi.fn<OnFix>();
    await show('?mode=single&year=1980&value=abc', onFix);

    expect(document.querySelectorAll('#slot-calculator [role="alert"]')).toHaveLength(2);
    expect(document.querySelector('pre')).toBeNull();

    document.querySelector('button')?.click();

    expect(onFix).toHaveBeenCalledWith(expect.objectContaining({ param: 'year', value: '2000' }));
  });

  it('shows notices for a missing version, ignored items and duplicate years', async () => {
    await show('?mode=multi&values=2000:1,2000:2,x&data=2020-01-01');

    expect(text('#slot-alerts')).toContain('Datová verze 2020-01-01 neexistuje');
    expect(text('#slot-alerts')).toContain('1 řádek byl ignorován.');
    expect(text('#slot-alerts')).toContain('Rok 2000 je zadán 2×');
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
