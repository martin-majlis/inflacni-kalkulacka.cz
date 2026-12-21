/** The text of a CSV file for the Czech Excel (UC-09): `;` between cells, UTF-8 with a BOM. No DOM. */
const BOM = '\uFEFF';
const SEPARATOR = ';';
/** Excel and others end a row with CRLF (RFC 4180). */
const LINE_END = '\r\n';

/** A number as `csvNumber` writes it: it is not text, so it is never a formula. */
const NUMBER = /^-?\d+(?:,\d+)?$/u;
/** Cells a spreadsheet may take for a formula (OWASP), also behind a tab or a line break. */
const FORMULA = /^[=+\-@\t\r]/u;
const NEEDS_QUOTES = /[";\r\n]/u;

/** `1 234,5 Kč` and `−3,2 %` are `1234,5` and `-3,2`: the number as the page shows it. */
function csvNumber(shown: string): string {
  return shown.replaceAll('−', '-').replaceAll(/[^\d,-]/gu, '');
}

/** A cell: quoted where it has a quote, a separator or a break, and never a formula. */
function csvCell(text: string): string {
  const safe = FORMULA.test(text) && !NUMBER.test(text) ? `'${text}` : text;
  return NEEDS_QUOTES.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** The whole file: the rows end with a line break, as in the files of Excel. */
function csvFile(rows: readonly (readonly string[])[]): string {
  const lines = rows.map((row) => row.map((cell) => csvCell(cell)).join(SEPARATOR));
  return `${BOM}${lines.join(LINE_END)}${LINE_END}`;
}

export { csvFile, csvNumber };
