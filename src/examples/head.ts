/** The `<head>` of the page of examples: SEO tags, stylesheets and JSON-LD. */
import { esc } from '../methodology/html';
import type { PageOptions } from '../methodology/types';

const TITLE = 'Příklady reálných řad | Inflační kalkulačka';
const DESCRIPTION =
  'Ověřené příklady z otevřených dat ČSÚ a MPSV (minimální mzda, důchod, mzdy, byty, benzin, elektřina) s odkazy, které otevřou Inflační kalkulačku s vyplněnými hodnotami.';

/** JSON for a script element: `<` cannot end it. */
const jsonForScript = (value: unknown): string =>
  JSON.stringify(value, null, 2).replaceAll('<', String.raw`<`);

function examplesHead({ origin, isBeta, stylesheets }: PageOptions): string {
  const url = `${origin}/priklady/`;
  const urlTags = isBeta
    ? ''
    : `
    <link rel="canonical" href="${url}" />
    <meta property="og:url" content="${url}" />`;
  const robots = isBeta ? '\n    <meta name="robots" content="noindex" />' : '';
  const styles = stylesheets.map((href) => `<link rel="stylesheet" href="${esc(href)}" />`);
  const graph = {
    '@type': 'WebPage',
    name: TITLE,
    description: DESCRIPTION,
    url,
    inLanguage: 'cs',
  };
  return `<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${TITLE}</title>
    <meta name="description" content="${esc(DESCRIPTION)}" />${urlTags}
    <link rel="icon" href="../favicon.svg" type="image/svg+xml" />
    <link rel="alternate" type="application/atom+xml" title="Inflační kalkulačka – novinky o datech" href="../data/novinky.atom" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Inflační kalkulačka" />
    <meta property="og:locale" content="cs_CZ" />
    <meta property="og:title" content="${TITLE}" />
    <meta property="og:description" content="${esc(DESCRIPTION)}" />${robots}
    ${styles.join('\n    ')}
    <script type="application/ld+json">
${jsonForScript({ '@context': 'https://schema.org', ...graph })}
    </script>
  </head>`;
}

export { examplesHead };
