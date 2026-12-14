/** `ui/meta` on the published data version V0. */
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';
import { fmtKc } from '../../src/format/number';
import { createMetaUpdater } from '../../src/ui/meta';
import { createStore } from '../../src/ui/store';

const ORIGIN = 'https://example.test';
const GENERIC = { title: 'Obecný titulek', description: 'Obecný popis' };

/** The files are validated in data-v0.test.ts, so the typed cast is safe. */
async function read<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(`public/data/${path}`, 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

const loader: ReturnType<typeof createDataLoader> = {
  manifest: () => read<Manifest>('manifest.json'),
  series: async (versionId) => ({
    found: true,
    series: await read<SeriesFile>(`${versionId}/cpi.json`),
    earliestVersionId: versionId,
  }),
};

function page(head: string): Document {
  const doc = document.implementation.createHTMLDocument(GENERIC.title);
  doc.head.insertAdjacentHTML(
    'beforeend',
    `<meta name="description" content="${GENERIC.description}" />${head}`,
  );
  return doc;
}

const attribute = (doc: Document, selector: string, name = 'content'): string | null | undefined =>
  doc.head.querySelector(selector)?.getAttribute(name);

const canonicalOf = (doc: Document) => attribute(doc, 'link[rel="canonical"]', 'href');

function setup(pathname = '/', head = '') {
  const doc = page(head);
  const store = createStore({ loader });
  store.subscribe(createMetaUpdater(doc, { location: { origin: ORIGIN, pathname } }));
  return { doc, store };
}

describe('createMetaUpdater', () => {
  it('describes the result of one amount in all the tags', async () => {
    const { doc, store } = setup();
    await store.load('?mode=single&value=1000&year=2000&target=2025&data=2026-12-14');

    const amounts = `${fmtKc(1000)} z roku 2000 = ${fmtKc(2145)} v roce 2025`;
    const title = `${amounts} | Inflační kalkulačka`;
    const description = String(attribute(doc, 'meta[name="description"]'));

    expect(description).toMatch(/2000.*2025/u);
    expect([
      doc.title,
      attribute(doc, 'meta[property="og:title"]'),
      attribute(doc, 'meta[name="twitter:title"]'),
    ]).toStrictEqual([title, title, title]);
    expect([
      attribute(doc, 'meta[property="og:description"]'),
      attribute(doc, 'meta[name="twitter:description"]'),
    ]).toStrictEqual([description, description]);
  });

  it('points the canonical link and og:url to the canonical URL', async () => {
    const link = '<link rel="canonical" href="https://inflacni-kalkulacka.cz/" />';
    const { doc, store } = setup('/', link);
    await store.load('?mode=single&value=1000&year=2000&target=2025&data=2026-12-14');

    const url = `${ORIGIN}/?mode=single&value=1000&year=2000&target=2025&data=2026-12-14`;

    expect(canonicalOf(doc)).toBe(url);
    expect(attribute(doc, 'meta[property="og:url"]')).toBe(url);
    expect(doc.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
  });

  it.each(['', '?utm_source=x'])(
    'keeps the bare page as the canonical one when opened with "%s"',
    async (search) => {
      const { doc, store } = setup('/beta/');
      await store.load(search);

      expect(canonicalOf(doc)).toBe(`${ORIGIN}/beta/`);
      expect(attribute(doc, 'meta[property="og:url"]')).toBe(`${ORIGIN}/beta/`);
    },
  );

  it('names the parameters once something is changed on the home page', async () => {
    const { doc, store } = setup();
    await store.load('');
    await store.update({ year: '2001' }, 'commit');

    expect(canonicalOf(doc)).toContain('&year=2001&');
  });

  it('keeps the path of the beta and labels an estimate', async () => {
    const { doc, store } = setup('/beta/');
    await store.load('?mode=single&value=1000&year=2000&target=2030&utm_source=x');

    const query = 'mode=single&value=1000&year=2000&target=2030&data=2026-12-14';

    expect(doc.title).toContain('v roce 2030 (odhad)');
    expect(canonicalOf(doc)).toBe(`${ORIGIN}/beta/?${query}`);
  });

  it('describes the sum of amounts by year', async () => {
    const { doc, store } = setup();
    await store.load('?mode=multi&values=2000-2002:1000&target=2025&data=2026-12-14');

    expect(doc.title).toMatch(/^Částky z let 2000–2002 = .+ v cenách roku 2025 \| /u);
    expect(attribute(doc, 'meta[name="description"]')).not.toBe(GENERIC.description);
    expect(canonicalOf(doc)).toContain('mode=multi');
  });

  it('returns to the generic texts and the bare page without a result', async () => {
    const { doc, store } = setup('/beta/');
    await store.load('?mode=single&value=1000&year=2000&target=2025');
    await store.update({ year: '1800' }, 'commit');

    expect(doc.title).toBe(GENERIC.title);
    expect(attribute(doc, 'meta[name="description"]')).toBe(GENERIC.description);
    expect(canonicalOf(doc)).toBe(`${ORIGIN}/beta/`);
  });
});
