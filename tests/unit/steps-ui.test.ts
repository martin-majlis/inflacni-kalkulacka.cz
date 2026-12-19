/** IKA-96: the DOM of the section "Jak jsme to spočítali": closed by default, built on demand. */
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { convertMulti } from '../../src/calc/multi';
import { createSteps, multiSteps, singleSteps } from '../../src/ui/steps';
import { defined } from './url-helpers';
import { cpi, cpiFile } from '../fixtures/calc';

const SINGLE = { amount: 1000, from: 2000, to: 2025 };
const firstOf = (root: HTMLElement, selector: string): HTMLElement =>
  defined(root.querySelector<HTMLElement>(selector) ?? undefined);
const open = (element: HTMLElement): void => {
  element.setAttribute('open', '');
  element.dispatchEvent(new Event('toggle'));
};

describe('createSteps', () => {
  const view = singleSteps(cpiFile, SINGLE);

  it('is hidden until there is a result and closed when there is', () => {
    const panel = createSteps();

    expect(panel.element).toHaveProperty('hidden', true);

    panel.show(view);

    expect(panel.element).toHaveProperty('hidden', false);
    expect(panel.element).toHaveProperty('open', false);
    expect(panel.element.querySelector('summary')?.textContent).toBe('Jak jsme to spočítali');
  });

  it('builds its content when opened and follows later results', () => {
    const panel = createSteps();
    panel.show(view);

    expect(panel.element.querySelector('table')).toBeNull();

    open(panel.element);

    expect(panel.element.querySelectorAll('tbody tr')).toHaveLength(26);
    expect(panel.element.querySelector('a')?.getAttribute('href')).toBe('./metodika/');
    expect(panel.element.querySelector('section.table-wrap')).toHaveProperty('tabIndex', 0);

    panel.show(singleSteps(cpiFile, { amount: 1, from: 2000, to: 2002 }));

    expect(panel.element.querySelectorAll('tbody tr')).toHaveLength(3);
  });

  it('builds the chain of a row of the multi scenario only when the row is opened', () => {
    const panel = createSteps();
    panel.show(multiSteps(cpiFile, convertMulti([{ year: 2000, amount: 1 }], 2025, cpi), 2025));
    open(panel.element);
    const item = firstOf(panel.element, '.steps__item');

    expect(item.querySelector('table')).toBeNull();

    open(item);

    expect(item.querySelectorAll('tbody tr')).toHaveLength(26);
  });

  it('is opened for printing and closed again afterwards', () => {
    const panel = createSteps();
    panel.show(view);
    document.body.append(panel.element);
    window.dispatchEvent(new Event('beforeprint'));

    expect(panel.element).toHaveProperty('open', true);
    expect(panel.element.querySelectorAll('tbody tr')).toHaveLength(26);

    window.dispatchEvent(new Event('afterprint'));

    expect(panel.element).toHaveProperty('open', false);
  });
});
