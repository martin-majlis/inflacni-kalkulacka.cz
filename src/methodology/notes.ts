/** Limits, licence and the changes against the old calculator. */
import { convertSingle } from '../calc/convert';
import type { Series } from '../calc/series';
import type { SeriesFile } from '../data/types';
import { fmtKc } from '../format/number';
import { REPO_URL } from '../ui/footer';
import { esc, list, NBSP, time } from './html';
import type { VersionEntry } from './types';

const CC_BY_URL = 'https://creativecommons.org/licenses/by/4.0/deed.cs';
const CSU_TERMS_URL =
  'https://csu.gov.cz/podminky_pro_vyuzivani_a_dalsi_zverejnovani_statistickych_udaju_csu';
const CNB_TERMS_URL =
  'https://www.cnb.cz/cs/ochrana-osobnich-udaju-a-pravni-ujednani/podminky-uzivani-internetovych-stranek-cnb/';
const CNB_FORECAST_URL = 'https://www.cnb.cz/cs/menova-politika/prognoza/';
/**
 * What the old calculator (www/Calculator.php) showed for 1 000 Kč from 2000, row 2025: "Nákup"
 * 2 145 Kč and "Úspory" 460 Kč (use-cases 1, OQ-08). With its own data the right figure was 466 Kč.
 * The years are fixed here on purpose: they belong to this historical example, not to the data.
 */
const OLD_SAVINGS = 460;
const OLD_CORRECT = 466;
const OLD_FROM = 2000;
const OLD_TO = 2025;
const AMOUNT = 1000;

const LIMITS = [
  '<strong>Průměrná inflace není vaše osobní inflace.</strong> Je to průměr za celý koš zboží a služeb. Podle toho, co kupujete, se vaše ceny mohly vyvíjet jinak, třeba u bydlení nebo potravin.',
  '<strong>ČSÚ údaje zpětně upravuje.</strong> Poslední roky se mohou při dalším zveřejnění zpřesnit. Revize se projeví v nové verzi dat, ne ve staré.',
  '<strong>Prognóza a předpoklad nejsou skutečnost.</strong> Výsledky, které na nich závisejí, jsou označené jako odhad.',
  '<strong>Roční přesnost.</strong> Kalkulačka počítá s celými roky, ne s měsíci.',
  '<strong>Zaokrouhlení.</strong> Zobrazená čísla jsou zaokrouhlená, viz výše.',
];
const WAGE_LIMIT =
  '<strong>Mzdy jsou průměry.</strong> Průměrná hrubá měsíční mzda neříká nic o mzdě konkrétního člověka, oboru ani regionu, a je hrubá, tedy před daněmi a odvody.';

function limitsSection(files: readonly SeriesFile[]): string {
  const wage = files.some((file) => file.id === 'wage') ? [WAGE_LIMIT] : [];
  return `
        <section id="omezeni" class="panel" aria-labelledby="omezeni-h">
          <h2 id="omezeni-h">Omezení a upozornění</h2>
          ${list([...LIMITS.slice(0, 1), ...wage, ...LIMITS.slice(1)])}
        </section>`;
}

const LICENCE = `
          <p>
            <strong>Český statistický úřad (ČSÚ):</strong> statistické údaje na webu ČSÚ jsou
            licencované podle
            <a href="${CC_BY_URL}" rel="noopener">CC BY 4.0</a>
            (<a href="${CSU_TERMS_URL}" rel="noopener">podmínky ČSÚ</a>). Při dalším šíření je
            potřeba uvést zdroj a licenci. Upravená nebo odvozená data se musí označit jako
            upravená a nesmí se vydávat za nezměněné oficiální statistiky ČSÚ.
          </p>
          <p>
            <strong>Česká národní banka (ČNB):</strong> podle
            <a href="${CNB_TERMS_URL}" rel="noopener">podmínek užívání stránek ČNB</a> musí být
            ČNB vždy uvedena jako zdroj informací (Zdroj: ČNB) a nesmí se změnit fakta ani smysl
            textu. Použitá prognóza je z
            <a href="${CNB_FORECAST_URL}" rel="noopener">stránky prognóz ČNB</a>.
          </p>`;

