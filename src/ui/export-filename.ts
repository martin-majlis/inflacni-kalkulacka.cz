/** The name of the file with the picture or the data of a chart: from the result, ASCII only. */
const PREFIX = 'inflacni-kalkulacka';
const LONGEST = 60;

const SPELLED: readonly (readonly [RegExp, string])[] = [
  // `2 145` is one number.
  [/(?<=\d)\s(?=\d{3}(?!\d))/gu, ''],
  [/%/gu, ' procent '],
  [/\+/gu, ' plus '],
  [/^\s*[-−–]/u, ' minus '],
];

/** `2 145 Kč` and 2025 give `inflacni-kalkulacka-2145-kc-2025.png`. */
function exportFilename(headline: string, target: number, extension = 'png'): string {
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- regular expressions are mutable
  const spelled = SPELLED.reduce((text, [pattern, by]) => text.replace(pattern, by), headline);
  const slug = `${spelled} ${String(target)}`
    .normalize('NFD')
    .replaceAll(/\p{M}/gu, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, '-')
    .replaceAll(/^-+/gu, '')
    .slice(0, LONGEST)
    .replaceAll(/-+$/gu, '');
  return `${PREFIX}-${slug}.${extension}`;
}

export { exportFilename };
