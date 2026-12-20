/** The section "Jak se počítá": formulas and examples computed with the code of the calculator. */
import { convertSingle, coefficient } from '../calc/convert';
import type { Series } from '../calc/series';
import type { SeriesFile } from '../data/types';
import { fmtAmountInput, fmtCoef, fmtKc, fmtPercent, fmtPercentShort } from '../format/number';
import { esc, NBSP } from './html';
import { pick } from './spans';

const AMOUNT = 1000;
const SHORT_SPAN = 2;
const EXAMPLE_YEAR = 2000;
const GAP_YEARS = 10;
/** The year whose average and December inflation differ most visibly (use-cases 2). */

const INTRO = `
          <p>
            Inflace znamená, že ceny rostou a za stejné peníze se koupí méně. Kalkulačka
            proto přepočítá částku z jednoho roku do cen jiného roku. Vždy počítá s průměrem za celý
            rok, ne s jedním měsícem.
          </p>
          <h3>Vzorec</h3>
          <p>
            Pro rok výchozí <var>Y</var> a cílový <var>T</var> se spočítá koeficient
            <var>k</var>(<var>Y</var>→<var>T</var>). Je to součin činitelů
            (1&nbsp;+&nbsp;<var>i</var>/100) za všechny roky po <var>Y</var> až do <var>T</var>,
            kde <var>i</var> je průměrná roční míra inflace daného roku v procentech. Rok
            <var>Y</var> se do součinu nezapočítává, protože jeho inflace už je v cenách roku
            <var>Y</var> obsažena. Výsledná částka je <var>V</var>&nbsp;×&nbsp;<var>k</var>.
          </p>
          <p class="formula">
            k(Y→T) = (1 + i<sub>Y+1</sub>/100) × (1 + i<sub>Y+2</sub>/100) × … × (1 + i<sub>T</sub>/100)
          </p>
          <p>
            Do minulosti platí totéž obráceně: <var>k</var>(<var>T</var>→<var>Y</var>) =
            1&nbsp;/&nbsp;<var>k</var>(<var>Y</var>→<var>T</var>). Pro stejný výchozí a cílový rok
            je <var>k</var> rovno 1 a částka se nemění.
          </p>`;

const ROUNDING = `
          <h3>Zaokrouhlování</h3>
          <p>
            Data jsou uložená s přesností na 0,1&nbsp;% tak, jak je zveřejňuje zdroj (u mezd na
            celé koruny). Výpočet běží s nezaokrouhlenými čísly a zaokrouhluje se až při zobrazení:
            částky na celé koruny, procenta na jedno desetinné místo, koeficient na tři desetinná
            místa, půlky směrem od nuly. Proto se může ručně přepočtená částka ze zobrazeného
            koeficientu lišit o korunu.
          </p>`;

interface Years {
  readonly from: number;
  readonly to: number;
}

/** The years of the examples: from 2000 (or the first year) to the last official year. */
function exampleYears(file: SeriesFile): Years {
  const to = file.last_final_year;
  const usable = file.first_year <= EXAMPLE_YEAR && EXAMPLE_YEAR < to;
  return { from: usable ? EXAMPLE_YEAR : file.first_year, to };
}

/** "(1 + 2,4 / 100) × (1 + 2,5 / 100)" for the years after `from`, up to `to`. */
function factorsOf(file: SeriesFile, from: number, to: number): string {
  const years = Array.from({ length: to - from }, (_unused, index) => from + 1 + index);
  return years
    .map((year) => {
      const rate = fmtPercentShort(file.values[String(year)]?.v ?? 0).replace(`${NBSP}%`, '');
      return `(1 + ${rate}${NBSP}/${NBSP}100)`;
    })
    .join(' × ');
}

/** The worked example of the formula of one series; empty when the series is too short. */
function formulaExample(file: SeriesFile, series: Series): string {
  const to = file.last_final_year;
  const from = to - SHORT_SPAN;
  if (from < file.first_year) {
    return '';
  }
  const k = coefficient(series, from, to);
  const level = (year: number): string => fmtAmountInput(file.values[String(year)]?.v ?? 0);
  const [calculation, meaning] =
    file.kind === 'rate'
      ? [factorsOf(file, from, to), `v cenách roku ${to}`]
      : [
          `${level(to)}${NBSP}/${NBSP}${level(from)}`,
          `vzhledem k růstu ${esc(file.short_name)} do roku ${to}`,
        ];
  return `<p class="formula">k(${from}→${to}) = ${calculation} = ${fmtCoef(k)}</p>
          <p>Částka ${fmtKc(AMOUNT)} z roku ${from} tedy odpovídá ${fmtKc(AMOUNT * k)} ${meaning}.</p>`;
}

function worked(cpi: SeriesFile, series: Series): string {
  const { from, to } = exampleYears(cpi);
  const single = convertSingle(series, { amount: AMOUNT, from, to });
  const back = convertSingle(series, { amount: AMOUNT, from: to, to: from });
  const annual =
    single.avgAnnualPct === null ? '' : ` a průměrně ${fmtPercent(single.avgAnnualPct)} ročně`;
  return `
          <h3>Příklad s daty z kalkulačky</h3>
          <p>
            Částka ${fmtKc(AMOUNT)} z roku ${from} odpovídá v cenách roku ${to} částce
            <strong class="num">${fmtKc(single.result)}</strong>. Koeficient
            <var>k</var>(${from}→${to}) je ${fmtCoef(single.k)}, kumulativní změna cen
            ${fmtPercent(single.cumulativePct)}${annual}.
            Opačným směrem: ${fmtKc(AMOUNT)} z roku ${to} odpovídá v cenách roku ${from} částce
            ${fmtKc(back.result)}, tedy 1${NBSP}000${NBSP}/${NBSP}${fmtCoef(single.k)}.
          </p>
          ${formulaExample(cpi, series)}`;
}

