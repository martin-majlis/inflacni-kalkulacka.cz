/** Shared parts of the budget examples (docs/budget-examples-research.md, IKA-128). */
import { szu } from './sources';
import type { ExampleSource, MultiLink, Point } from './types';

type Table = readonly (readonly [number, number])[];

/** One billion crowns: the tables hold billions, the links whole crowns. */
const BILLION = 1e9;

/** Billions with two decimals to whole crowns, exactly (multiples of 10 million Kč). */
const toCrowns = (billions: number): number => Math.round(billions * 100) * (BILLION / 100);

/** The amounts of the years from `from` to `to` of a table, as the points of a link. */
function points(table: Table, from: number, to: number): Point[] {
  return table
    .filter(([year]) => year >= from && year <= to)
    .map(([year, amount]) => ({ year, amount: toCrowns(amount) }));
}

/** The pair of the first and the last year of a table range, for a `mode=growth` link. */
function pair(table: Table, from: number, to: number): readonly [Point, Point] {
  const [a, b] = [points(table, from, from)[0], points(table, to, to)[0]];
  if (a === undefined || b === undefined) {
    throw new Error(`The table has no values for ${from} and ${to}`);
  }
  return [a, b];
}

/** The link with the whole table: the sum of the yearly amounts, not a change. */
function sumLink(
  table: Table,
  range: readonly [number, number],
  texts: Pick<MultiLink, 'id' | 'label' | 'title' | 'desc'>,
): MultiLink {
  return { ...texts, mode: 'multi', series: 'cpi', values: points(table, ...range) };
}

/** What is derived in the figures of the state final account: tis. Kč in the PDF, bn Kč here. */
const SZU_DERIVED =
  'Hodnota v miliardách korun je údaj z PDF v tisících korun dělený milionem a zaokrouhlený na 10 milionů Kč (dvě desetinná místa), což spočítal autor stránky.';

/** The statement shown with every figure of 2025: the final account is not approved yet. */
const DRAFT_2025 =
  'Údaje za rok 2025 jsou z vládního návrhu Státního závěrečného účtu (30. 4. 2026). Stránka MF ČR jej k 19. 12. 2026 stále označuje jako „Vládní návrh“; schválené číslo se může lišit.';

/** The tables are in billions of crowns; the links carry the same amounts in whole crowns. */
const UNIT_NOTE =
  'Údaje jsou ve zdrojích v miliardách korun (mld. Kč); v odkazech jsou přepočtené na celé koruny (například 158,96 mld. Kč je 158 960 000 000 Kč), proto je kalkulačka zobrazuje v Kč.';

/** The state budget by chapter: the files of the final accounts of 2010 to 2025 (Sešit G). */
const SZU_SOURCES: readonly ExampleSource[] = [
  szu(
    'Státní závěrečný účet 2010 až 2025, Sešit G – Tabulková část (soubory po letech na stránkách jednotlivých roků; adresa mfcr.cz přesměrovává kódem 308 na mf.gov.cz)',
  ),
  szu(
    'Státní závěrečný účet 2025, vládní návrh (stránka stále označená „Vládní návrh“)',
    '/2025/vladni-navrh-statniho-zaverecneho-uctu-ceske-repub-63848',
  ),
];

export { DRAFT_2025, SZU_DERIVED, SZU_SOURCES, UNIT_NOTE, pair, sumLink };
export type { Table };
