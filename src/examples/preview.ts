/** The result of an example, computed at build time with the code of the calculator. */
import { growth } from '../calc/growth';
import { buildSeries } from '../calc/series';
import type { SeriesFile } from '../data/types';
import { fmtAmountInput } from '../format/number';
import { growthTexts } from '../texts/growth';
import type { ExampleLink } from './types';

const NBSP = '\u00A0';

interface Preview {
  /** The big number of the calculator (`.result__value`). */
  readonly headline: string;
  /** The citable sentence of the calculator. */
  readonly sentence: string;
  /** The two input values exactly as in the link, with the unit. */
  readonly inputs: string;
}

/** `series` are the files of the data version of the links, by id. */
function previewOf(
  link: ExampleLink,
  { unit, target }: { readonly unit: string; readonly target: number },
  series: Readonly<Record<string, SeriesFile | undefined>>,
): Preview {
  const file = series[link.series];
  if (file === undefined) {
    throw new Error(`Series ${link.series} is missing in the data of the examples`);
  }
  const [a, b] = link.values;
  const result = growth({ a, b, target }, buildSeries(file));
  const { headline, sentence } = growthTexts(result, target, file);
  const inputs = link.values
    .map(({ year, amount }) => `${year}: ${fmtAmountInput(amount)}${NBSP}${unit}`)
    .join(' → ');
  return { headline, sentence, inputs };
}

export { previewOf };
