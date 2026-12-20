/**
 * Czech texts of "Nájem a inflační doložka" (IKA-98): the result, the sentence for a letter to the
 * tenant and the notes. A calculation aid, not legal advice: one clearly described variant and a
 * warning that the contract may say something else. The numbers come from the calculation. Pure.
 */
import type { RentResult } from '../calc/rent';
import { fmtKc, fmtPercent } from '../format/number';
import { plural } from '../format/plural';

/** Said next to every result. */
const CHECK_CONTRACT = 'Ověřte znění své smlouvy (jiný ukazatel, strop, měsíc).';

const NOT_ADVICE =
  'Výpočet je pomůcka, ne právní porada. Smlouva může počítat jinak, například s jiným ukazatelem, s horním limitem zvýšení, se zaokrouhlením nebo s jiným měsícem úpravy.';

/** The one variant that is calculated, in plain words. */
const VARIANT =
  'Počítá se jedna varianta: nájemné se v každém roce zvýší o průměrnou roční míru inflace za předchozí rok, jak ji zveřejňuje ČSÚ (ne o prosincovou meziroční inflaci). Použijí se jen konečná data, prognózu ani odhad nepoužíváme. Nájemné každého roku se zaokrouhlí na celé koruny a další rok na něm staví.';

const METHODOLOGY_LABEL = 'Průměrná roční a prosincová inflace v Metodice';
/** Relative, so that it stays inside the alias /beta/. */
const METHODOLOGY_URL = './metodika/#prumerna-a-prosincova-inflace';

interface RentTexts {
  /** The rent after the last raise. */
  readonly headline: string;
  /** Heading of the card. */
  readonly label: string;
  readonly sentence: string;
  /** For a letter: the sentence with the rates used (the citation adds the source and the version). */
  readonly letter: string;
  /** What is calculated, shown under "Co to znamená". */
  readonly explanation: string;
}

const raises = (count: number): string =>
  `${String(count)} ${plural(count, ['úpravě', 'úpravách', 'úpravách'])}`;

/** "za rok 2025 (2,5 %)" or "za roky 2022 (15,1 %), 2023 (10,7 %)". */
function ratesUsed({ steps }: RentResult): string {
  const list = steps.map(({ rateYear, ratePct }) => `${String(rateYear)} (${fmtPercent(ratePct)})`);
  return `za ${plural(steps.length, ['rok', 'roky', 'roky'])} ${list.join(', ')}`;
}

function increase({ totalIncrease, totalPct }: RentResult): string {
  if (totalIncrease === 0) {
    return 'tedy beze změny';
  }
  const size = fmtKc(Math.abs(totalIncrease));
  const change = totalIncrease > 0 ? `o ${size} více` : `o ${size} méně`;
  return `tedy ${change} (${fmtPercent(totalPct)})`;
}

function rentTexts(result: RentResult): RentTexts {
  const { amount, from, to, final, steps } = result;
  const own = `Nájemné ${fmtKc(amount)} naposledy upravené v roce ${String(from)} bude po ${raises(steps.length)} podle inflační doložky v roce ${String(to)} ${fmtKc(final)}, ${increase(result)}.`;
  const letter = `Nájemné ${fmtKc(amount)}, naposledy upravené v roce ${String(from)}, se podle inflační doložky (průměrná roční míra inflace podle ČSÚ za předchozí rok) zvyšuje v roce ${String(to)} na ${fmtKc(final)}, ${increase(result)}; použité míry inflace ${ratesUsed(result)}.`;
  return {
    headline: fmtKc(final),
    label: `Nájemné v roce ${String(to)}`,
    sentence: own,
    letter,
    explanation: VARIANT,
  };
}

export { CHECK_CONTRACT, METHODOLOGY_LABEL, METHODOLOGY_URL, NOT_ADVICE, VARIANT, rentTexts };
export type { RentTexts };
