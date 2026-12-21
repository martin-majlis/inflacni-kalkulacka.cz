/** Czech texts of the charts (title, legend, labels, tooltip). Pure functions. */
import type { YearRow } from '../calc/convert';
import type { SeriesFile, Terms, ValueStatus } from '../data/types';
import { fmtKc, fmtPercent, fmtPercentShort, fmtShort } from '../format/number';
import { inYear, inYearHeading, PRICES_LEGEND } from './series';

const CHART_TITLE = 'Vývoj hodnoty částky v čase';
const SERIES_LEGEND = 'Odpovídající částka';
const CHART_FAILED = 'Graf se nepodařilo načíst, výsledek nahoře platí.';

const STATUS_NAMES: Readonly<Record<ValueStatus, string>> = {
  final: '',
  forecast: ' – prognóza',
  assumption: ' – předpoklad',
};

const nominalLegend = (amount: number): string => `Zadaná částka ${fmtKc(amount)}`;

/** Legend of the dashed part, e.g. `Čárkovaně: prognóza a předpoklad 2 %`; null without one. */
function estimateLegend({ kind, values }: Pick<SeriesFile, 'kind' | 'values'>): string | null {
  const all = Object.values(values);
  const parts: string[] = [];
  if (all.some((value) => value.status === 'forecast')) {
    parts.push('prognóza');
  }
  const assumed = all.find((value) => value.status === 'assumption');
  if (assumed !== undefined) {
    // Only a `rate` series states the assumption as its yearly rate.
    parts.push(kind === 'rate' ? `předpoklad ${fmtPercentShort(assumed.v)}` : 'předpoklad');
  }
  return parts.length === 0 ? null : `Čárkovaně: ${parts.join(' a ')}`;
}

interface SummaryWords {
  readonly amount: number;
  readonly from: number;
  readonly firstYear: number;
  readonly lastYear: number;
}

/** Visible description of what the chart plots. */
function chartSummary({ amount, from, firstYear, lastYear }: SummaryWords): string {
  return `Graf ukazuje, kolik korun v letech ${firstYear}–${lastYear} odpovídá částce ${fmtKc(amount)} z roku ${from}. Vodorovná čára je zadaná částka. Klepnutím nebo kliknutím na rok v grafu ho nastavíte jako cílový.`;
}

const pointLabel = (year: number, amount: number): string => `${year}: ${fmtShort(amount)}`;

const pointTitle = ({ year, status }: Pick<YearRow, 'year' | 'status'>): string =>
  `Rok ${year}${STATUS_NAMES[status]}`;

/** Lines of the tooltip: the amount and the change of the year. */
function pointDetails(
  { amount, inflationPct }: YearRow,
  terms: SeriesFile['terms'],
): readonly string[] {
  const lines = [`Částka: ${fmtKc(amount)}`];
  if (inflationPct !== null) {
    const name = terms === 'level_growth' ? 'Změna' : 'Inflace';
    lines.push(`${name} v roce: ${fmtPercent(inflationPct)}`);
  }
  return lines;
}

const MULTI_CHART_TITLE = 'Částky po letech';
const NOMINAL_BARS_LEGEND = 'Nominální částka';

const realBarsLegend = (target: number, terms?: Terms): string => inYearHeading(terms, target);

/** Line of a tooltip with the number by consumer prices. */
const pricesDetail = (amount: number, estimated: boolean): string =>
  `${PRICES_LEGEND}: ${fmtKc(amount)}${estimated ? ' (odhad)' : ''}`;

/** Added to the description of a chart with the second series. */
const PRICES_SUMMARY = 'Pro srovnání je zobrazen i přepočet podle cen (inflace).';

const targetLegend = (target: number): string => `Svislá čára: cílový rok ${target}`;

const targetLabel = (target: number): string => `cíl ${target}`;

/** Legend of the hatched (converted) bars, e.g. `Šrafovaně: prognóza`; null when no year is estimated. */
function estimateBarsLegend(statuses: readonly ValueStatus[]): string | null {
  const parts: string[] = [];
  if (statuses.includes('forecast')) {
    parts.push('prognóza');
  }
  if (statuses.includes('assumption')) {
    parts.push('předpoklad');
  }
  return parts.length === 0 ? null : `Šrafovaně: ${parts.join(' a ')}`;
}

interface MultiSummaryWords {
  readonly first: number;
  readonly last: number;
  readonly target: number;
  /** The conversion depends on a forecast or an assumption. */
  readonly estimate: boolean;
  readonly terms?: Terms;
}

