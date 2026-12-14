/** Writing to the clipboard; both ways report failure instead of throwing. */

/** The parts of `navigator.clipboard` used; all are missing in some browsers and without HTTPS. */
interface ClipboardTarget {
  readonly writeText?: ((text: string) => Promise<void>) | undefined;
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the DOM signature
  readonly write?: ((items: ClipboardItem[]) => Promise<void>) | undefined;
}

/** False when there is no clipboard or writing is refused. */
async function writtenText(clipboard: ClipboardTarget | undefined, text: string): Promise<boolean> {
  try {
    if (clipboard?.writeText === undefined) {
      return false;
    }
    await clipboard.writeText(text);
  } catch {
    return false;
  }
  return true;
}

/** HTML together with plain text; the plain text alone where that is not possible. */
async function writtenRich(
  clipboard: ClipboardTarget | undefined,
  { text, html }: { readonly text: string; readonly html: string },
): Promise<boolean> {
  try {
    if (clipboard?.write !== undefined && typeof ClipboardItem === 'function') {
      const item = new ClipboardItem({
        'text/plain': new Blob([text], { type: 'text/plain' }),
        'text/html': new Blob([html], { type: 'text/html' }),
      });
      await clipboard.write([item]);
      return true;
    }
  } catch {
    // The plain text may still get through.
  }
  return writtenText(clipboard, text);
}

export { writtenRich, writtenText };
export type { ClipboardTarget };
