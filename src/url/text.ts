/**
 * Free text of the link (`title`, `desc`, UC-13): written by whoever made the link, so it is
 * untrusted. It is cleaned to plain text here, once, when the query is read; every later use shows
 * it as text only (`textContent`, canvas) and always labelled as the author's. Pure.
 */

/** Longest title and description, in characters (code points); more is cut off. */
const TITLE_LIMIT = 80;
const DESC_LIMIT = 300;

/** Whitespace of every kind, tabs and line breaks (control characters). */
const SPACES = /[\s\p{Cc}]+/gu;
/**
 * Format characters (bidi marks and embeddings, isolates, zero-width characters, BOM, soft
 * hyphen), private use and lone surrogates: invisible or able to reorder what is around them.
 */
const INVISIBLE = /[\p{Cf}\p{Co}\p{Cs}]/gu;

/**
 * `raw` as one line of plain text of at most `limit` characters; undefined when nothing is left.
 * Cleaning it again changes nothing.
 */
function cleanText(raw: string | undefined, limit: number): string | undefined {
  if (raw === undefined) {
    return undefined;
  }
  const text = raw.replaceAll(SPACES, ' ').replaceAll(INVISIBLE, '').trim().normalize('NFC');
  // Code points, so that a character of two UTF-16 units is never cut in half.
  // oxlint-disable-next-line typescript/no-misused-spread -- that is what is wanted here
  const cut = [...text].slice(0, limit).join('').trim();
  return cut === '' ? undefined : cut;
}

export { DESC_LIMIT, TITLE_LIMIT, cleanText };