/** Visible description of what the bar chart plots. */
function multiChartSummary(words: MultiSummaryWords): string {
  const { first, last, target, estimate, terms } = words;
  const period = first === last ? `za rok ${first}` : `pro roky ${first}–${last}`;
  const text = `Graf ukazuje ${period} zadanou částku a její hodnotu ${inYear(terms, target)}. Roky bez částky jsou prázdné.`;
  return estimate
    ? `${text} Přepočet závisí na neoficiálních datech, přepočtené hodnoty jsou jen odhad.`
    : text;
}

/** Lines of the tooltip of one year. */
function barDetails(
  { nominal, real }: { readonly nominal: number; readonly real: number },
  target: number,
  { estimated, terms }: { readonly estimated: boolean; readonly terms?: Terms | undefined },
): readonly string[] {
  const mark = estimated ? ' (odhad)' : '';
  return [`Nominálně: ${fmtKc(nominal)}`, `${inYearHeading(terms, target)}: ${fmtKc(real)}${mark}`];
}

const GROWTH_CHART_TITLE = 'Srovnání ve stejných cenách';

const growthChartTitle = (terms?: Terms): string =>
  terms === 'level_growth' ? 'Srovnání na stejné úrovni' : GROWTH_CHART_TITLE;

/** Lines of the axis label under one bar of UC-04. */
const growthBarLabel = (year: number, target: number, terms?: Terms): readonly string[] =>
  year === target
    ? [String(year)]
    : [String(year), terms === 'level_growth' ? 'na úrovni' : 'v cenách', `roku ${target}`];

interface ChangeWords {
  readonly terms: SeriesFile['terms'];
  /** Crowns, when there is no percentage. */
  readonly text: string | null;
  readonly percent: number | null;
  readonly estimate: boolean;
}

/** The label of the real change above the two bars, e.g. `Reálná změna: −1,4 %`. */
function growthChangeLabel({ terms, text, percent, estimate }: ChangeWords): string {
  const name = terms === 'level_growth' ? 'Po úpravě' : 'Reálná změna';
  let value = text ?? '';
  if (percent !== null) {
    const formatted = fmtPercent(percent);
    value = percent > 0 && formatted !== fmtPercent(0) ? `+${formatted}` : formatted;
  } else if (!value.startsWith('\u2212') && value !== fmtKc(0)) {
    value = `+${value}`;
  }
  return `${name}: ${value}${estimate ? ' (odhad)' : ''}`;
}

/** Visible description of what the two bars show. */
function growthChartSummary({
  target,
  estimate,
  terms,
}: {
  readonly target: number;
  readonly estimate: boolean;
  readonly terms?: Terms;
}): string {
  const to = terms === 'level_growth' ? 'úroveň' : 'ceny';
  const text = `Graf ukazuje obě částky přepočtené na ${to} roku ${target}, takže je lze přímo porovnat.`;
  return estimate
    ? `${text} Přepočet závisí na neoficiálních datech, přepočtené hodnoty jsou jen odhad.`
    : text;
}

/** Lines of the tooltip of one bar of UC-04. */
function growthBarDetails(
  values: { readonly nominal: number; readonly real: number },
  target: number,
  marks: { readonly estimated: boolean; readonly terms?: Terms | undefined },
): readonly string[] {
  return barDetails(values, target, marks);
}

const EXPORT_BUTTON = 'Stáhnout graf (PNG)';
const EXPORT_DONE = 'Obrázek grafu stažen.';
const EXPORT_FAILED = 'Obrázek se nepodařilo vytvořit.';
const CSV_BUTTON = 'Stáhnout data (CSV)';
const CSV_DONE = 'Data stažena.';
const CSV_FAILED = 'Data se nepodařilo vytvořit.';
/** Under the picture: where the numbers come from and what the address shows. */
const exportData = (version: string, published: string): string =>
  `Data: verze ${version}, vydána ${published}`;

export {
  CSV_BUTTON,
  CSV_DONE,
  CSV_FAILED,
  EXPORT_BUTTON,
  EXPORT_DONE,
  EXPORT_FAILED,
  exportData,
  GROWTH_CHART_TITLE,
  growthChartTitle,
  pricesDetail,
  PRICES_SUMMARY,
  growthBarDetails,
  growthBarLabel,
  growthChangeLabel,
  growthChartSummary,
  barDetails,
  estimateBarsLegend,
  MULTI_CHART_TITLE,
  multiChartSummary,
  NOMINAL_BARS_LEGEND,
  realBarsLegend,
  targetLabel,
  targetLegend,
  CHART_FAILED,
  CHART_TITLE,
  chartSummary,
  estimateLegend,
  nominalLegend,
  pointDetails,
  pointLabel,
  pointTitle,
  SERIES_LEGEND,
};
