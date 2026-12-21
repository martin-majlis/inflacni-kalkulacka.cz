// @vitest-environment node
/** IKA-99: the real Vite build writes a page for every year, the overview and the sitemap, and no script. */
import { describe, expect, it } from 'vitest';
import { buildReport } from './inflation-build-helpers';
import { ALL_YEARS, ORIGIN } from './inflation-helpers';

const report = await buildReport();

describe('build output of the pages of inflation', () => {
  it('has a page for every year of the series and the overview', () => {
    expect(ALL_YEARS.length).toBeGreaterThan(30);
    expect(report.missingYears).toStrictEqual([]);
    expect(report.overviewHtml).toContain('<h1>Inflace po letech</h1>');
  });

  it('lists the overview and every year in the sitemap', () => {
    const missing = ALL_YEARS.filter(
      (year) => !report.sitemap.includes(`<loc>${ORIGIN}/inflace/${year}/</loc>`),
    );

    expect(report.sitemap).toContain(`<loc>${ORIGIN}/inflace/</loc>`);
    expect(report.sitemap).toContain(`<loc>${ORIGIN}/metodika/</loc>`);
    expect(missing).toStrictEqual([]);
  });

  it('ships no script and links a stylesheet that exists', () => {
    expect(report.sampleHtml).not.toMatch(/<script(?![^>]*ld\+json)/u);
    expect(report.stylesheetBytes).toBeGreaterThan(0);
  });
});
