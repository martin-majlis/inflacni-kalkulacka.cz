/**
 * The methodology page (UC-11): plain HTML generated at build time from the published data, so
 * that it never drifts from them (AC-11.3). Pure functions; the files are read by the build
 * (`scripts/methodology/load.ts`). Every number in the examples is computed with the code of the
 * calculator.
 */
import { buildSeries } from '../calc/series';
import { calculationSection } from './calculation';
import { pageFooter } from './page-footer';
import { head } from './head';
import { code, time } from './html';
import { changesSection, licenceSection, limitsSection } from './notes';
import { forecastSection, seriesSection, valuesSection } from './series';
import { pick } from './spans';
import type { MethodologyData, PageOptions } from './types';
import { versionsSection } from './versions';

const TOC: readonly (readonly [string, string])[] = [
  ['jak-se-pocita', 'Jak se počítá'],
  ['rady', 'Datové řady a zdroje'],
  ['prognoza', 'Skutečnost, prognóza a předpoklad'],
  ['verze-dat', 'Verze dat a jak je citovat'],
  ['omezeni', 'Omezení a upozornění'],
  ['licence', 'Licence a uvedení zdroje'],
  ['zmeny', 'Co se změnilo proti staré kalkulačce'],
  ['hodnoty', 'Hodnoty řad'],
];

const HEADER = `<a class="skip-link" href="#main">Přeskočit na obsah</a>
    <header class="site-header">
      <div class="site-header__inner">
        <a class="brand" href="../">Inflační kalkulačka</a>
        <nav class="site-nav" aria-label="Hlavní">
          <a href="../">Kalkulačka</a>
          <a href="../inflace/">Inflace po letech</a>
          <a href="../priklady/">Příklady</a>
          <a href="./" aria-current="page">Metodika a zdroje</a>
        </nav>
      </div>
    </header>`;

function intro(data: MethodologyData): string {
  const current = data.versions.at(-1);
  const version =
    current === undefined
      ? ''
      : `<p class="muted">Aktuální datová verze ${code(current.meta.id)}, data aktualizována ${time(current.meta.published)}.</p>`;
  const toc = TOC.map(([id, label]) => `<li><a href="#${id}">${label}</a></li>`).join('');
  return `<div class="page__intro">
        <h1>Metodika a zdroje dat</h1>
        <p>
          Jak kalkulačka počítá, odkud jsou data a jak citovat konkrétní verzi. Stručně pro
          čtenáře a přesně pro novináře a analytiky.
        </p>
        ${version}
      </div>

      <nav class="panel" aria-labelledby="toc-h">
        <h2 id="toc-h">Na této stránce</h2>
        <ul class="toc">${toc}</ul>
      </nav>`;
}

function sections(data: MethodologyData): string {
  const built = new Map(data.series.map((file) => [file.id, buildSeries(file)]));
  const cpi = pick(data.series, 'cpi');
  const changes = {
    cpi,
    series: cpi === undefined ? undefined : built.get(cpi.id),
    versions: data.versions,
  };
  const series = data.series.map((file) => seriesSection(file)).join('');
  return `${calculationSection(data.series, built)}
        <section id="rady" class="panel stack" aria-labelledby="rady-h">
          <h2 id="rady-h">Datové řady a zdroje</h2>
          <p>Kalkulačka počítá s těmito řadami aktuální verze dat. Všechny jsou roční.</p>
          ${series}
        </section>${forecastSection(data.series)}${versionsSection(data)}${limitsSection(data.series)}${licenceSection(data.series)}${changesSection(changes)}${valuesSection(data.series, built)}`;
}

/** The whole page `metodika/index.html`. */
function renderMethodology(data: MethodologyData, options: PageOptions): string {
  const page = `<!doctype html>
<html lang="cs">
  ${head(data, options)}
  <body>
    ${HEADER}

    <main id="main" class="page page--narrow stack-lg">
      ${intro(data)}

      <div class="stack-lg">${sections(data)}
      </div>
    </main>

    ${pageFooter(data)}
  </body>
</html>
`;
  // The templates are indented for reading; the page has no trailing spaces.
  return page.replaceAll(/[ \t]+$/gmu, '');
}

export { renderMethodology };
export type { PageOptions } from './types';
