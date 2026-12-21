/**
 * The generated pages of inflation (IKA-99): the overview `inflace/index.html`, a page
 * `inflace/RRRR/index.html` for every year of the series and the `sitemap.xml` that lists them.
 */
import type { MethodologyData, PageOptions } from '../methodology/types';
import { inflationModel } from './model';
import { renderOverview } from './overview';
import { renderSitemap } from './sitemap';
import { renderYear } from './year';

interface InflationOptions {
  readonly origin: string;
  readonly isBeta: boolean;
  /** Stylesheets of the built calculator relative to the root of the site, such as `assets/a.css`. */
  readonly stylesheets: readonly string[];
}

/** File name in the build -> content. */
function renderInflationPages(
  data: MethodologyData,
  { origin, isBeta, stylesheets }: InflationOptions,
): Record<string, string> {
  const model = inflationModel(data);
  const at = (up: string): PageOptions => ({
    origin,
    isBeta,
    stylesheets: stylesheets.map((name) => `${up}${name}`),
  });
  const pages: Record<string, string> = {
    'inflace/index.html': renderOverview(model, at('../')),
    'sitemap.xml': renderSitemap(model, origin),
  };
  for (const info of model.years) {
    pages[`inflace/${info.year}/index.html`] = renderYear(model, info, at('../../'));
  }
  return pages;
}

export { renderInflationPages };
export type { InflationOptions };
