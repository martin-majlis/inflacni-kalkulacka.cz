import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildSeries } from '../../src/calc/series';
import type { SeriesFile } from '../../src/data/types';
import { V0_ID } from './v0';

const parsed: unknown = JSON.parse(
  await readFile(
    join(import.meta.dirname, '..', '..', 'public', 'data', V0_ID, 'cpi.json'),
    'utf8',
  ),
);
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
const cpiFile = parsed as SeriesFile;

/** The V0 cpi series. */
const cpi = buildSeries(cpiFile);

/** Synthetic level series (use cases TEST-W): W(2000) = 10 000, W(2025) = 40 000, linear in between. */
const wageFile: SeriesFile = {
  ...cpiFile,
  id: 'wage',
  kind: 'level',
  first_year: 2000,
  last_final_year: 2025,
  max_year: 2025,
  values: Object.fromEntries(
    Array.from({ length: 26 }, (_, i): [string, { v: number }] => [
      String(2000 + i),
      { v: 10_000 + i * 1200 },
    ]),
  ),
};

const wage = buildSeries(wageFile);

/** PHP round(): half away from zero. */
function phpRound(x: number): number {
  return Math.sign(x) * Math.round(Math.abs(x));
}

export { cpi, cpiFile, phpRound, wage, wageFile };
