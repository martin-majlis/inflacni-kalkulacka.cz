/**
 * What the section "Jak jsme to spočítali" shows (IKA-96). Built from the same `Series` and the
 * same `coefficient` as the result, so the chain cannot disagree with it. No DOM here.
 */
import type { GrowthResult } from '../calc/growth';
import type { MultiResult, MultiRow } from '../calc/multi';
import { buildSeries } from '../calc/series';
import type { Series } from '../calc/series';
import { conversionSteps } from '../calc/steps';
import type { Steps } from '../calc/steps';
import type { SeriesFile, ValueStatus } from '../data/types';
import { fmtCoef, fmtFactor, fmtKc, fmtKcDecimal, fmtPercent } from '../format/number';
import {
  coefficientFor,
  coefficientLine,
  FORECAST_NOTE,
  formulaOf,
  heading,
  levelCells,
  resultLine,
  ROUNDING_NOTE,
  sameYear,
} from '../texts/steps';
import { fmtPercentChange, SOURCE_YEAR, STATUS_TAGS, TARGET_YEAR } from '../texts/table';

interface StepsRowView {
  /** The year is the first cell, the header of the row. */
  readonly cells: readonly string[];
  /** Empty for official data. */
  readonly tag: string;
  /** Screen-reader text of the selected years, empty otherwise. */
  readonly role: string;
}

interface StepsTableView {
  readonly caption: string;
  readonly head: readonly string[];
  readonly rows: readonly StepsRowView[];
  readonly foot: readonly string[] | null;
}

/** One chain between two years with the sentences that belong to it. */
interface StepsBlock {
  readonly title: string | null;
  readonly table: StepsTableView | null;
  readonly lines: readonly string[];
}

/** A row of the "amounts by year" scenario, opened on demand. */
interface StepsItem {
  readonly summary: string;
  /** Empty for an exact value. */
  readonly tag: string;
  readonly block: () => StepsBlock;
}

interface StepsView {
  readonly intro: readonly string[];
  readonly blocks: readonly StepsBlock[];
  readonly items: readonly StepsItem[];
  readonly notes: readonly string[];
}

const roleOf = (year: number, { from, to }: Steps): string =>
  [...(year === from ? [SOURCE_YEAR] : []), ...(year === to ? [TARGET_YEAR] : [])].join(', ');

function rateRows(steps: Steps): StepsTableView['rows'] {
  const { base, years } = steps;
  // The first year is where the product starts: it has no rate of its own in the chain.
  const first: StepsRowView = {
    cells: [String(base.year), '–', '–', fmtCoef(1)],
    tag: STATUS_TAGS[base.status],
    role: roleOf(base.year, steps),
  };
  return [
    first,
    ...years.map(({ year, status, changePct, factor, level }) => ({
      cells: [
        String(year),
        fmtPercentChange(changePct),
        fmtFactor(factor),
        fmtCoef(level / base.level),
      ],
      tag: STATUS_TAGS[status],
      role: roleOf(year, steps),
    })),
  ];
}

function levelRows(steps: Steps): StepsTableView['rows'] {
  const { base, years } = steps;
  const first: StepsRowView = {
    cells: [String(base.year), ...levelCells(base.level, null)],
    tag: STATUS_TAGS[base.status],
    role: roleOf(base.year, steps),
  };
  return [
    first,
    ...years.map(({ year, status, level, changePct }) => ({
      cells: [String(year), ...levelCells(level, changePct)],
      tag: STATUS_TAGS[status],
      role: roleOf(year, steps),
    })),
  ];
}

/** The chain between two years: the table and the line with the coefficient. */
function chainBlock(file: SeriesFile, steps: Steps, title: string | null): StepsBlock {
  const { from, to, kind, base, chain } = steps;
  if (from === to) {
    return { title, table: null, lines: [sameYear(from)] };
  }
  const isRate = kind === 'rate';
  const table: StepsTableView = {
    caption: title ?? `Činitelé mezi lety ${from} a ${to}`,
    head: heading(file, kind, base.year),
    rows: isRate ? rateRows(steps) : levelRows(steps),
    foot: isRate ? ['Součin', '', '', fmtCoef(chain)] : null,
  };
  return { title, table, lines: [coefficientLine(steps)] };
}

/** The coefficient of the result, from the same series file. */
function seriesOf(file: SeriesFile): Series {
  return buildSeries(file);
}

const hasEstimate = (steps: Steps, series: Series): boolean =>
  steps.years.some(({ status }) => status !== 'final') ||
  (steps.kind === 'level' && series.status(steps.base.year) !== 'final');

function singleSteps(
  file: SeriesFile,
  { amount, from, to }: { readonly amount: number; readonly from: number; readonly to: number },
): StepsView {
  const series = seriesOf(file);
  const steps = conversionSteps(series, from, to);
  const block = chainBlock(file, steps, null);
  return {
    intro: [formulaOf(file)],
    blocks: [{ ...block, lines: [...block.lines, resultLine(amount, steps.k)] }],
    items: [],
    notes: [...(hasEstimate(steps, series) ? [FORECAST_NOTE] : []), ROUNDING_NOTE],
  };
}

