/**
 * Czech texts of the choice of the series and of what depends on its meaning outside the result
 * sentences (UC-07): "v cenách" belongs to `prices` only. Pure functions.
 */
import type { SeriesFile, Terms } from '../data/types';

const PICKER_LABEL = 'Přepočítat podle';
/** For a series that the data version of a link does not have, so its file cannot name it. */
const SERIES_NAMES: Readonly<Record<string, string>> = {
  cpi: 'Index spotřebitelských cen (inflace)',
  wage: 'Průměrná hrubá měsíční mzda',
};

const PRICES_LEGEND = 'Podle cen (inflace)';

const isPrices = (terms: Terms | undefined): boolean => terms !== 'level_growth';

/** `v cenách roku 2025`, `při úrovni roku 2025`. */
const inYear = (terms: Terms | undefined, year: number): string =>
  `${isPrices(terms) ? 'v cenách' : 'při úrovni'} roku ${String(year)}`;

/** `inYear` as a heading. */
function inYearHeading(terms: Terms | undefined, year: number): string {
  const text = inYear(terms, year);
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}

/** Label of the select of the target year. */
const targetFieldLabel = (terms?: Terms): string =>
  isPrices(terms) ? 'V cenách roku' : 'Při úrovni roku';

/** Legend of the chosen series where CPI is drawn beside it. */
const seriesLegend = (name: string): string => `Podle řady: ${name}`;

const czechDay = (iso: string): string => iso.split('-').map(Number).toReversed().join('. ');

/** AC-07.1: what the chosen series is (its name is the option of the select). */
function seriesInfo({ source, unit, first_year, last_final_year, max_year }: SeriesFile): string {
  const estimated =
    max_year > last_final_year ? ` (od roku ${String(last_final_year + 1)} odhad)` : '';
  return [
    `Zdroj: ${source.institution}, ${source.title}`,
    `Jednotka: ${unit}`,
    `Dostupné roky: ${String(first_year)}–${String(max_year)}${estimated}`,
    `Aktualizováno: ${czechDay(source.retrieved)}`,
  ].join(' · ');
}

export {
  inYear,
  inYearHeading,
  PICKER_LABEL,
  PRICES_LEGEND,
  SERIES_NAMES,
  seriesInfo,
  seriesLegend,
  targetFieldLabel,
};