function levelSeries(file: SeriesFile, series: Series | undefined): string {
  const example = series === undefined ? '' : formulaExample(file, series);
  if (example === '') {
    return '';
  }
  return `
          <h3>Výpočet podle řady „${esc(file.short_name)}“</h3>
          <p>Řada „${esc(file.name)}“ se zveřejňuje jako hodnota za rok, takže koeficient je prostý poměr hodnot cílového a výchozího roku. Ostatní vzorce platí stejně.</p>
          ${example}`;
}

/** The comparison of a raise with prices and the average wage (IKA-97); only with a wage series. */
function raiseSection(files: readonly SeriesFile[]): string {
  const wage = pick(files, 'wage');
  if (wage === undefined) {
    return '';
  }
  return `
          <h3>Stačilo zvýšení? Srovnání s cenami a mzdou</h3>
          <p>
            U scénáře Reálná změna s řadou inflace kalkulačka ukáže, jakou částku by bylo potřeba mít,
            aby si částka <var>A</var> z dřívějšího roku udržela kupní sílu v roce <var>B</var>:
            <var>A</var>&nbsp;×&nbsp;<var>k</var>(<var>A</var>→<var>B</var>). Porovná ji se zadanou
            hodnotou <var>B</var> a ukáže, o kolik procent víc (nebo méně) je potřeba než <var>A</var>.
          </p>
          <p>
            Vedle toho se ukáže změna řady „${esc(wage.name)}“ mezi týmiž dvěma lety,
            <var>W</var>(<var>B</var>)&nbsp;/&nbsp;<var>W</var>(<var>A</var>)&nbsp;−&nbsp;1,
            a srovná se se změnou zadané hodnoty. Mzda je <strong>průměrná hrubá</strong> mzda
            (před daněmi a odvody), ne medián ani čistá mzda, a vysoké příjmy ji zvedají. Srovnání
            se zobrazí jen tehdy, když řada mezd pokrývá oba roky; mzda se nikdy nedopočítává mimo
            své roky. Průměrná inflace ani průměrná mzda neříká nic o situaci konkrétního člověka.
          </p>`;
}

function averageVersusDecember(): string {
  return `
          <h3 id="prumerna-a-prosincova-inflace">Průměrná roční inflace není prosincová</h3>
          <p>
            Kalkulačka používá <strong>průměrnou roční míru inflace</strong>: průměr cen za celý
            rok proti průměru cen za předchozí rok. V médiích se často cituje
            <strong>prosincová meziroční inflace</strong>: ceny v prosinci proti prosinci
            předchozího roku. Obě čísla se za stejný rok mohou výrazně lišit, hlavně když se tempo
            růstu cen během roku mění. Pro přepočet částky mezi roky je správný průměr za rok.
          </p>
          <p>
            Stejný průměr používá scénář Nájem. Nájemné se v roce <var>t</var> zvýší o průměrnou
            roční míru inflace roku <var>t</var>&nbsp;−&nbsp;1 podle ČSÚ a každé zvýšení se
            zaokrouhlí na celé koruny, než na něj navážou další roky. Smlouvy ale často používají
            jiný ukazatel (například prosincovou inflaci), strop nebo jiný měsíc úpravy. Výsledek je
            proto jen pomůcka, ne právní porada: ověřte si znění své smlouvy. Počítají se jen roky
            s konečnou mírou inflace, nic se nedopočítává z prognózy.
          </p>`;
}

function nominalSumExample(series: Series, cpi: SeriesFile): string {
  const { from: first, to } = exampleYears(cpi);
  const second = Math.min(to - 1, first + GAP_YEARS);
  const a = convertSingle(series, { amount: AMOUNT, from: first, to }).result;
  const b = convertSingle(series, { amount: AMOUNT, from: second, to }).result;
  const heading = '<h3>Proč nesčítat nominální částky z různých let</h3>';
  if (second <= first) {
    return heading;
  }
  return `
          ${heading}
          <p>
            Součet částek z různých let nic neříká, protože koruna z různých let má jinou hodnotu.
            Například ${fmtKc(AMOUNT)} z roku ${first} a ${fmtKc(AMOUNT)} z roku ${second} dávají
            nominálně ${fmtKc(2 * AMOUNT)}, ale v cenách roku ${to} je to ${fmtKc(a)} + ${fmtKc(b)} =
            <strong class="num">${fmtKc(a + b)}</strong>. Proto kalkulačka částky po letech nejdřív
            převede do cen jednoho roku a teprve pak sečte.
          </p>`;
}

function calculationSection(
  files: readonly SeriesFile[],
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- series are immutable
  series: ReadonlyMap<string, Series>,
): string {
  const cpi = pick(files, 'cpi');
  const cpiSeries = cpi === undefined ? undefined : series.get(cpi.id);
  if (cpi === undefined || cpiSeries === undefined) {
    return '';
  }
  const others = files
    .filter((file) => file.id !== cpi.id)
    .map((file) => levelSeries(file, series.get(file.id)))
    .join('');
  return `
        <section id="jak-se-pocita" class="panel" aria-labelledby="jak-se-pocita-h">
          <h2 id="jak-se-pocita-h">Jak se počítá</h2>${INTRO}${worked(cpi, cpiSeries)}${others}${raiseSection(files)}${averageVersusDecember()}${nominalSumExample(cpiSeries, cpi)}${ROUNDING}
        </section>`;
}

export { calculationSection };
