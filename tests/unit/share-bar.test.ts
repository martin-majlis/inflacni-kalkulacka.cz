/** The "copy link" and "share" buttons of UC-03, with a made-up clipboard and Web Share API. */
import { describe, expect, it, vi } from 'vitest';
import { createShareBar } from '../../src/ui/share';
import type { ShareTarget } from '../../src/ui/share';
import { defined } from './url-helpers';

const text = (selector: string): string => document.querySelector(selector)?.textContent ?? '';

const press = (label: string): void => {
  const buttons = [...document.querySelectorAll('button')];
  defined(buttons.find((button) => button.textContent === label)).click();
};

const LINK = 'https://example.org/?mode=single';

function bar(target: ShareTarget) {
  const share = createShareBar(target);
  document.body.replaceChildren(share.element);
  share.update(LINK);
  return share;
}

const field = (): HTMLInputElement =>
  defined(document.querySelector<HTMLInputElement>('.share__field') ?? undefined);

describe('share bar', () => {
  it('copies the link and confirms it until the link changes', async () => {
    const writeText = vi.fn<(link: string) => Promise<void>>(() => Promise.resolve());
    const share = bar({ clipboard: { writeText } });

    press('Kopírovat odkaz');

    await vi.waitFor(() => {
      expect(text('[role="status"]')).toBe('Odkaz zkopírován');
    });

    expect(writeText).toHaveBeenCalledWith(LINK);

    share.update(`${LINK}&value=5`);

    expect(text('[role="status"]')).toBe('');
  });

  it.each<[string, ShareTarget]>([
    ['there is no clipboard', {}],
    ['writing is refused', { clipboard: { writeText: () => Promise.reject(new Error('no')) } }],
  ])('shows the link selected when %s', async (_name, target) => {
    bar(target);

    press('Kopírovat odkaz');

    await vi.waitFor(() => {
      expect([field().hidden]).toStrictEqual([false]);
    });

    expect(field().value).toBe(LINK);
    expect(document.activeElement).toBe(field());
  });

  it('has no "Share" button without the Web Share API', () => {
    bar({});

    expect(
      [...document.querySelectorAll('button:not([hidden])')].map((button) => button.textContent),
    ).toStrictEqual(['Kopírovat odkaz']);
  });

  it('passes the link to the Web Share API and ignores its cancelling', async () => {
    const aborted = Object.assign(new Error('closed'), { name: 'AbortError' });
    const share = vi.fn<NonNullable<ShareTarget['share']>>(() => Promise.reject(aborted));
    bar({ share });
    press('Sdílet');

    expect(share).toHaveBeenCalledWith({ title: document.title, url: LINK });

    await Promise.resolve();

    expect([field().hidden]).toStrictEqual([true]);
  });

  it('shows the link when sharing fails', async () => {
    bar({ share: () => Promise.reject(new Error('denied')) });
    press('Sdílet');

    await vi.waitFor(() => {
      expect(field().value).toBe(LINK);
    });
  });
});
