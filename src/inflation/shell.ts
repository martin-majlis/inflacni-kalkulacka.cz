/** The shell shared by the pages of inflation: head, header and footer, relative to the page. */
import { code, esc, list, NBSP, time } from '../methodology/html';
import { datasetName } from '../methodology/names';
import type { PageOptions } from '../methodology/types';
import { REPO_URL } from '../ui/footer';
import type { InflationModel } from './model';

const SITE = 'Inflační kalkulačka';

/** JSON for a script element: `<` cannot end it. */
const jsonForScript = (value: unknown): string =>
  JSON.stringify(value, null, 2).replaceAll('<', String.raw`<`);

/** Text of a title or description: no non-breaking spaces. */
const plain = (text: string): string => text.replaceAll(NBSP, ' ');

interface HeadInput {
  /** Address of the page below the origin, such as `/inflace/2023/`. */
  readonly path: string;
  readonly title: string;
  readonly description: string;
  /** JSON-LD nodes of the page. */
  readonly graph: readonly object[];
  /** `../` for the page at depth one, `../../` at depth two. */
  readonly up: string;
}

function pageHead(input: HeadInput, { origin, isBeta, stylesheets }: PageOptions): string {
  const { path, title, description, graph, up } = input;
  const url = `${origin}${path}`;
  const urlTags = isBeta
    ? ''
    : `
    <link rel="canonical" href="${url}" />
    <meta property="og:url" content="${url}" />`;
  const robots = isBeta ? '\n    <meta name="robots" content="noindex" />' : '';
  const styles = stylesheets.map((href) => `<link rel="stylesheet" href="${esc(href)}" />`);
  const [heading, text] = [esc(plain(title)), esc(plain(description))];
  return `<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${heading}</title>
    <meta name="description" content="${text}" />${urlTags}
    <link rel="icon" href="${up}favicon.svg" type="image/svg+xml" />
    <link rel="alternate" type="application/atom+xml" title="${SITE} – novinky o datech" href="${up}data/novinky.atom" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${SITE}" />
    <meta property="og:locale" content="cs_CZ" />
    <meta property="og:title" content="${heading}" />
    <meta property="og:description" content="${text}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${heading}" />
    <meta name="twitter:description" content="${text}" />${robots}
    ${styles.join('\n    ')}
    <script type="application/ld+json">
${jsonForScript({ '@context': 'https://schema.org', '@graph': graph })}
    </script>
  </head>`;
}

/** The header; `current` is the page of the navigation that is open (`overview` or `year`). */
function pageHeader(up: string, current: 'overview' | 'year'): string {
  const here = current === 'overview' ? ' aria-current="page"' : '';
  return `<a class="skip-link" href="#main">Přeskočit na obsah</a>
    <header class="site-header">
      <div class="site-header__inner">
        <a class="brand" href="${up}">${SITE}</a>
        <nav class="site-nav" aria-label="Hlavní">
          <a href="${up}">Kalkulačka</a>
          <a href="${current === 'overview' ? './' : `${up}inflace/`}"${here}>Inflace po letech</a>
          <a href="${up}priklady/">Příklady</a>
          <a href="${up}metodika/">Metodika a zdroje</a>
        </nav>
      </div>
    </header>`;
}

function pageFooter(model: InflationModel, up: string): string {
  const { source } = model.file;
  const name = `${datasetName(model.file)} (${source.dataset ?? model.file.id})`;
  const label =
    source.url === undefined
      ? esc(name)
      : `<a href="${esc(source.url)}" rel="noopener">${esc(name)}</a>`;
  return `<footer id="site-footer" class="footer">
      <div class="footer__inner">
        <section aria-labelledby="footer-sources">
          <h2 id="footer-sources" class="footer__heading">Zdroj dat</h2>
          ${list([`${esc(source.institution)},${NBSP}${label}`], 'footer__list')}
        </section>
        <p>Data aktualizována ${time(model.published)}, poslední známý rok ${model.file.last_final_year}, datová verze ${code(model.version)}.</p>
        <p><a href="${up}">Kalkulačka</a> · <a href="${up}inflace/">Inflace po letech</a> · <a href="${up}metodika/">Metodika a zdroje</a> · <a href="${up}data/novinky.atom" rel="alternate" type="application/atom+xml">Odběr novinek (Atom)</a> · <a href="${REPO_URL}" rel="noopener">Zdrojový kód na GitHubu</a> · Bez cookies a bez analytiky.</p>
      </div>
    </footer>`;
}

export { pageFooter, pageHead, pageHeader, plain };
