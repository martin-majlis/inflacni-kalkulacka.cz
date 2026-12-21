/** `sitemap.xml`: the calculator, the static pages and a page for every year of inflation. */
import type { InflationModel } from './model';

/** Paths of the pages that are not generated per year, in the order of the sitemap. */
const STATIC_PATHS = ['/', '/metodika/', '/priklady/', '/inflace/'] as const;

function renderSitemap(model: InflationModel, origin: string): string {
  const paths = [...STATIC_PATHS, ...model.years.map(({ year }) => `/inflace/${year}/`)];
  const urls = paths.map((path) => `  <url>\n    <loc>${origin}${path}</loc>\n  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

export { renderSitemap };
