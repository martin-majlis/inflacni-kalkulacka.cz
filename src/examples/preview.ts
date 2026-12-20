/** The result of an example, computed at build time with the code of the calculator. */
import { growth } from '../calc/growth';
import { convertMulti } from '../calc/multi';
import { rent } from '../calc/rent';
import { buildSeries } from '../calc/series';
import type { SeriesFile } from '../data/types';
import { fmtAmountInput, fmtDigits, fmtPercent } from '../format/number';
import { growthTexts, signed } from '../texts/growth';
import { rentTexts } from '../texts/rent';
import type { ExampleLink, MultiLink, RentLink } from './types';

const NBSP = '\u00A0';

interface Preview {
  /** What the big number is, shown before it. */
  readonly label: string;
  /** The big number of the calculator (`.result__value`). */
  readonly headline: string;
  /** The citable sentence of the calculator. */
  readonly sentence: string;
  /** The two input values exactly as in the link, with the unit. */
  readonly inputs: string;
}

type Series = Readonly<Record<string, SeriesFile | undefined>>;
interface Context {
  readonly unit: string;
  readonly target: number;
}

function fileOf(link: ExampleLink, series: Series): SeriesFile {
  const file = series[link.series];
  if (file === undefined) {
    throw new Error(`Series ${link.series} is missing in the data of the examples`);
  }
  return file;
}

const amountOf = (value: number, unit: string): string => `${fmtAmountInput(value)}${NBSP}${unit}`;

/** The sum of a `multi` link as the calculator computes it, but with the unit of the example. */
function multiPreview(link: MultiLink, { unit, target }: Context, file: SeriesFile): Preview {
  const sums = convertMulti(link.values, target, buildSeries(file));
  const first = link.values[0]?.year;
  const last = link.values.at(-1)?.year;
  const real = `${fmtDigits(sums.realSum, 1)}${NBSP}${unit}`;
  const nominal = `${fmtDigits(sums.nominalSum, 1)}${NBSP}${unit}`;
  const years = link.values
    .map(({ year, amount }) => `${year}: ${fmtAmountInput(amount)}`)
    .join('; ');
  const change = sums.diffPct === null ? '' : ` (${signed(sums.diffPct, fmtPercent)})`;
  return {
    label: `Součet za roky ${first}–${last} v cenách roku ${target}`,
    headline: real,
    sentence: `Nominální součet je ${nominal}, v cenách roku ${target} je to ${real}${change}. Jde o součet výdajů po letech, ne o změnu mezi dvěma roky.`,
    inputs: `${years} (${unit})`,
  };
}

/** The raise of a rent as the calculator computes it (IKA-98). */
function rentPreview(link: RentLink, { target }: Context, file: SeriesFile): Preview {
  const { amount, year } = link;
  const texts = rentTexts(rent({ amount, from: year, to: target }, buildSeries(file)));
  return {
    label: texts.label,
    headline: texts.headline,
    sentence: texts.sentence,
    inputs: `${year}: ${amountOf(amount, 'Kč/měsíc')}`,
  };
}

/** `series` are the files of the data version of the links, by id. */
function previewOf(link: ExampleLink, context: Context, series: Series): Preview {
  const file = fileOf(link, series);
  const { unit, target } = context;
  if (link.mode === 'rent') {
    return rentPreview(link, context, file);
  }
  if (link.mode === 'multi') {
    return multiPreview(link, context, file);
  }
  const [a, b] = link.values;
  const { headline, sentence } = growthTexts(
    growth({ a, b, target }, buildSeries(file)),
    target,
    file,
  );
  const inputs = link.values
    .map(({ year, amount }) => `${year}: ${amountOf(amount, unit)}`)
    .join(' → ');
  return { label: 'Výsledek v kalkulačce', headline, sentence, inputs };
}

export { previewOf };
