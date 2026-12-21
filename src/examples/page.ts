/**
 * The page of examples (`/priklady/`, IKA-113): plain HTML generated at build time. The values
 * are the verified ones of docs/examples-research.md; every number of a result is computed with
 * the code of the calculator from the data version of the links, never typed.
 */
import { definitions, esc, list, NBSP, time } from '../methodology/html';
import type { MethodologyData, PageOptions } from '../methodology/types';
import { embedHtml } from './embed';
import { examplesFooter } from './footer';
import { examplesHead } from './head';
import { EXAMPLES } from './index';
import { linkHref } from './link';
import { previewOf } from './preview';
import type { Example, ExampleLink, ExampleSource } from './types';

const HEADER = `<a class="skip-link" href="#main">Přeskočit na obsah</a>
    <header class="site-header">
      <div class="site-header__inner">
        <a class="brand" href="../">Inflační kalkulačka</a>
        <nav class="site-nav" aria-label="Hlavní">
          <a href="../">Kalkulačka</a>
          <a href="../inflace/">Inflace po letech</a>
          <a href="./" aria-current="page">Příklady</a>
          <a href="../metodika/">Metodika a zdroje</a>
        </nav>
      </div>
    </header>`;

function sourceHtml(source: ExampleSource): string {
  const licence =
    source.licence.url === undefined
      ? esc(source.licence.text)
      : `<a href="${esc(source.licence.url)}" rel="noopener">${esc(source.licence.text)}</a>`;
  // NBSP keeps the institution ("ČSÚ,", "MF ČR,") with the first word of the name at 320 px.
  const institution = source.institution.replaceAll(' ', NBSP);
  return `${esc(institution)},${NBSP}${esc(source.name)}: <a class="url" href="${esc(source.url)}" rel="noopener">${esc(source.url)}</a>, staženo ${time(source.retrieved)}. Licence: ${licence}`;
}

function linkHtml(example: Example, link: ExampleLink, data: MethodologyData): string {
  const series = Object.fromEntries(data.series.map((file) => [file.id, file]));
  const { label, headline, sentence, inputs } = previewOf(link, example, series);
  const note = link.note === undefined ? '' : `<p class="muted">${esc(link.note)}</p>`;
  return `<li class="example__link">
            <h3 class="example__link-title">${esc(link.label)}</h3>
            ${note}
            <p class="muted num">${esc(inputs)}</p>
            <p class="example__result">${esc(label)}: <strong class="num">${esc(headline)}</strong></p>
            <p class="muted">${esc(sentence)}</p>
            ${embedHtml(example, link)}
            <a class="btn btn--secondary" href="${esc(linkHref(example, link))}">Otevřít v kalkulačce<span class="visually-hidden"> (${esc(link.label)})</span></a>
          </li>`;
}

function exampleSection(example: Example, data: MethodologyData): string {
  const { id } = example;
  const rows: [string, string][] = [
    ['Co je hodnota', esc(example.definition)],
    ['Zdroj a licence', list(example.sources.map(sourceHtml))],
    ['Odvozeno', esc(example.derived ?? '')],
  ];
  const links = example.links.map((link) => linkHtml(example, link, data)).join('\n          ');
  return `<section id="${id}" class="panel stack example" aria-labelledby="${id}-h">
          <h2 id="${id}-h">${esc(example.title)}</h2>
          <p>${esc(example.shows)}</p>
          ${definitions(rows)}
          <div class="example__caveats">
            <h3>Na co si dát pozor</h3>
            ${list(example.caveats.map(esc))}
          </div>
          <ul class="example__links">
          ${links}
          </ul>
        </section>`;
}

const BUDGET_HEADING = `<section id="rozpocty" class="panel stack" aria-labelledby="rozpocty-h">
          <h2 id="rozpocty-h">Příklady z veřejných rozpočtů</h2>
          <p>
            Tři skupiny výdajů z oficiálních zdrojů: Státní závěrečný účet (MF ČR) a klasifikace COFOG
            (Eurostat). U každé je nominální i reálná změna a součet po letech v cenách roku 2025.
            Výsledek vždy závisí na zvoleném prvním a posledním roce, proto jsou u příkladů uvedeny
            varianty. Stránka údaje neposuzuje.
          </p>
        </section>`;

/** The sections of the examples; the budget ones follow a heading of their own. */
function sectionsOf(data: MethodologyData): string {
  return EXAMPLES.map((example, index) => {
    const section = exampleSection(example, data);
    const first = example.group === 'budget' && EXAMPLES[index - 1]?.group !== 'budget';
    return first ? `${BUDGET_HEADING}\n        ${section}` : section;
  }).join('\n        ');
}

function intro(data: MethodologyData): string {
  const current = data.versions.at(-1);
  const toc = EXAMPLES.map(({ id, title }) => `<li><a href="#${id}">${esc(title)}</a></li>`).join(
    '',
  );
  const version =
    current === undefined
      ? ''
      : `<p class="muted">Čísla jsou spočítaná při sestavení stránky z datové verze <code>${esc(current.meta.id)}</code>, kterou odkazy pevně zadávají.</p>`;
  return `<div class="page__intro">
        <h1>Příklady: reálné řady v kalkulačce</h1>
        <p>
          Několik ověřených řad z otevřených zdrojů. Každý odkaz otevře kalkulačku s vyplněnými
          hodnotami, názvem a popisem. Stránka ukazuje data a neradí, co s penězi dělat.
        </p>
        ${version}
        <p class="muted">
          Údaje ČSÚ jsou šířeny podle licence CC BY 4.0. Hodnoty označené jako odvozené spočítal autor
          stránky z dat ČSÚ a nejsou nezměněnou oficiální statistikou ČSÚ.
        </p>
      </div>

      <nav class="panel" aria-labelledby="toc-h">
        <h2 id="toc-h">Na této stránce</h2>
        <ul class="toc">${toc}</ul>
      </nav>`;
}

/** The whole page `priklady/index.html`; `data` ends with the version the links are pinned to. */
function renderExamples(data: MethodologyData, options: PageOptions): string {
  const sections = sectionsOf(data);
  const page = `<!doctype html>
<html lang="cs">
  ${examplesHead(options)}
  <body>
    ${HEADER}

    <main id="main" class="page page--narrow stack-lg">
      ${intro(data)}

      <div class="stack-lg">
        ${sections}
      </div>
    </main>

    ${examplesFooter(data)}
    ${(options.scripts ?? []).map((src) => `<script type="module" src="${esc(src)}"></script>`).join('\n    ')}
  </body>
</html>
`;
  return page.replaceAll(/[ \t]+$/gmu, '');
}

export { renderExamples };