interface Context {
  readonly file: SeriesFile;
  readonly series: Series;
  readonly target: number;
}

function multiItem({ file, series, target }: Context, row: MultiRow): StepsItem {
  const status: ValueStatus = row.estimates.includes('assumption')
    ? 'assumption'
    : (row.estimates[0] ?? 'final');
  return {
    summary: `${row.year}: ${fmtKc(row.nominal)} × ${coefficientFor(row.k, row.nominal)} = ${fmtKc(row.real)}`,
    tag: STATUS_TAGS[status],
    block: () => {
      const steps = conversionSteps(series, row.year, target);
      const block = chainBlock(file, steps, null);
      return { ...block, lines: [...block.lines, resultLine(row.nominal, steps.k)] };
    },
  };
}

function multiSteps(file: SeriesFile, result: MultiResult, target: number): StepsView {
  const series = seriesOf(file);
  const sum = `Součet nezaokrouhlených přepočtených částek je ${fmtKcDecimal(result.realSum)}, tedy ${fmtKc(result.realSum)}.`;
  return {
    intro: [
      formulaOf(file),
      `Každá částka se vynásobí koeficientem k(rok → ${target}) a výsledky se sečtou. Rozbalte rok, ve kterém chcete vidět celý řetěz.`,
    ],
    blocks: [],
    items: result.rows.map((row) => multiItem({ file, series, target }, row)),
    notes: [sum, ...(result.hasForecast ? [FORECAST_NOTE] : []), ROUNDING_NOTE],
  };
}

const amounts = fmtKc;

const percentLine = (label: string, formula: string, value: number | null): string =>
  `${label} = ${formula} = ${value === null ? '–' : fmtPercent(value)}`;

/** What the comparison with the wage adds to the steps (IKA-97). */
interface RaiseSteps {
  readonly wage: { readonly name: string; readonly from: number; readonly to: number } | null;
  readonly years: readonly [number, number];
}

/** The amount that keeps the purchasing power and the change of the average wage. */
function raiseBlock(
  file: SeriesFile,
  result: GrowthResult,
  { wage, years }: RaiseSteps,
): StepsBlock {
  const [from, to] = years;
  const { amount } = result.a;
  const { k } = conversionSteps(buildSeries(file), from, to);
  const lines = [`Potřebná částka v roce ${to}: ${resultLine(amount, k)}`];
  if (wage !== null) {
    const pct = (wage.to / wage.from - 1) * 100;
    lines.push(
      `${wage.name}: ${fmtKc(wage.to)} (${to}) / ${fmtKc(wage.from)} (${from}) − 1 = ${fmtPercentChange(pct)}.`,
    );
  }
  return { title: 'Srovnání s cenami a mzdou', table: null, lines };
}

function growthSteps(file: SeriesFile, result: GrowthResult, target: number): StepsView {
  const series = seriesOf(file);
  const { a, b } = result;
  const between = conversionSteps(series, a.year, b.year);
  const intoA = conversionSteps(series, a.year, target);
  const intoB = conversionSteps(series, b.year, target);
  const percents = result.hasPercent
    ? [
        percentLine(
          'Nominální změna',
          `(${amounts(b.amount)} − ${amounts(a.amount)}) / ${amounts(a.amount)}`,
          result.nominalPct,
        ),
        percentLine(
          'Reálná změna',
          `${amounts(b.amount)} / (${amounts(a.amount)} × ${coefficientFor(between.k, a.amount)}) − 1`,
          result.realPct,
        ),
      ]
    : ['Procenta se neuvádějí, protože hodnota A není kladná.'];
  const into = (steps: Steps, label: string, amount: number): StepsBlock => {
    const block = chainBlock(file, steps, `${label} do roku ${target}`);
    return { ...block, lines: [...block.lines, resultLine(amount, steps.k)] };
  };
  const shown = [between, intoA, intoB];
  return {
    intro: [
      formulaOf(file),
      `Reálná změna porovnává B s hodnotou A přepočtenou do roku ${b.year} koeficientem k(${a.year} → ${b.year}).`,
    ],
    blocks: [
      chainBlock(file, between, null),
      { title: null, table: null, lines: percents },
      into(intoA, `A (${a.year})`, a.amount),
      into(intoB, `B (${b.year})`, b.amount),
    ],
    items: [],
    notes: [
      ...(shown.some((steps) => hasEstimate(steps, series)) ? [FORECAST_NOTE] : []),
      ROUNDING_NOTE,
    ],
  };
}

export { growthSteps, raiseBlock, multiSteps, singleSteps };
export type { RaiseSteps, StepsBlock, StepsTableView, StepsView };
