/**
 * The address of the embed (UC-10) is the address of the calculator plus `theme`. The rest of the
 * query is read as the calculator reads it, so the same query gives the same numbers (AC-10.1).
 */

type EmbedTheme = 'light' | 'dark' | 'auto';

interface EmbedParams {
  readonly theme: EmbedTheme;
  /** `view=chart` (IKA-131): the chart alone, for a page that has the numbers around it already. */
  readonly chartOnly: boolean;
  /** The query without `theme`, with the leading `?` (empty when there is nothing else). */
  readonly search: string;
}

/** The parameters of the embed itself; the calculator never sees them. */
const OWN = new Set(['theme', 'view']);
const THEMES: readonly EmbedTheme[] = ['light', 'dark', 'auto'];

const isTheme = (value: string | null): value is EmbedTheme =>
  THEMES.some((theme) => theme === value);

/** Not `URLSearchParams`: writing the query again would change `:` and `,` of the others. */
function readEmbedParams(search: string): EmbedParams {
  const pairs = search.replace(/^\?/u, '').split('&').filter(Boolean);
  const rest = pairs.filter((pair) => !OWN.has(pair.split('=', 1).join('')));
  const asked = new URLSearchParams(search).get('theme');
  return {
    theme: isTheme(asked) ? asked : 'auto',
    chartOnly: new URLSearchParams(search).get('view') === 'chart',
    search: rest.length === 0 ? '' : `?${rest.join('&')}`,
  };
}

/** The address of the calculator for a query of the embed: the same path without `embed/`. */
function calculatorUrl(href: string, search: string): string {
  const url = new URL(href);
  url.pathname = url.pathname.replace(/embed\/(?:index\.html)?$/u, '');
  url.search = search;
  url.hash = '';
  return url.href;
}

export { calculatorUrl, readEmbedParams };
export type { EmbedTheme };
