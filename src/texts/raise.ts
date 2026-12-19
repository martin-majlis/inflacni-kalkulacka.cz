/**
 * Czech texts of "Stačilo zvýšení?" (IKA-97): the amount that keeps the purchasing power and the
 * comparison with the average wage. Plain words, no advice. Pure functions.
 */
import type { GrowthResult } from '../calc/growth';
import type { RaiseResult } from '../calc/raise';
import { fmtKc, fmtPercent } from '../format/number';
import { signed } from './growth';

interface RaiseTexts {
  readonly heading: string;
  /** What the value would have to be, and how the real one compares. */
  readonly neededLine: string;
  /** The average wage over the same years; null without data for both. */
  readonly wageLine: string | null;
  /** Who is compared with whom; null when the wage is not. */
  readonly compareLine: string | null;
  /** What the average does not say. */
  readonly caveat: string;
  /** One sentence for the citation and the picture. */
  readonly summary: string;
}

const CAVEAT_PRICES =
  'Průměrná inflace není vaše osobní inflace: je to průměr za celý koš zboží a služeb.';
const CAVEAT_WAGE =
  'Průměrná mzda je hrubá mzda v celém hospodářství. Není to medián ani čistá mzda a vysoké příjmy ji zvedají.';

/** "o 1 520 Kč méně" / "o 1 520 Kč více", or that it is the same. */
function difference(shortfall: number): string {
  if (fmtKc(shortfall) === fmtKc(0)) {
    return 'To je prakticky stejná částka.';
  }
  return `To je o ${fmtKc(Math.abs(shortfall))} ${shortfall > 0 ? 'méně' : 'více'}.`;
}

/** The own change against the one of the average wage. */
function compared(own: number, wage: number): string {
  if (fmtPercent(own) === fmtPercent(wage)) {
    return 'Vaše hodnota rostla stejně rychle jako průměrná mzda.';
  }
  return `Vaše hodnota rostla ${own > wage ? 'rychleji' : 'pomaleji'} než průměrná mzda.`;
}

function raiseTexts(
  result: GrowthResult,
  raised: RaiseResult,
  { estimate, wageName }: { readonly estimate: boolean; readonly wageName: string },
): RaiseTexts {
  const { a, b, nominalPct } = result;
  const { neededAmount, neededExtraPct, shortfall, wage } = raised;
  const hedge = estimate ? ' (podle odhadu inflace)' : '';
  const needed = `Aby si ${fmtKc(a.amount)} z roku ${a.year} udrželo kupní sílu, bylo by v roce ${b.year} potřeba ${fmtKc(neededAmount)}${hedge}, tedy o ${fmtPercent(neededExtraPct)} víc. Máte ${fmtKc(b.amount)}. ${difference(shortfall)}`;
  const own = nominalPct ?? 0;
  const wageLine =
    wage === null
      ? null
      : `${wageName} vzrostla ve stejném období z ${fmtKc(wage.from)} na ${fmtKc(wage.to)}, tedy o ${fmtPercent(wage.pct)}.`;
  const summary = [
    `Pro zachování kupní síly bylo potřeba ${fmtKc(neededAmount)}`,
    wage === null
      ? ''
      : `; ${wageName.charAt(0).toLowerCase()}${wageName.slice(1)} vzrostla o ${fmtPercent(wage.pct)} (hodnota nominálně ${signed(own, fmtPercent)})`,
  ].join('');
  return {
    heading: wage === null ? 'Srovnání s cenami' : 'Srovnání s cenami a průměrnou mzdou',
    neededLine: needed,
    wageLine,
    compareLine: wage === null || nominalPct === null ? null : compared(nominalPct, wage.pct),
    caveat: wage === null ? CAVEAT_PRICES : `${CAVEAT_PRICES} ${CAVEAT_WAGE}`,
    summary: `${summary}.`,
  };
}

export { raiseTexts };
export type { RaiseTexts };
