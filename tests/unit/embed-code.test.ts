/** "Embed on a website" under a chart (UC-10): the section, its field and its button. */
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { createEmbedControl } from '../../src/ui/embed-code';
import { defined } from './url-helpers';

const CODE = '<iframe src="https://example.org/embed/?theme=auto"></iframe>';

/** The control in the page, with a clipboard that records what is written (or refuses). */
function setup(clipboard?: { readonly writeText: (text: string) => Promise<void> }) {
  const control = createEmbedControl();
  document.body.replaceChildren(control.element);
  vi.stubGlobal('navigator', { clipboard });
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const field = defined(control.element.querySelector('textarea') ?? undefined);
  const button = defined(control.element.querySelector('button') ?? undefined);
  const status = defined(control.element.querySelector('[role="status"]') ?? undefined);
  return { control, field, button, status };
}

/** Opens the section the way a click on its summary does. */
function open(element: HTMLDetailsElement): void {
  element.open = true;
  element.dispatchEvent(new Event('toggle'));
}

describe('createEmbedControl', () => {
  it('is hidden without a result and is a closed section with a read-only field', () => {
    const { control, field } = setup();

    control.show();

    expect([control.element.hidden, control.element.open, field.readOnly]).toStrictEqual([
      true,
      false,
      true,
    ]);
  });

  it('puts the code of the result into the field when the section is opened', () => {
    const { control, field } = setup();
    control.show(() => CODE);

    open(control.element);

    expect(control.element.getAttribute('hidden')).toBeNull();
    expect(field.value).toBe(CODE);
  });

  it('follows the result while it is open', () => {
    const { control, field } = setup();
    control.show(() => CODE);
    open(control.element);

    control.show(() => 'other');

    expect(field.value).toBe('other');
  });

  it('copies the code and says so', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    const { control, button, status } = setup({ writeText });
    control.show(() => CODE);
    open(control.element);
    await sleep(0);

    button.click();
    await sleep(0);

    expect(writeText).toHaveBeenCalledWith(CODE);
    expect(status.textContent).toBe('Kód zkopírován');
  });

  it('sends to the field when the clipboard cannot be written', async () => {
    const { control, button, status } = setup();
    control.show(() => CODE);
    open(control.element);
    await sleep(0);

    button.click();
    await sleep(0);

    expect(status.textContent).toContain('Ctrl+C');
  });

  it('selects the whole code when the field gets the focus', () => {
    const { control, field } = setup();
    control.show(() => CODE);
    open(control.element);

    field.dispatchEvent(new Event('focus'));

    expect([field.selectionStart, field.selectionEnd]).toStrictEqual([0, CODE.length]);
  });
});
