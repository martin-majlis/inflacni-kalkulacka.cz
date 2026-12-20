/**
 * The charts of the page of examples (IKA-131) are frames of the embed. A frame gets its address
 * only here: without a script a browser would fetch all of them at once (`loading="lazy"` does not
 * apply without scripting), and the link to the calculator under every chart is the way on.
 * An open chart is loaded at once (the browser still waits until it is near the screen, the frame
 * is `lazy`), a closed one when it is opened.
 */

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the DOM is mutable
function load(details: HTMLDetailsElement): void {
  const frame = details.querySelector<HTMLIFrameElement>('iframe[data-src]');
  if (frame !== null && !frame.hasAttribute('src')) {
    frame.src = frame.dataset.src ?? '';
  }
}

/** Connects every chart of the page. */
// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the DOM is mutable
function connectFrames(doc: Document): void {
  for (const details of doc.querySelectorAll<HTMLDetailsElement>('details.example__chart')) {
    if (details.open) {
      load(details);
    } else {
      details.addEventListener(
        'toggle',
        () => {
          load(details);
        },
        { once: true },
      );
    }
  }
}

export { connectFrames };
