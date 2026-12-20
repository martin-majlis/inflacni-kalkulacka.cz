/** "Jak jsme to spočítali" of the rent scenario (IKA-98): one line per raise. No DOM here. */
import type { RentResult } from '../calc/rent';
import { fmtKc, fmtKcDecimal, fmtPercent } from '../format/number';
import { VARIANT } from '../texts/rent';
import type { StepsView } from './steps-model';

const FORMULA =
  'Nájemné po úpravě v roce t = nájemné před úpravou × (1 + míra inflace roku t − 1 / 100), zaokrouhleno na celé koruny (od poloviny nahoru). Míra roku t − 1 je průměrná roční míra inflace podle ČSÚ.';

const ROUNDING =
  'Zaokrouhluje se po každé úpravě: další rok vychází z celých korun, které nájemník skutečně platí. Míry inflace jsou zveřejněné na jedno desetinné místo a používají se tak, jak jsou zveřejněné.';

/** Up to three decimals, never fewer than two: `19 112,355 Kč`, `20,50 Kč`; a half crown is not hidden. */
const exactKc = (value: number): string =>
  fmtKcDecimal(value, 3).replace(/(?<=,\d{2})0(?=\u00A0Kč$)/u, '');

function rentSteps({ steps, amount }: RentResult): StepsView {
  const lines = steps.map(({ year, rateYear, ratePct, before, after, exact }) => {
    const factor = `1 + ${fmtPercent(ratePct)} / 100`;
    const product = `${fmtKc(before)} × (${factor}) = ${exactKc(exact)}`;
    return `${String(year)}: míra roku ${String(rateYear)}. ${product}, po zaokrouhlení ${fmtKc(after)}.`;
  });
  return {
    intro: [FORMULA],
    blocks: [{ title: null, table: null, lines: [`Výchozí nájemné: ${fmtKc(amount)}.`, ...lines] }],
    items: [],
    notes: [VARIANT, ROUNDING],
  };
}

export { rentSteps };
