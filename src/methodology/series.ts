/** Sections about the series: sources, forecast and the table of values. */
import type { Series } from '../calc/series';
import type { SeriesFile } from '../data/types';
import { fmtPercent, fmtPercentShort } from '../format/number';
import { definitions, esc, linkify, list, time } from './html';
import {
  describeSpan,
  fmtValue,
  pick,
  spansOf,
  statusLabel,
  statusOf,
  yearRange,
  yearsOf,
} from './spans';
import { datasetName, openDataFrom } from './names';

const seriesId = (id: string): string => esc(id);

/** A note on the years that ČSÚ does not publish in the open dataset. */
function early(file: SeriesFile): string {
  const from = openDataFrom(file);
  return from > file.first_year
    ? `; otevřená data ČSÚ začínají rokem ${from}, roky ${yearRange(file.first_year, from - 1)} jsou převzaté ze staré kalkulačky`
    : '';
}

function seriesSection(file: SeriesFile): string {
  const { source } = file;
  const dataset = source.dataset === undefined ? '' : ` (${esc(source.dataset)})`;
  const title = `${esc(datasetName(file))}${dataset}`;
  const origin =
    source.url === undefined ? title : `<a href="${esc(source.url)}" rel="noopener">${title}</a>`;
  const spans = spansOf(file);
  const kind =
    file.kind === 'rate'
      ? 'Zveřejněná je meziroční změna (míra) za každý rok; kalkulačka z ní skládá cenovou hladinu.'
      : 'Zveřejněná je hodnota za každý rok; kalkulačka počítá s poměrem hodnot dvou roků.';
  return `
        <section id="${seriesId(file.id)}" class="stack" aria-labelledby="h-${seriesId(file.id)}">
          <h3 id="h-${seriesId(file.id)}">${esc(file.name)}</h3>
          ${definitions([
            ['Zdroj', `${esc(source.institution)}, ${origin}`],
            ['Řada v kalkulačce', esc(source.title)],
            ['Jednotka', esc(file.unit)],
            ['Frekvence', 'roční (hodnota za celý kalendářní rok)'],
            [
              'Roky',
              `${yearRange(file.first_year, file.last_final_year)} skutečné údaje, v kalkulačce k dispozici do roku ${file.max_year}${early(file)}`,
            ],
            [
              'Za horizontem skutečných údajů',
              spans.length === 0 ? '' : list(spans.map((span) => describeSpan(span))),
            ],
            ['Aktualizace dat', `staženo ${time(source.retrieved)}`],
            ['Povaha údaje', esc(kind)],
            ['Licence', source.license === undefined ? '' : linkify(source.license)],
            ['Poznámky', file.notes.length === 0 ? '' : list(file.notes.map(esc))],
          ])}
          <p><a href="#hodnoty-${seriesId(file.id)}">Tabulka všech hodnot řady</a></p>
        </section>`;
}

function forecastSection(files: readonly SeriesFile[]): string {
  const rows = files.flatMap((file) => {
    const spans = spansOf(file);
    return spans.length === 0
      ? []
      : [`<strong>${esc(file.name)}</strong>${list(spans.map((span) => describeSpan(span)))}`];
  });
  const cpi = pick(files, 'cpi');
  const last = cpi?.last_final_year;
  const assumed =
    cpi === undefined ? undefined : spansOf(cpi).find(({ status }) => status === 'assumption');
  const assumption =
    assumed?.values[0] === undefined ? 'neměnnou' : fmtPercentShort(assumed.values[0]);
  const assumedSource = assumed?.source ?? '';
  return `
        <section id="prognoza" class="panel" aria-labelledby="prognoza-h">
          <h2 id="prognoza-h">Skutečnost, prognóza a předpoklad</h2>
          <p>
            Každý rok v datech má jeden ze tří stavů. <strong>Skutečnost</strong> je údaj, který
            zveřejnil zdroj${last === undefined ? '' : ` (u inflace do roku ${last} včetně)`}.
            <strong>Prognóza</strong> je odhad ČNB pro nejbližší roky a může se při dalším vydání
            změnit. <strong>Předpoklad</strong> se používá za horizontem prognózy: počítá se s
            inflací ${assumption} ročně${cpi === undefined ? '' : ` (${esc(assumedSource)})`}. Předpoklad
            není předpověď.
          </p>
          <p>
            Výsledek, který závisí na prognóze nebo předpokladu, je v kalkulačce označený jako odhad
            a věta s citací říká, kterých let se týká. Skutečné údaje se zveřejňují zpětně, takže
            se odhad s novou verzí dat obvykle změní.
          </p>
          ${rows.length === 0 ? '' : `<p>Co platí v aktuální verzi dat:</p>${list(rows)}`}
        </section>`;
}

function valuesSection(
  files: readonly SeriesFile[],
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- series are immutable
  series: ReadonlyMap<string, Series>,
): string {
  const tables = files
    .map((file) => {
      const built = series.get(file.id);
      const showChange = file.kind === 'level';
      const rows = yearsOf(file)
        .map((year) => {
          const value = file.values[year];
          const change = built?.changePct(Number(year)) ?? null;
          const cells = [
            `<th scope="row">${year}</th>`,
            `<td>${value === undefined ? '' : fmtValue(file, value.v)}</td>`,
            showChange ? `<td>${change === null ? '' : fmtPercent(change)}</td>` : '',
            `<td class="table__text">${esc(statusLabel(value))}</td>`,
          ];
          return `<tr${statusOf(value) === 'final' ? '' : ' class="is-forecast"'}>${cells.join('')}</tr>`;
        })
        .join('');
      return `
          <section class="table-wrap" tabindex="0" aria-label="Tabulka hodnot: ${esc(file.name)}">
            <table class="table table--dense table--values" id="hodnoty-${seriesId(file.id)}">
              <caption>${esc(file.name)} (${esc(file.unit)})</caption>
              <thead><tr><th scope="col">Rok</th><th scope="col">Hodnota</th>${showChange ? '<th scope="col">Změna proti předchozímu roku</th>' : ''}<th scope="col">Stav</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </section>`;
    })
    .join('');
  return `
        <section id="hodnoty" class="panel" aria-labelledby="hodnoty-h">
          <h2 id="hodnoty-h">Hodnoty řad</h2>
          <p>Hodnoty aktuální verze dat, přesně ty, ze kterých kalkulačka počítá.</p>
          ${tables}
        </section>`;
}

/** JSON for a script element: `<` cannot end it. */

export { forecastSection, seriesSection, valuesSection };
