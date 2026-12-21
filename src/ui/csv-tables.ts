/** The rows of the table of each scenario, as the page shows them (UC-09). No DOM here. */
import { weakestStatus } from '../calc/convert';
import { fmtCoef, fmtKc } from '../format/number';
import { inYearHeading } from '../texts/series';
import { AMOUNT_HEADING, NO_VALUE, STATUS_TAGS, YEAR_HEADING } from '../texts/table';
import { csvNumber } from './csv';
import { growthView } from './growth-model';
import { multiView } from './multi-model';
import { singleView } from './single-model';
import type { ViewModel } from './store';

type Table = readonly (readonly string[])[];

/** The name of the column of a status of the data. */
const STATUS_HEADING = 'Stav údajů';
const TOTAL = 'Celkem';

const statusOf = (all: Parameters<typeof weakestStatus>[0]): string =>
  STATUS_TAGS[weakestStatus(all)];

const kc = (amount: number): string => csvNumber(fmtKc(amount));

/** The change as the page shows it; `–` (no value) is an empty cell. */
const shownChange = (text: string): string => (text === NO_VALUE ? '' : csvNumber(text));

function singleTable(model: ViewModel): Table | undefined {
  const view = singleView(model);
  if (view === undefined) {
    return undefined;
  }
  const { table } = view;
  return [
    [
      YEAR_HEADING,
      `${AMOUNT_HEADING} (Kč)`,
      `${table.changeHeading} (%)`,
      `${table.cumulativeHeading} (%)`,
      STATUS_HEADING,
    ],
    ...table.rows.map((row) => [
      String(row.year),
      csvNumber(row.amount),
      shownChange(row.change),
      shownChange(row.cumulative),
      row.tag,
    ]),
  ];
}

function multiTable(model: ViewModel): Table | undefined {
  const view = multiView(model);
  if (view === undefined) {
    return undefined;
  }
  const { rows, target, file, nominalSum, realSum } = view;
  return [
    [
      YEAR_HEADING,
      'Nominálně (Kč)',
      'Koeficient',
      `${inYearHeading(file.terms, target)} (Kč)`,
      STATUS_HEADING,
    ],
    ...rows.map((row) => [
      String(row.year),
      kc(row.nominal),
      csvNumber(fmtCoef(row.k)),
      kc(row.real),
      statusOf([row.status, ...row.estimates]),
    ]),
    [TOTAL, kc(nominalSum), '', kc(realSum), statusOf(rows.flatMap((row) => row.estimates))],
  ];
}

function growthTable(model: ViewModel): Table | undefined {
  const view = growthView(model);
  if (view === undefined) {
    return undefined;
  }
  const { a, b, aInTargetPrices, bInTargetPrices } = view.result;
  const heading = `${inYearHeading(view.file.terms, view.target)} (Kč)`;
  return [
    [YEAR_HEADING, 'Zadaná částka (Kč)', heading],
    [String(a.year), kc(a.amount), kc(aInTargetPrices)],
    [String(b.year), kc(b.amount), kc(bInTargetPrices)],
  ];
}

const TABLES = { single: singleTable, multi: multiTable, growth: growthTable } as const;

export { TABLES };
export type { Table };
