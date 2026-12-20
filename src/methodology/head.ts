/** The `<head>` of the methodology page: SEO tags, stylesheets and JSON-LD. */
import { esc } from './html';
import { datasetName, openDataFrom } from './names';
import { spansOf } from './spans';
import type { MethodologyData, PageOptions } from './types';

const TITLE = 'Metodika a zdroje dat | Inflační kalkulačka';
const DESCRIPTION =
  'Jak Inflační kalkulačka počítá, odkud jsou data (ČSÚ, ČNB), jak citovat konkrétní verzi dat, jaká jsou omezení a jak se výpočet liší od staré kalkulačky.';
const LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/';

/** JSON for a script element: `<` cannot end it. */
const jsonForScript = (value: unknown): string =>
  JSON.stringify(value, null, 2).replaceAll('<', String.raw`<`);

/** ČSÚ, and ČNB where the series carries its forecast. */
function creators(file: MethodologyData['series'][number]): object[] {
  const names = [file.source.institution];
  if (spansOf(file).some(({ source }) => source.includes('ČNB'))) {
    names.push('ČNB');
  }
  return [...new Set(names)].map((name) => ({ '@type': 'Organization', name }));
}

function dataset(file: MethodologyData['series'][number], page: string, version: string): object {
  const beyond =
    file.max_year > file.last_final_year
      ? `, v kalkulačce s prognózou a předpokladem do roku ${file.max_year}`
      : '';
  return {
    '@type': 'Dataset',
    name: `${datasetName(file)} (${file.source.dataset ?? file.id})`,
    description: `${file.name} (${file.unit}), ${file.source.institution}; roční řada ${openDataFrom(file)}–${file.last_final_year}${beyond}.`,
    url: `${page}#${file.id}`,
    inLanguage: 'cs',
    license: LICENCE_URL,
    temporalCoverage: `${openDataFrom(file)}/${file.last_final_year}`,
    dateModified: file.source.retrieved,
    version,
    isBasedOn: file.source.url,
    creator: creators(file),
  };
}

function structuredData(data: MethodologyData, origin: string): string {
  const version = data.versions.at(-1)?.meta.id ?? '';
  const page = `${origin}/metodika/`;
  return jsonForScript({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: TITLE, description: DESCRIPTION, url: page, inLanguage: 'cs' },
      ...data.series.map((file) => dataset(file, page, version)),
    ],
  });
}

function head(data: MethodologyData, { origin, isBeta, stylesheets }: PageOptions): string {
  const url = `${origin}/metodika/`;
  const urlTags = isBeta
    ? ''
    : `
    <link rel="canonical" href="${url}" />
    <meta property="og:url" content="${url}" />`;
  const robots = isBeta ? '\n    <meta name="robots" content="noindex" />' : '';
  const styles = stylesheets.map((href) => `<link rel="stylesheet" href="${esc(href)}" />`);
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
    <meta property="og:description" content="${esc(DESCRIPTION)}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${TITLE}" />
    <meta name="twitter:description" content="${esc(DESCRIPTION)}" />${robots}
    ${styles.join('\n    ')}
    <script type="application/ld+json">
${structuredData(data, origin)}
    </script>
  </head>`;
}

export { head };
