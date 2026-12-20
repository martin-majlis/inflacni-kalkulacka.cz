/**
 * Tells the page around the embed how tall it is (UC-10 A1), so that the frame can follow. The
 * message holds nothing but a number, so it goes to any parent.
 */

interface HeightMessage {
  readonly type: 'ika-embed-height';
  readonly height: number;
}

/** The body, not the document: that is never shorter than the frame and could not shrink it. */
const heightOf = (body: Element): number => Math.ceil(body.getBoundingClientRect().height);

/** Posts the height now and whenever it changes; nothing when the page is not in a frame. */
function reportHeight(win: Window): void {
  if (win.parent === win || typeof ResizeObserver === 'undefined') {
    return;
  }
  let last = -1;
  const post = (): void => {
    const height = heightOf(win.document.body);
    if (height !== last && height > 0) {
      last = height;
      const message: HeightMessage = { type: 'ika-embed-height', height };
      win.parent.postMessage(message, '*');
    }
  };
  new ResizeObserver(post).observe(win.document.body);
  post();
}

export { heightOf, reportHeight };
