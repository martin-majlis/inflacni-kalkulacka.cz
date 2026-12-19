/**
 * Czech texts of "Stačilo zvýšení?" (IKA-97): the amount that keeps the purchasing power and the
 * comparison with the average wage. Plain words, no advice. Pure functions.
 */
import type { GrowthResult } from '../calc/growth';
import type { RaiseResult } from '../calc/raise';
import { fmtKc, fmtPercent } from '../format/number';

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

type Way = 'up' | 'down' | 'none';

/** Which way a change of this many percent reads once it is rounded for display. */
function wayOf(value: number): Way {
  if (fmtPercent(value) === fmtPercent(0)) {
    return 'none';
  }
  return value > 0 ? 'up' : 'down';
}

/** "vzrostla o 42,9 %", "klesla o 0,1 %" or "se prakticky nezměnila": the size has no sign. */
function clause(value: number): string {
  const way = wayOf(value);
  if (way === 'none') {
    return 'se prakticky nezměnila';
  }
  return `${way === 'up' ? 'vzrostla' : 'klesla'} o ${fmtPercent(Math.abs(value))}`;
}

const SUBJECT = 'Vaše hodnota';
const WAGE = 'průměrná mzda';
const WORDS = { up: 'vzrostla', down: 'klesla', none: 'se prakticky nezměnila' } as const;

/** Both went the same way: how the sizes of the two changes compare. */
function sameWay(way: 'up' | 'down', own: number, wage: number): string {
  if (fmtPercent(own) === fmtPercent(wage)) {
    return way === 'up'
      ? `${SUBJECT} rostla stejně rychle jako ${WAGE}.`
      : `${SUBJECT} klesla stejně jako ${WAGE}.`;
  }
  const bigger = Math.abs(own) > Math.abs(wage);
  if (way === 'up') {
    return `${SUBJECT} rostla ${bigger ? 'rychleji' : 'pomaleji'} než ${WAGE}.`;
  }
  return `${SUBJECT} klesla ${bigger ? 'více' : 'méně'} než ${WAGE}.`;
}

/** The own change against the one of the average wage, for every pair of directions. */
function compared(own: number, wage: number): string {
  const [ownWay, wageWay] = [wayOf(own), wayOf(wage)];
  if (ownWay === 'none' && wageWay === 'none') {
    return `${SUBJECT} i ${WAGE} se prakticky nezměnily.`;
  }
  if (ownWay === wageWay && ownWay !== 'none') {
    return sameWay(ownWay, own, wage);
  }
  return `${SUBJECT} ${WORDS[ownWay]}, zatímco ${WAGE} ${WORDS[wageWay]}.`;
}

/** How much more or less than the earlier value the same purchasing power takes. */
function neededChange(extraPct: number): string {
  const way = wayOf(extraPct);
  if (way === 'none') {
    return 'tedy prakticky stejně';
  }
  return `tedy o ${fmtPercent(Math.abs(extraPct))} ${way === 'up' ? 'víc' : 'méně'}`;
}

/** The average wage between the years, with the way it went in words. */
function wageSentence(name: string, { from, to, pct }: NonNullable<RaiseResult['wage']>): string {
  const span = `z ${fmtKc(from)} na ${fmtKc(to)}`;
  if (wayOf(pct) === 'none') {
    return `${name} se ve stejném období prakticky nezměnila (${span}).`;
  }
  const way = wayOf(pct) === 'up' ? 'vzrostla' : 'klesla';
  return `${name} ${way} ve stejném období ${span}, tedy o ${fmtPercent(Math.abs(pct))}.`;
}

function raiseTexts(
  result: GrowthResult,
  raised: RaiseResult,
  { estimate, wageName }: { readonly estimate: boolean; readonly wageName: string },
): RaiseTexts {
  const { a, b, nominalPct } = result;
  const { neededAmount, neededExtraPct, shortfall, wage } = raised;
  const hedge = estimate ? ' (podle odhadu inflace)' : '';
  const needed = `Aby si ${fmtKc(a.amount)} z roku ${a.year} udrželo kupní sílu, bylo by v roce ${b.year} potřeba ${fmtKc(neededAmount)}${hedge}, ${neededChange(neededExtraPct)}. Máte ${fmtKc(b.amount)}. ${difference(shortfall)}`;
  const wageLine = wage === null ? null : wageSentence(wageName, wage);
  const lower = `${wageName.charAt(0).toLowerCase()}${wageName.slice(1)}`;
  const years = `${a.year}–${b.year}`;
  const both =
    wage === null || nominalPct === null
      ? ''
      : `; v letech ${years} zadaná částka ${clause(nominalPct)} a ${lower} ${clause(wage.pct)}`;
  return {
    heading: wage === null ? 'Srovnání s cenami' : 'Srovnání s cenami a průměrnou mzdou',
    neededLine: needed,
    wageLine,
    compareLine: wage === null || nominalPct === null ? null : compared(nominalPct, wage.pct),
    caveat: wage === null ? CAVEAT_PRICES : `${CAVEAT_PRICES} ${CAVEAT_WAGE}`,
    summary: `Pro zachování kupní síly bylo potřeba ${fmtKc(neededAmount)}${both}.`,
  };
}

export { raiseTexts };
export type { RaiseTexts };
