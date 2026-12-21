/** The page "Inflace v roce RRRR" (`/inflace/RRRR/`): plain HTML, readable without a script. */
import { fmtCoef, fmtKc, fmtPercent } from '../format/number';
import { esc, NBSP } from '../methodology/html';
import { openDataFrom } from '../methodology/names';
import { statusLabel, statusOf } from '../methodology/spans';
import type { PageOptions } from '../methodology/types';
import { formatIssued } from '../ui/footer';
import { AMOUNT } from './model';
import type { InflationModel, YearInfo } from './model';
import { pageFooter, pageHead, pageHeader, plain } from './shell';

const UP = '../../';
const AVERAGE_VS_DECEMBER = `${UP}metodika/#prumerna-a-prosincova-inflace`;

/** The sentence of the page: what the rate of the year is, and what kind of value it is. */
function leadSentence({ year, ratePct, value }: YearInfo, early: boolean): string {
  const rate = fmtPercent(ratePct);
  const status = statusOf(value);
  if (status === 'final' && early) {
    return `Průměrná roční míra inflace v roce ${year} byla ${rate} (údaj ze starší verze kalkulačky).`;
  }
  if (status === 'final') {
    return `Průměrná roční míra inflace v roce ${year} byla ${rate} (ČSÚ).`;
  }
  if (status === 'forecast') {
    const issued = value.issued === undefined ? '' : `, vydáno ${formatIssued(value.issued)}`;
    return `Pro rok ${year} se očekává průměrná roční míra inflace ${rate} (prognóza ${value.source ?? ''}${issued}).`;
  }
  return `Pro rok ${year} kalkulačka předpokládá průměrnou roční míru inflace ${rate} (${value.source ?? ''}).`;
}

/** A note on the kind of the value, for the years that are not published data. */
function statusNote(model: InflationModel, { year, value }: YearInfo): string {
  const status = statusOf(value);
  if (status === 'forecast') {
    return `<p class="notice notice--warning"><strong>Prognóza, ne skutečnost.</strong> Rok ${year} ještě neskončil nebo ČSÚ jeho průměr nezveřejnil. Skutečná hodnota se může lišit.</p>`;
  }
  if (status === 'assumption') {
    return `<p class="notice notice--warning"><strong>Předpoklad, ne prognóza ani skutečnost.</strong> Kalkulačka od vzdálenějších let počítá s cílem ČNB, aby bylo možné počítat i do budoucna.</p>`;
  }
  if (year < openDataFrom(model.file)) {
    return `<p class="muted">Roky před ${openDataFrom(model.file)} nejsou v otevřených datech ČSÚ. Hodnota je převzata ze starší verze kalkulačky.</p>`;
  }
  return '';
}

/** The change of prices between the year and the target year, worded for the direction of time. */
function changeDetail(
  { year, today, cumulativePct, avgAnnualPct }: YearInfo,
  target: number,
): string {
  const coef = esc(fmtCoef(today / AMOUNT));
  if (year > target) {
    const rise = (AMOUNT / today - 1) * 100;
    const avg = ((AMOUNT / today) ** (1 / (year - target)) - 1) * 100;
    return `Podle prognózy a předpokladů ceny mezi roky ${target} a ${year} vzrostou celkem o ${esc(fmtPercent(rise))}, v průměru o ${esc(fmtPercent(avg))} ročně, takže kupní síla klesne (koeficient ${coef}).`;
  }
  return `Ceny mezi roky ${year} a ${target} vzrostly celkem o ${esc(fmtPercent(cumulativePct))}, v průměru o ${esc(fmtPercent(avgAnnualPct ?? 0))} ročně (koeficient ${coef}).`;
}

/** What `AMOUNT` of the year is worth in prices of the target year. */
function conversion(model: InflationModel, info: YearInfo): string {
  const { year, today } = info;
  const { target } = model;
  const amount = fmtKc(AMOUNT);
  if (year === target) {
    return `<p>Rok ${target} je poslední rok se známou inflací. V jeho cenách je ${amount} z roku ${year} právě ${amount}.</p>`;
  }
  const lead = `${amount} z roku ${year} odpovídá v cenách roku ${target} částce <strong class="num">${esc(fmtKc(today))}</strong>.`;
  const detail = changeDetail(info, target);
  const estimate = info.estimated
    ? `<p class="notice notice--warning"><strong>Výpočet zahrnuje prognózu nebo předpoklad.</strong> Výsledek je orientační.</p>`
    : '';
  return `<p>${lead}</p>
          <p class="muted">${detail}</p>
          ${estimate}`;
}