function licenceSection(files: readonly SeriesFile[]): string {
  const dates = [...new Set(files.map((file) => file.source.retrieved))].toSorted();
  const retrieved =
    dates.length === 0 ? '' : ` Data byla stažena ${dates.map((date) => time(date)).join(', ')}.`;
  return `
        <section id="licence" class="panel" aria-labelledby="licence-h">
          <h2 id="licence-h">Licence a uvedení zdroje</h2>${LICENCE}
          <p>
            Inflační kalkulačka data z těchto zdrojů přepočítává, takže jde o
            <strong>odvozené údaje</strong>, ne o oficiální statistiku ČSÚ ani ČNB. Znění obou
            podmínek bylo ověřeno na uvedených stránkách; platí vždy jejich aktuální znění.${retrieved}
          </p>
          <p>
            Zdrojový kód kalkulačky je veřejný na
            <a href="${REPO_URL}" rel="noopener">GitHubu</a>.
          </p>
        </section>`;
}

/** The number the old calculator got wrong, and the right one from the data (fixed years). */
function savingsExample(cpi: SeriesFile | undefined, series: Series | undefined): string {
  if (
    cpi === undefined ||
    series === undefined ||
    cpi.first_year > OLD_FROM ||
    cpi.max_year < OLD_TO
  ) {
    return '';
  }
  const { result } = convertSingle(series, { amount: AMOUNT, from: OLD_TO, to: OLD_FROM });
  return ` Například pro ${fmtKc(AMOUNT)} z roku ${OLD_FROM} ukazovala stará kalkulačka v řádku roku ${OLD_TO} v části „Úspory“ ${fmtKc(OLD_SAVINGS)}. Správně to bylo ${fmtKc(OLD_CORRECT)} se starými daty a ${fmtKc(result)} s nynějšími (1${NBSP}000${NBSP}/${NBSP}<var>k</var>, kde <var>k</var> je koeficient z roku ${OLD_FROM} do roku ${OLD_TO}).`;
}

function changeItems(
  numbers: string,
  current: VersionEntry | undefined,
  first: VersionEntry | undefined,
): string[] {
  const newest = current === undefined ? '' : ` (nejnovější verze ${esc(current.meta.id)})`;
  const old =
    first === undefined
      ? ''
      : ` Chcete-li čísla ze starší verze dat, přidejte do odkazu parametr <code>data=${esc(first.meta.id)}</code>, což jsou data původní kalkulačky.`;
  return [
    `<strong>„Úspory“ zmizely.</strong> Stará kalkulačka počítala „Nákup“ s inflací let po výchozím roce a „Úspory“ s posunem o rok, takže obě čísla spolu nesouhlasila.${numbers} Pohled „peníze v šuplíku“ se případně vrátí později jako přehlednější věta.`,
    '<strong>Výstup JSON zmizel.</strong> Parametr <code>format=json</code> už nefunguje. Datové soubory verzí jsou jen zdrojem hodnot pro web, ne veřejným rozhraním.',
    `<strong>Výsledky se mírně liší, protože se aktualizovala data.</strong> Poslední roky jsou nově podle ČSÚ a prognóza je novější${newest}. Starší odkazy dál fungují a zobrazí výsledek z aktuálních dat.${old}`,
    'Přibyly přepočty podle průměrné mzdy, reálná změna dvou hodnot, citace, sdílení odkazem a graf s možností stažení.',
  ];
}

interface Changes {
  readonly cpi: SeriesFile | undefined;
  readonly series: Series | undefined;
  readonly versions: readonly VersionEntry[];
}

function changesSection({ cpi, series, versions }: Changes): string {
  const items = changeItems(savingsExample(cpi, series), versions.at(-1), versions[0]);
  return `
        <section id="zmeny" class="panel" aria-labelledby="zmeny-h">
          <h2 id="zmeny-h">Co se změnilo proti staré kalkulačce</h2>
          ${list(items)}
        </section>`;
}

export { changesSection, licenceSection, limitsSection };
