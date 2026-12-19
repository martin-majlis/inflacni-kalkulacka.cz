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
 * Also the characters that only look blank (Hangul fillers, Braille blank, other default
 * ignorable ones). Zero-width joiners go too, so emoji families fall apart into single emoji:
 * a joiner cannot be kept safely.
 */
const INVISIBLE = /[\p{Cf}\p{Co}\p{Cs}\p{Default_Ignorable_Code_Point}\u2800]/gu;
const GRAPHEMES = new Intl.Segmenter('cs', { granularity: 'grapheme' });

/**
 * `raw` as one line of plain text of at most `limit` characters; undefined when nothing is left.
 * Cleaning it again changes nothing.
 */
function cleanText(raw: string | undefined, limit: number): string | undefined {
  if (raw === undefined) {
    return undefined;
  }
  // Invisible characters first: removed after the spaces, they would leave two spaces behind.
  const text = raw.replaceAll(INVISIBLE, '').replaceAll(SPACES, ' ').trim().normalize('NFC');
  // The limit counts code points, but only whole characters as the reader sees them are kept, so
  // that a letter is never cut from its accents.
  let kept = '';
  let count = 0;
  for (const { segment } of GRAPHEMES.segment(text)) {
    // oxlint-disable-next-line typescript/no-misused-spread -- code points are counted here
    count += [...segment].length;
    if (count > limit) {
      break;
    }
    kept += segment;
  }
  const cut = kept.trim();
  return cut === '' ? undefined : cut;
}

export { DESC_LIMIT, TITLE_LIMIT, cleanText };
