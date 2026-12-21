/** The text of a CSV file for the Czech Excel (UC-09). */
import { describe, expect, it } from 'vitest';
import { csvFile, csvNumber } from '../../src/ui/csv';

describe('csvNumber', () => {
  it.each([
    ['2 145 Kč', '2145'],
    ['−3,2 %', '-3,2'],
    ['+2,4 %', '2,4'],
    ['1,234', '1,234'],
  ])('writes %s as %s', (shown, number) => {
    expect(csvNumber(shown)).toBe(number);
  });
});

describe('csvFile', () => {
  it('starts with a BOM, separates by semicolons and ends rows with CRLF', () => {
    expect(
      csvFile([
        ['Rok', 'Částka'],
        ['2000', '1000,5'],
      ]),
    ).toBe('\uFEFFRok;Částka\r\n2000;1000,5\r\n');
  });

  it('quotes a cell with a quote, a semicolon or a line break', () => {
    expect(csvFile([['a;b', 'say "hi"', 'x\ny']])).toBe('\uFEFF"a;b";"say ""hi""";"x\ny"\r\n');
  });

  it.each(['=1+1', '+1', '-1+2', '@SUM(A1)', '\t=1', '=HYPERLINK("x")'])(
    'does not leave %j to be taken for a formula',
    (text) => {
      const [cell = ''] = csvFile([[text]])
        .slice(1)
        .trimEnd()
        .split(';');

      expect(cell.replace(/^"/u, '')).toMatch(/^'/u);
    },
  );

  it('leaves a number with a minus as it is', () => {
    expect(csvFile([['-3,2', '5']])).toBe('\uFEFF-3,2;5\r\n');
  });
});
