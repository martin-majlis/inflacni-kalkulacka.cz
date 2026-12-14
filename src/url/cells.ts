/**
 * The text of one cell (a year or an amount) inside an item of `values`. The characters that give
 * `values` its structure are written as `%XX`, so that an invalid text stays in the URL exactly as
 * typed and can be shown again. Pure.
 */

/** `,` items, `:` year and amount, `;`, tab and line breaks legacy lines, `%` the escape itself. */
const SPECIAL = /[%,:;\t\r\n]/gu;
const ESCAPED = /%(?<code>25|2C|3A|3B|09|0D|0A)/gu;

function escapeCell(text: string): string {
  return text.replaceAll(SPECIAL, (char) => {
    const code = (char.codePointAt(0) ?? 0).toString(16).toUpperCase();
    return `%${code.padStart(2, '0')}`;
  });
}

/** Any other `%` is kept as it is. */
function unescapeCell(text: string): string {
  return text.replaceAll(ESCAPED, (_match, code: string) =>
    String.fromCodePoint(Number.parseInt(code, 16)),
  );
}

export { escapeCell, unescapeCell };
