/** The embed tells the page around it how tall it is (UC-10 A1). */
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { heightOf, reportHeight } from '../../src/embed/height';

/** Installs a ResizeObserver that only reports when the test calls the returned function. */
function observer(): () => void {
  let notify: (() => void) | undefined;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(listener: () => void) {
        notify = listener;
      }

      observe(): void {
        // Reports only when the test says so.
      }
    },
  );
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  return () => {
    notify?.();
  };
}

/** A box `height` px tall. */
const boxOf = (height: number): Element => {
  const node = document.createElement('div');
  vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, height));
  return node;
};

/** A window with a body of the given height, inside a parent that records its messages. */
function frame(height: number) {
  const post = vi.fn<(message: unknown, origin: string) => void>();
  const body = boxOf(height);
  const win = { document: { body }, parent: { postMessage: post } };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the parts of a window used
  return { win: win as unknown as Window, post, body };
}

describe('reportHeight', () => {
  it('posts the height of the body at once and again when it changes', () => {
    const resized = observer();
    const { win, post, body } = frame(311.2);

    reportHeight(win);
    const first = post.mock.lastCall;
    vi.spyOn(body, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 500));
    resized();

    expect(first).toStrictEqual([{ type: 'ika-embed-height', height: 312 }, '*']);
    expect(post).toHaveBeenLastCalledWith({ type: 'ika-embed-height', height: 500 }, '*');
  });

  it('does not repeat a height', () => {
    const resized = observer();
    const { win, post } = frame(400);

    reportHeight(win);
    resized();

    expect(post).toHaveBeenCalledTimes(1);
  });

  it('is silent outside a frame', () => {
    observer();
    const { win, post } = frame(400);
    Object.defineProperty(win, 'parent', { value: win });

    reportHeight(win);

    expect(post).not.toHaveBeenCalled();
  });

  it('is silent without a body of any height', () => {
    observer();
    const { win, post } = frame(0);

    reportHeight(win);

    expect(post).not.toHaveBeenCalled();
  });
});

describe('heightOf', () => {
  it('rounds up', () => {
    expect(heightOf(boxOf(10.1))).toBe(11);
  });
});
