/** Czech texts of the table of all years of the "one amount" scenario (UC-01). Pure functions. */
import type { SeriesFile, ValueStatus } from '../data/types';
import { fmtKc, fmtPercent } from '../format/number';

const TABLE_HINT = 'Kliknutím na rok ho nastavíte jako cílový.';
const YEAR_HEADING = 'Rok';
const AMOUNT_HEADING = 'Částka';
const SHOW_ALL = 'Zobrazit vše';
const SHOW_LESS = 'Zobrazit méně';
const SOURCE_YEAR = 'výchozí rok';
const TARGET_YEAR = 'cílový rok';
/** Shown where there is no value (the first year of a series has no change). */
const NO_VALUE = '–';

/** Label of a row that is not official data (use-cases 4.4); empty for final years. */
const STATUS_TAGS: Readonly<Record<ValueStatus, string>> = {
  final: '',
  forecast: 'prognóza',
  assumption: 'odhad',
};

const tableCaption = (amount: number, from: number): string =>
  `${fmtKc(amount)} z roku ${from} v jednotlivých letech`;

const changeHeading = (terms: SeriesFile['terms']): string =>
  terms === 'level_growth' ? 'Změna v roce' : 'Inflace v roce';

const cumulativeHeading = (from: number): string => `Změna od ${from}`;

/** `+2,4 %`, `−3,2 %`, `0,0 %`. */
function fmtPercentChange(value: number): string {
  const text = fmtPercent(value);
  return value > 0 && text !== fmtPercent(0) ? `+${text}` : text;
}

export {
  AMOUNT_HEADING,
  changeHeading,
  cumulativeHeading,
  fmtPercentChange,
  NO_VALUE,
  SHOW_ALL,
  SHOW_LESS,
  SOURCE_YEAR,
  STATUS_TAGS,
  TABLE_HINT,
  tableCaption,
  TARGET_YEAR,
  YEAR_HEADING,
};
