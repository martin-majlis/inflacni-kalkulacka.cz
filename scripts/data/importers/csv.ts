// Minimal reader of the CSV files of ČSÚ open data: comma separated, quoted fields, CRLF, UTF-8.

/** Plain decimal number: no exponent, hexadecimal, spaces or decimal comma. */
const DECIMAL = /^-?\d+(?:\.\d+)?$/u;

/** One field (quoted, with "" for a quote, or plain) and the delimiter that follows it. */
const FIELD = /(?:"(?<quoted>(?:[^"]|"")*)"|(?<plain>[^",\r\n]*))(?<end>,|\r?\n|$)/uy;

function parseRecords(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let position = 0;
  while (position < text.length) {
    FIELD.lastIndex = position;
    const match = FIELD.exec(text);
    if (match === null) {
      throw new Error(`CSV: malformed record ${records.length + 1}`);
    }
    const { quoted, plain = '', end = '' } = match.groups ?? {};
    record.push(quoted === undefined ? plain : quoted.replaceAll('""', '"'));
    position = FIELD.lastIndex;
    if (end !== ',') {
      records.push(record);
      record = [];
    }
  }
  return records;
}

/** Rows as objects keyed by the header. Throws when a required column is missing. */
function parseCsv<Column extends string>(
  text: string,
  required: readonly Column[],
): Record<Column, string>[] {
  const [header = [], ...records] = parseRecords(text.replace(/^\u{FEFF}/u, ''));
  const missing = required.filter((column) => !header.includes(column));
  if (missing.length > 0) {
    throw new Error(`CSV: missing column(s) ${missing.join(', ')}`);
  }
  return records.map((record, index) => {
    if (record.length !== header.length) {
      throw new Error(
        `CSV: record ${index + 2} has ${record.length} fields, expected ${header.length}`,
      );
    }
    return Object.fromEntries(
      header.map((column, position) => [column, record[position] ?? '']),
    ) as Record<Column, string>;
  });
}

/** Year to number from the selected rows; rejects bad numbers, duplicates, gaps and no rows. */
function yearValues(
  rows: readonly { readonly year: string; readonly value: string }[],
  what: string,
): Map<number, number> {
  const values = new Map<number, number>();
  for (const { year, value } of rows.toSorted((a, b) => Number(a.year) - Number(b.year))) {
    if (!DECIMAL.test(value)) {
      throw new Error(`${what}: year ${year} has no decimal value (${JSON.stringify(value)})`);
    }
    const number = Number(value);
    if (values.has(Number(year))) {
      throw new Error(`${what}: more than one row for year ${year}`);
    }
    values.set(Number(year), number);
  }
  const years = [...values.keys()];
  const [first] = years;
  if (first === undefined) {
    throw new Error(`${what}: no annual rows found; has the ČSÚ format changed?`);
  }
  const gap = years.findIndex((year, index) => year !== first + index);
  if (gap !== -1) {
    throw new Error(`${what}: year ${first + gap} is missing`);
  }
  return values;
}

export { parseCsv, yearValues };
