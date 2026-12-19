// @vitest-environment jsdom
/** The static SEO content: what a crawler without JavaScript gets (NF-16…NF-18). */
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { convertSingle } from '../../src/calc/convert';
import type { Manifest } from '../../src/data/types';
import { buildSeries } from '../../src/calc/series';
import { fmtKc } from '../../src/format/number';
import { transformHtml } from '../../vite.config';

const ORIGIN = 'https://inflacni-kalkulacka.cz';

const source = await readFile('index.html', 'utf8');
const built = (isBeta: boolean): Document =>
  new DOMParser().parseFromString(transformHtml(source, { origin: ORIGIN, isBeta }), 'text/html');

const attribute = (doc: Document, selector: string, name = 'content') =>
  doc.querySelector(selector)?.getAttribute(name);

describe('index.html', () => {
  const doc = built(false);

  it('has a title, a description and the production address', () => {
    expect(doc.title).not.toBe('');
    expect(attribute(doc, 'meta[name="description"]')).not.toBe('');
    expect(attribute(doc, 'link[rel="canonical"]', 'href')).toBe(`${ORIGIN}/`);
    expect(attribute(doc, 'meta[property="og:url"]')).toBe(`${ORIGIN}/`);
    expect(doc.querySelector('meta[name="robots"]')).toBeNull();
  });

  it.each(['meta[property="og:title"]', 'meta[name="twitter:title"]'])(
    'repeats the title in %s',
    (selector) => {
      expect(attribute(doc, selector)).toBe(doc.title);
    },
  );

  it.each(['meta[property="og:description"]', 'meta[name="twitter:description"]'])(
    'repeats the description in %s',
    (selector) => {
      expect(attribute(doc, selector)).toBe(attribute(doc, 'meta[name="description"]'));
    },
  );

  it('describes a web application in JSON-LD', () => {
    const data: unknown = JSON.parse(
      String(doc.querySelector('script[type="application/ld+json"]')?.textContent),
    );

    expect(data).toMatchObject({
      '@type': 'WebApplication',
      url: `${ORIGIN}/`,
      description: attribute(doc, 'meta[name="description"]'),
    });
  });

  it('quotes an example that the newest published data give', async () => {
    const manifest = await readFile('public/data/manifest.json', 'utf8');
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const { versions } = JSON.parse(manifest) as Manifest;
    const current = String(versions.at(-1)?.id);
    const file: unknown = JSON.parse(await readFile(`public/data/${current}/cpi.json`, 'utf8'));
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const series = buildSeries(file as Parameters<typeof buildSeries>[0]);
    const { result } = convertSingle(series, { amount: 1000, from: 2000, to: 2025 });

    expect(doc.querySelector('main')?.textContent).toContain(fmtKc(result));
  });

  it('has a noscript notice and links to the methodology page relative to itself', () => {
    expect(source).toContain('<noscript>');
    expect(doc.querySelectorAll('a[href="./metodika/"]').length).toBeGreaterThanOrEqual(2);
    expect(doc.querySelector('footer a[href="./metodika/"]')).not.toBeNull();
  });

  it('is noindex without a production address in the beta', () => {
    const beta = built(true);

    expect(attribute(beta, 'meta[name="robots"]')).toBe('noindex');
    expect(beta.querySelector('link[rel="canonical"]')).toBeNull();
    expect(beta.querySelector('meta[property="og:url"]')).toBeNull();
  });
});

describe('crawler files', () => {
  it('lists the home page, the methodology page and the page of examples and points robots to the sitemap', async () => {
    const sitemap = await readFile('public/sitemap.xml', 'utf8');

    expect(sitemap.match(/<loc>[^<]*<\/loc>/gu)).toStrictEqual([
      `<loc>${ORIGIN}/</loc>`,
      `<loc>${ORIGIN}/metodika/</loc>`,
      `<loc>${ORIGIN}/priklady/</loc>`,
    ]);
    await expect(readFile('public/robots.txt', 'utf8')).resolves.toContain(
      `Sitemap: ${ORIGIN}/sitemap.xml`,
    );
  });
});
