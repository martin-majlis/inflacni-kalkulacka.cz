// Average gross monthly wage of the whole national economy from ČSÚ MZDR (CSV), per year.
// The codes were checked against the published data; see docs/data-update.md.
import { parseCsv, yearValues } from './csv.ts';

/** Column → required value of the rows of the national annual aggregate. */
const AGGREGATE = {
  IndicatorType: '5958P', // Average gross wage per full-time equivalent employee (CZK)
  CZNACEMZDY: 'A-S', // All industries
  KATPMZD: '0', // All enterprise sizes
  ZJIST: '0', // Published figures for the Czech Republic (2 = workplace method)
  'ISEKTORMZDH.ISEKTOR2': '0', // All institutional sectors
  'ISEKTORMZDH.ISEKTOR5': '',
  'Uz0123vm.STAT': 'CZ',
  'Uz0123vm.REGION': '',
  'Uz0123vm.KRAJ': '',
} as const;

type Column = keyof typeof AGGREGATE | 'CasR' | 'Hodnota';

const COLUMNS = [...Object.keys(AGGREGATE), 'CasR', 'Hodnota'] as Column[];

/** Year to wage in whole CZK, as ČSÚ publishes it (the open data carry more decimals). */
function importWage(csv: string): Map<number, number> {
  const rows = parseCsv(csv, COLUMNS)
    .filter((row) =>
      Object.entries(AGGREGATE).every(([column, value]) => row[column as Column] === value),
    )
    .map((row) => ({ year: row.CasR, value: row.Hodnota }));
  const values = yearValues(rows, 'wage');
  return new Map([...values].map(([year, value]) => [year, Math.round(value)]));
}

export { importWage };
