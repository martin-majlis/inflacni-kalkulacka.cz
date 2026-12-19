/** Names of the datasets as the publisher gives them, kept apart from the label of the series. */
import type { SeriesFile } from '../data/types';

/** Official titles of the open datasets of ČSÚ (data.csu.gov.cz). */
const OFFICIAL_NAMES: Readonly<Record<string, string>> = {
  CEN0101H: 'Míra inflace',
  MZDR: 'Průměrný evidenční počet zaměstnanců a průměrné hrubé měsíční mzdy z čtvrtletního zjišťování',
};

/**
 * The first year of the open dataset where it is later than the first year of the series: the
 * years 1993-1996 of inflation were carried over from the old calculator.
 */
const OPEN_DATA_FROM: Readonly<Record<string, number>> = { CEN0101H: 1997 };

/** The official title of the dataset, or the title kept in the data. */
function datasetName({ source }: SeriesFile): string {
  return (
    (source.dataset === undefined ? undefined : OFFICIAL_NAMES[source.dataset]) ?? source.title
  );
}

/** The first year that ČSÚ itself publishes in the dataset. */
function openDataFrom({ source, first_year: first }: SeriesFile): number {
  const year = source.dataset === undefined ? undefined : OPEN_DATA_FROM[source.dataset];
  return Math.max(first, year ?? first);
}

export { datasetName, openDataFrom };
