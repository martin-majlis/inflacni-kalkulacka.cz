/** The overview `/inflace/`: a table of the average annual inflation of every year. */
import { fmtKc, fmtPercent } from '../format/number';
import { esc } from '../methodology/html';
import { datasetName, openDataFrom } from '../methodology/names';
import { statusLabel, statusOf } from '../methodology/spans';
import type { PageOptions } from '../methodology/types';
import { AMOUNT } from './model';
import type { InflationModel, YearInfo } from './model';
import { pageFooter, pageHead, pageHeader, plain } from './shell';

const UP = '../';
const TITLE = 'Inflace po letech: tabulka průměrné roční míry | Inflační kalkulačka';
const LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/';

function row({ year, ratePct, value, today, query }: YearInfo): string {
  const flagged = statusOf(value) === 'final' ? '' : ' class="is-forecast"';
  return `<tr${flagged}><th scope="row"><a href="./${year}/">${year}</a></th><td>${esc(fmtPercent(ratePct))}</td><td>${esc(fmtKc(today))}</td><td class="table__text">${esc(statusLabel(value))}</td><td class="table__text"><a href="${UP}?${esc(query)}">Kalkulačka<span class="visually-hidden"> (rok ${year})</span></a></td></tr>`;
}

function table(model: InflationModel): string {
  const { target } = model;
  return `<section class="table-wrap year-table" tabindex="0" aria-label="Tabulka průměrné roční inflace po letech">
        <table class="table table--dense table--values" id="tabulka">
          <caption>Průměrná roční míra inflace a hodnota ${fmtKc(AMOUNT)} v cenách roku ${target}</caption>
          <thead><tr><th scope="col">Rok</th><th scope="col">Průměrná roční inflace</th><th scope="col">${fmtKc(AMOUNT)} z roku v cenách ${target}</th><th scope="col">Údaj</th><th scope="col">Přepočet</th></tr></thead>
          <tbody>${model.years.map(row).join('')}</tbody>
        </table>
      </section>`;
}

function description(model: InflationModel): string {
  const { first_year: first, max_year: last, last_final_year: final } = model.file;
  return `Průměrná roční míra inflace v letech ${first}–${final} podle ČSÚ a prognóza ČNB do roku ${last}. U každého roku také hodnota 1 000 Kč v cenách roku ${model.target} a odkaz do kalkulačky.`;
}

function graph(model: InflationModel, { origin }: PageOptions): object[] {
  const { file } = model;
  const url = `${origin}/inflace/`;
  return [
    {
      '@type': 'WebPage',
      name: plain(TITLE),
      description: plain(description(model)),
      url,
      inLanguage: 'cs',
      dateModified: model.published,
    },
    {
      '@type': 'Dataset',
      name: `${datasetName(file)} (${file.source.dataset ?? file.id}), roční řada`,
      description: `${file.name} (${file.unit}), ${file.source.institution}; roky ${file.first_year}–${file.last_final_year} skutečnost, dále prognóza a předpoklad do roku ${file.max_year}.`,
      url: `${url}#tabulka`,
      inLanguage: 'cs',
      license: LICENCE_URL,
      temporalCoverage: `${openDataFrom(file)}/${file.last_final_year}`,
      version: model.version,
      dateModified: model.published,
      isBasedOn: file.source.url,
      creator: { '@type': 'Organization', name: file.source.institution },
    },
  ];
}

/** The whole page `inflace/index.html`. */
function renderOverview(model: InflationModel, options: PageOptions): string {
  const { first_year: first, max_year: last, last_final_year: final } = model.file;
  const head = pageHead(
    {
      path: '/inflace/',
      title: TITLE,
      description: description(model),
      graph: graph(model, options),
      up: UP,
    },
    options,
  );
  const page = `<!doctype html>
<html lang="cs">
  ${head}
  <body>
    ${pageHeader(UP, 'overview')}

    <main id="main" class="page stack-lg">
      <div class="page__intro">
        <h1>Inflace po letech</h1>
        <p>
          Průměrná roční míra inflace v České republice za roky ${first}–${final} (ČSÚ) a prognóza
          či předpoklad do roku ${last}. Roky ${final + 1}–${last} jsou kurzivou: nejde o
          skutečnost. Čísla jsou stejná jako v kalkulačce, otevřete rok pro podrobnosti.
        </p>
        <p class="muted">
          Míra je průměrná roční, ne prosincová meziroční; rozdíl vysvětluje
          <a href="${UP}metodika/#prumerna-a-prosincova-inflace">metodika</a>. Datová verze
          <code>${esc(model.version)}</code>, ceny v tabulce jsou v cenách roku ${model.target}.
        </p>
      </div>

      ${table(model)}
      <p class="muted">Hodnota ${fmtKc(AMOUNT)} v pravém sloupci je přepočet kalkulačkou do cen roku ${model.target}, u let po něm zpětně.</p>
    </main>

    ${pageFooter(model, UP)}
  </body>
</html>
`;
  return page.replaceAll(/[ \t]+$/gmu, '');
}

export { renderOverview };