function neighbour(model: InflationModel, year: number, label: string): string {
  const exists = model.years.some((info) => info.year === year);
  return exists
    ? `<li><a href="../${year}/" rel="${label === 'Předchozí' ? 'prev' : 'next'}">${label} rok: ${year}</a></li>`
    : '';
}

function yearNav(model: InflationModel, { year }: YearInfo): string {
  return `<nav class="panel" aria-label="Další roky">
        <ul class="year-nav">
          ${neighbour(model, year - 1, 'Předchozí')}
          <li><a href="../">Všechny roky v tabulce</a></li>
          ${neighbour(model, year + 1, 'Další')}
        </ul>
      </nav>`;
}

function isEarly(model: InflationModel, { year }: YearInfo): boolean {
  return year < openDataFrom(model.file);
}

function description(model: InflationModel, info: YearInfo): string {
  const first = leadSentence(info, isEarly(model, info));
  const second =
    info.year === model.target
      ? ''
      : ` ${fmtKc(AMOUNT)} z roku ${info.year} odpovídá v cenách roku ${model.target} částce ${fmtKc(info.today)}.`;
  return `${first}${second}`;
}

function yearTitle(info: YearInfo): string {
  const status = statusOf(info.value);
  const kind = status === 'final' ? '' : ` (${status === 'forecast' ? 'prognóza' : 'předpoklad'})`;
  return `Inflace v roce ${info.year}${kind}: ${fmtPercent(info.ratePct)} | Inflační kalkulačka`;
}

function yearGraph(model: InflationModel, info: YearInfo, options: PageOptions): object[] {
  return [
    {
      '@type': 'WebPage',
      name: plain(`Inflace v roce ${info.year}`),
      description: plain(description(model, info)),
      url: `${options.origin}/inflace/${info.year}/`,
      inLanguage: 'cs',
      isPartOf: { '@type': 'WebPage', url: `${options.origin}/inflace/` },
      dateModified: model.published,
    },
  ];
}

function yearHead(model: InflationModel, info: YearInfo, options: PageOptions): string {
  return pageHead(
    {
      path: `/inflace/${info.year}/`,
      title: yearTitle(info),
      description: description(model, info),
      graph: yearGraph(model, info, options),
      up: UP,
    },
    options,
  );
}

/** The whole page `inflace/RRRR/index.html`. */
function renderYear(model: InflationModel, info: YearInfo, options: PageOptions): string {
  const { year, value } = info;
  const head = yearHead(model, info, options);
  const page = `<!doctype html>
<html lang="cs">
  ${head}
  <body>
    ${pageHeader(UP, 'year')}

    <main id="main" class="page page--narrow stack-lg">
      <div class="page__intro">
        <h1>Inflace v roce ${year}</h1>
        <p class="lead"><strong>${esc(leadSentence(info, isEarly(model, info)))}</strong></p>
        ${statusNote(model, info)}
        <p class="muted">Údaj: ${esc(statusLabel(value))}. Datová verze <code>${esc(model.version)}</code>.</p>
      </div>

      <section class="panel stack" aria-labelledby="dnes-h">
        <h2 id="dnes-h">Co to znamená pro 1${NBSP}000${NBSP}Kč</h2>
        ${conversion(model, info)}
        <p><a class="btn btn--primary" href="${UP}?${esc(info.query)}">Přepočítat v kalkulačce<span class="visually-hidden"> (rok ${year})</span></a></p>
      </section>

      <section class="panel stack" aria-labelledby="pozor-h">
        <h2 id="pozor-h">Průměrná roční a prosincová inflace</h2>
        <p>
          Uvedená míra je <strong>průměrná roční</strong>: průměr cen za celý rok proti průměru za
          předchozí rok. V médiích se často cituje <strong>prosincová meziroční</strong> inflace
          (prosinec proti prosinci) a za stejný rok může být výrazně jiná.
          <a href="${AVERAGE_VS_DECEMBER}">Podrobnosti v metodice</a>.
        </p>
      </section>

      ${yearNav(model, info)}
    </main>

    ${pageFooter(model, UP)}
  </body>
</html>
`;
  return page.replaceAll(/[ \t]+$/gmu, '');
}

export { renderYear };
