/**
 * "Stačilo zvýšení?" (IKA-97) on the published data (public/data 2026-12-15): the average wage
 * fell from 25 067 to 25 035 Kč in 2013 (−0,13 %), and rose from 39 932 to 48 670 Kč in 2022–2025
 * (+21,9 %). The wording follows the way each number went.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDataLoader } from '../../src/data/loader';
import { citationOf } from '../../src/ui/citation-model';
import { raiseView } from '../../src/ui/raise-model';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { defined } from './url-helpers';

const plain = (text: string | null | undefined): string => (text ?? '').replaceAll('\u00A0', ' ');

const root = join(import.meta.dirname, '..', '..', 'public', 'data');
const loader = createDataLoader(async (url) => {
  const path = new URL(url).pathname.split('/data/')[1] ?? '';
  return new Response(await readFile(join(root, path), 'utf8'));
});
const REAL = '2026-12-15';

function raiseOf(model: ViewModel) {
  return defined(raiseView(model) ?? undefined);
}

async function modelOf(search: string): Promise<ViewModel> {
  const seen: ViewModel[] = [];
  const store = createStore({ loader });
  store.subscribe((model) => {
    seen.push(model);
  });
  await store.load(search);
  return defined(seen.at(-1));
}

describe('raise comparison on real data', () => {
  it('says that the wage fell, in words and without a sign (real data 2012 → 2013)', async () => {
    // Wage 25 067 → 25 035 Kč: −0,13 %. k(2012→2013) = 1,014, so 20 000 Kč needs 20 280 Kč.
    const search = `?mode=growth&values=2012:20000,2013:21000&target=2013&data=${REAL}`;
    const model = await modelOf(search);
    const { texts } = raiseOf(model);

    expect(plain(texts.wageLine)).toBe(
      'Průměrná hrubá měsíční mzda klesla ve stejném období z 25 067 Kč na 25 035 Kč, tedy o 0,1 %.',
    );
    expect(plain(texts.neededLine)).toContain('potřeba 20 280 Kč, tedy o 1,4 % víc');
    expect(texts.compareLine).toBe('Vaše hodnota vzrostla, zatímco průměrná mzda klesla.');
  });

  it('does not give the fall of the wage a sign in the citation', async () => {
    const search = `?mode=growth&values=2012:20000,2013:21000&target=2013&data=${REAL}`;
    const model = await modelOf(search);
    const cited = plain(citationOf(model, 'https://x.cz/')?.text);

    expect(cited).toContain('průměrná hrubá měsíční mzda klesla o 0,1 %');
    expect(cited).not.toContain('o −');
  });

  it('says that the own value fell while the wage grew (real data 2022 → 2025)', async () => {
    // 50 000 → 46 000 Kč is −8,0 %; wage 39 932 → 48 670 Kč is +21,9 %.
    const search = `?mode=growth&values=2022:50000,2025:46000&target=2025&data=${REAL}`;
    const { texts } = raiseOf(await modelOf(search));

    expect(texts.compareLine).toBe('Vaše hodnota klesla, zatímco průměrná mzda vzrostla.');
    expect(plain(texts.summary)).toContain(
      'v letech 2022–2025 zadaná částka klesla o 8,0 % a průměrná hrubá měsíční mzda vzrostla o 21,9 %',
    );
  });
});
