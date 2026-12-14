import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';

const OLD_ID = '2026-12-15';
const NEW_ID = '2027-03-10';

const version = (id: string): Manifest['versions'][number] => ({
  id,
  published: id,
  series: ['cpi'],
  note: '',
});

const MANIFEST: Manifest = { schema: 1, versions: [version(OLD_ID), version(NEW_ID)] };

const CPI: SeriesFile = {
  schema: 1,
  id: 'cpi',
  name: 'Inflace',
  short_name: 'CPI',
  kind: 'rate',
  unit: '%',
  period: 'year',
  source: { institution: 'ČSÚ', title: 'Inflace', retrieved: OLD_ID },
  first_year: 2000,
  last_final_year: 2002,
  max_year: 2003,
  notes: [],
  values: { '2000': { v: 4 }, '2001': { v: 10 }, '2002': { v: 10 }, '2003': { v: 2 } },
};

const fakeLoader: ReturnType<typeof createDataLoader> = {
  manifest: () => Promise.resolve(MANIFEST),
  series: (versionId) =>
    Promise.resolve({ found: true, series: CPI, earliestVersionId: versionId }),
};

/** The newer version revises 2002, so that results of the two versions differ. */
const revisedLoader: ReturnType<typeof createDataLoader> = {
  manifest: () => Promise.resolve(MANIFEST),
  series: (versionId) =>
    Promise.resolve({
      found: true,
      series: versionId === OLD_ID ? CPI : { ...CPI, values: { ...CPI.values, '2002': { v: 20 } } },
      earliestVersionId: OLD_ID,
    }),
};

const years = Array.from({ length: 11 }, (_, index) => String(2000 + index));

/** CPI 2000-2010, long enough for the targets of old links (5 years before or after `year`). */
const longLoader: ReturnType<typeof createDataLoader> = {
  manifest: () => Promise.resolve(MANIFEST),
  series: (versionId) =>
    Promise.resolve({
      found: true,
      series: {
        ...CPI,
        last_final_year: 2009,
        max_year: 2010,
        values: Object.fromEntries(years.map((year) => [year, { v: 2 }])),
      },
      earliestVersionId: versionId,
    }),
};

export { CPI, NEW_ID, OLD_ID, fakeLoader, longLoader, revisedLoader };
