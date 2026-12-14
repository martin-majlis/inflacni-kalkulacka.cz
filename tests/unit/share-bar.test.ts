/** The "copy link" and "share" buttons of UC-03, with a made-up clipboard and Web Share API. */
import { describe, expect, it, onTestFinished, vi } from 'vitest';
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

const CITATION = { text: 'Věta. Zdroj.', html: '<p>Věta. Zdroj.</p>', short: 'Zdroj: ČSÚ' };

const box = (): HTMLTextAreaElement =>
  defined(document.querySelector<HTMLTextAreaElement>('.share__text') ?? undefined);

/** Stands in for `ClipboardItem`, which jsdom does not have. */
class Item {
  readonly types: readonly string[];

  constructor(data: Readonly<Record<string, Blob>>) {
    this.types = Object.keys(data);
  }
}

describe('copying the sentence with its citation (UC-05)', () => {
  it('writes HTML and plain text and confirms it', async () => {
    vi.stubGlobal('ClipboardItem', Item);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const write = vi.fn<(items: ClipboardItem[]) => Promise<void>>(() => Promise.resolve());
    const share = bar({ clipboard: { write } });
    share.update(LINK, CITATION);

    press('Kopírovat větu s citací');

    await vi.waitFor(() => {
      expect(text('[role="status"]')).toBe('Věta s citací zkopírována');
    });

    expect(write.mock.calls[0]?.[0][0]?.types).toStrictEqual(['text/plain', 'text/html']);
    expect(text('.share__source')).toBe('Zdroj: ČSÚ');
  });

  it('writes plain text without ClipboardItem', async () => {
    const writeText = vi.fn<(value: string) => Promise<void>>(() => Promise.resolve());
    bar({ clipboard: { writeText } }).update(LINK, CITATION);

    press('Kopírovat větu s citací');

    await vi.waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(CITATION.text);
    });
  });

  it('shows the text selected without a clipboard (A5) until the result changes', async () => {
    const share = bar({});
    share.update(LINK, CITATION);

    press('Kopírovat větu s citací');

    await vi.waitFor(() => {
      expect([box().hidden]).toStrictEqual([false]);
    });

    expect(box().value).toBe(CITATION.text);
    expect(document.activeElement).toBe(box());
    expect(text('[role="status"]')).toContain('Ctrl+C');

    share.update(`${LINK}&value=5`, CITATION);

    expect([box().hidden]).toStrictEqual([true]);
  });
});
