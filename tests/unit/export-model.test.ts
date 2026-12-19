/** What the picture of a chart says (UC-09), for each scenario, on the fixture data. */
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';
import { exportInfoOf } from '../../src/ui/export-model';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { defined } from './url-helpers';

const OLD = '2026-12-14';
const HREF = 'https://example.org/beta/?x=1#skip';

/** The files are validated in data-v0.test.ts, so the typed cast is safe. */
async function read<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(`tests/fixtures/data/${path}`, 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

type Loader = ReturnType<typeof createDataLoader>;

const loader: Loader = {
  manifest: () => read<Manifest>('manifest.json'),
  series: async (versionId) => ({
    found: true,
    series: await read<SeriesFile>(`${versionId}/cpi.json`),
    earliestVersionId: OLD,
  }),
};

/** Text with plain spaces. */
const plain = (text: string): string => text.replaceAll('\u00A0', ' ');

async function modelOf(search: string): Promise<ViewModel> {
  const store = createStore({ loader });
  const seen: ViewModel[] = [];
  store.subscribe((model) => {
    seen.push(model);
  });
  await store.load(search);
  return defined(seen.at(-1));
}

const SINGLE = `?mode=single&value=1000&year=2000&target=2025&data=${OLD}`;

describe('exportInfoOf with the text of the link author', () => {
  it('has none without a title and a description', async () => {
    const { content } = defined(exportInfoOf(await modelOf(SINGLE), HREF));

    expect(content.author).toBeUndefined();
  });

  it('carries them with their label, and keeps them out of the file name', async () => {
    const info = defined(
      exportInfoOf(await modelOf(`${SINGLE}&title=Hrub%C3%A1%20mzda&desc=Babi%C4%8Dka`), HREF),
    );

    expect(info.content.author).toStrictEqual({
      title: 'Hrubá mzda',
      desc: 'Babička',
    });
    expect(info.filename).toBe('inflacni-kalkulacka-2145-kc-2025.png');
    expect(info.content.url).not.toContain('title');
    expect(info.content.url).not.toContain('desc');
  });
});

describe('exportInfoOf', () => {
  it.each([
    ['single', SINGLE],
    ['multi', `?mode=multi&values=2000-2001:1000&target=2025&data=${OLD}`],
    ['growth', `?mode=growth&values=2000:1000,2010:2000&target=2025&data=${OLD}`],
  ])('names the file and says the result of %s', async (_mode, search) => {
    const info = defined(exportInfoOf(await modelOf(search), HREF));

    expect(info.filename).toMatch(/^inflacni-kalkulacka-[a-z0-9-]+-2025\.png$/u);
    expect(plain(info.content.headline)).not.toBe('');
    expect(info.content.sentence).not.toBe('');
  });

  it('says the headline and the file of the one amount', async () => {
    const info = defined(exportInfoOf(await modelOf(SINGLE), HREF));

    expect(plain(info.content.headline)).toBe('2 145 Kč');
    expect(info.filename).toBe('inflacni-kalkulacka-2145-kc-2025.png');
  });

  it('gives the source, the data version and the shareable address', async () => {
    const { content } = defined(exportInfoOf(await modelOf(SINGLE), HREF));

    const version = defined(content.source.at(-1));

    expect(content.source[0]).toMatch(/^Zdroj: /u);
    expect(plain(version)).toBe('Data: verze 2026-12-14, vydána 14. 12. 2026');
    // All inputs and the data version, without the fragment.
    expect(content.url).toContain('https://example.org/beta/?mode=single');
    expect(content.url).toContain(`data=${OLD}`);
    expect(content.url).not.toContain('#');
  });

  it.each([
    ['single', `?mode=single&value=1000&year=2020&target=2026&data=${OLD}`],
    ['multi', `?mode=multi&values=2020-2021:1000&target=2026&data=${OLD}`],
    ['growth', `?mode=growth&values=2015:1000,2020:2000&target=2026&data=${OLD}`],
  ])(
    'marks a result of a forecast in the headline, the source and the file (%s)',
    async (_mode, search) => {
      const { content, filename } = defined(exportInfoOf(await modelOf(search), HREF));

      expect(content.headline).toMatch(/ \(odhad\)$/u);
      expect(content.source).toContain('Prognóza ČNB z listopadu 2024');
      expect(filename).toMatch(/-odhad-2026\.png$/u);
    },
  );

  it('names the years of an assumption too', async () => {
    const search = `?mode=single&value=1000&year=2020&target=2028&data=${OLD}`;
    const { content } = defined(exportInfoOf(await modelOf(search), HREF));

    const line = content.source.find((text) => text.startsWith('Odhad: rok 2026 podle prognózy'));

    expect(line).toContain('roky 2027–2028');
    expect(line).toContain('předpokládan');
  });

  it('does not mark a result of final data', async () => {
    const { content } = defined(exportInfoOf(await modelOf(SINGLE), HREF));

    expect(content.headline).not.toContain('odhad');
    expect(content.source.join(' ')).not.toContain('Prognóza');
  });

  it('says the period of a change', async () => {
    const search = `?mode=growth&values=2015:1000,2020:2000&target=2025&data=${OLD}`;
    const { content } = defined(exportInfoOf(await modelOf(search), HREF));

    expect(content.sentence).toMatch(/^Reálná změna 2015 → 2020\. /u);
  });

  it('gives nothing without a result', async () => {
    expect(exportInfoOf(await modelOf('?mode=single&value=abc'), HREF)).toBeUndefined();
  });
});
