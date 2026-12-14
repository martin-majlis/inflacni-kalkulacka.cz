/** Czech texts of the charts (title, legend, labels, tooltip). Pure functions. */
import type { YearRow } from '../calc/convert';
import type { SeriesFile, ValueStatus } from '../data/types';
import { fmtKc, fmtPercent, fmtPercentShort, fmtShort } from '../format/number';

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

const pointTitle = ({ year, status }: YearRow): string => `Rok ${year}${STATUS_NAMES[status]}`;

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

export {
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
