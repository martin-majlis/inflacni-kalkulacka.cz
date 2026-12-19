/**
 * "Stačilo zvýšení?" (IKA-97), with V0 consumer prices and the synthetic wage of TEST-W
 * (W(2015) = 28 000, W(2025) = 40 000, so +42,857 %). k(2015 → 2025) = 1,5550466, hence
 * 30 000 Kč needs 46 651 Kč, which is 55,5 % more.
 */
import { describe, expect, it } from 'vitest';
import { citationOf } from '../../src/ui/citation-model';
import { exportInfoOf } from '../../src/ui/export-model';
import { growthView } from '../../src/ui/growth-model';
import { raiseView } from '../../src/ui/raise-model';
import { raiseBlock } from '../../src/ui/steps';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { loader, V0 } from '../fixtures/v0-app';
import { loaderWith, TEST_W } from './series-load-helpers';
import { defined } from './url-helpers';

const plain = (text: string | null | undefined): string => (text ?? '').replaceAll(' ', ' ');

async function modelOf(search: string, withWage = true): Promise<ViewModel> {
  const seen: ViewModel[] = [];
  const store = createStore({
    loader: withWage ? loaderWith() : loader,
  });
  store.subscribe((model) => {
    seen.push(model);
  });
  await store.load(search);
  return defined(seen.at(-1));
}

const link = (values: string, extra = ''): string =>
  `?mode=growth&values=${values}&target=2025&data=${TEST_W}${extra}`;

/** The comparison of a link; fails when there is none. */
async function raiseOf(search: string, withWage = true) {
  const found = raiseView(await modelOf(search, withWage));
  return defined(found ?? undefined);
}

const GOOD = link('2015:30000,2025:46000');

describe('raise comparison', () => {
  it('names the amount that keeps the purchasing power (AC-1)', async () => {
    const { raised, texts } = await raiseOf(GOOD);

    expect(raised.neededAmount).toBeCloseTo(46_651.4, 1);
    expect(raised.neededExtraPct).toBeCloseTo(55.5, 1);
    expect(raised.shortfall).toBeCloseTo(651.4, 1);
    expect(plain(texts.neededLine)).toBe(
      'Aby si 30 000 Kč z roku 2015 udrželo kupní sílu, bylo by v roce 2025 potřeba 46 651 Kč, tedy o 55,5 % víc. Máte 46 000 Kč. To je o 651 Kč méně.',
    );
  });

  it('compares with the average wage over the same years', async () => {
    const { raised, texts } = await raiseOf(GOOD);

    expect(raised.wage?.pct).toBeCloseTo((40_000 / 28_000 - 1) * 100, 10);
    expect(plain(texts.wageLine)).toBe(
      'Průměrná hrubá měsíční mzda vzrostla ve stejném období z 28 000 Kč na 40 000 Kč, tedy o 42,9 %.',
    );
    expect(texts.compareLine).toBe('Vaše hodnota rostla rychleji než průměrná mzda.');
  });

  it('says that the average is not personal and what the wage is (AC-4)', async () => {
    const { texts } = await raiseOf(GOOD);

    expect(texts.caveat).toContain('Průměrná inflace není vaše osobní inflace');
    expect(texts.caveat).toContain('hrubá mzda');
    expect(texts.caveat).toContain('Není to medián ani čistá mzda');
  });

  it('says that the value grew slower than the wage and fell short', async () => {
    const { texts, raised } = await raiseOf(link('2015:30000,2025:36000'));

    expect(raised.shortfall).toBeCloseTo(10_651.4, 1);
    expect(texts.compareLine).toBe('Vaše hodnota rostla pomaleji než průměrná mzda.');
  });

  it('says that more than needed was received', async () => {
    const { texts } = await raiseOf(link('2015:30000,2025:60000'));

    expect(plain(texts.neededLine)).toContain('To je o 13 349 Kč více.');
  });

  it('leaves the wage out, without extrapolating, where it does not cover both years (AC-2)', async () => {
    const { texts, raised } = await raiseOf(link('1996:1000,2025:3000'));

    expect(raised.wage).toBeNull();
    expect(texts.wageLine).toBeNull();
    expect(texts.heading).toBe('Srovnání s cenami');
    expect(texts.caveat).not.toContain('medián');
  });

  it('is there with prices only, in a data version without a wage', async () => {
    const search = `?mode=growth&values=2015:30000,2025:46000&data=${V0}`;
    const { raised, texts } = await raiseOf(search, false);

    expect(raised.wage).toBeNull();
    expect(plain(texts.neededLine)).toContain('46 651 Kč');
  });

  it.each([
    ['the wage series', link('2015:30000,2025:46000', '&series=wage')],
    ['one year', link('2025:30000,2025:46000')],
    ['a zero value', link('2015:0,2025:46000')],
  ])('is not shown for %s', async (_name, search) => {
    expect(raiseView(await modelOf(search))).toBeNull();
  });

  it('marks the dependence on an estimate of inflation (AC-3)', async () => {
    const search = `?mode=growth&values=2025:30000,2026:31000&target=2026&data=${V0}`;
    const model = await modelOf(search, false);
    const view = defined(growthView(model));

    expect(raiseView(model)?.texts.neededLine).toContain('podle odhadu inflace');
    expect(view.texts.forecastNote?.label).toBe('odhad');
  });

  it('is in the citation, with both sources (AC-5)', async () => {
    const model = await modelOf(GOOD);
    const citation = plain(citationOf(model, 'https://inflacni-kalkulacka.cz/?x')?.text);

    expect(citation).toContain('Pro zachování kupní síly bylo potřeba 46 651 Kč');
    expect(citation).toContain('průměrná hrubá měsíční mzda vzrostla o 42,9 %');
    expect(citation).toContain('Test, TEST-W');
  });

  it('is in the picture, with the source of the wage', async () => {
    const picture = defined(exportInfoOf(await modelOf(GOOD), 'https://inflacni-kalkulacka.cz/?x'));
    const sources = picture.content.source.map((line) => plain(line));

    expect(plain(picture.content.sentence)).toContain('potřeba 46 651 Kč');
    expect(sources).toContain('Průměrná hrubá měsíční mzda: Test');
  });

  it('shows the needed amount and the wage change in the steps', async () => {
    const model = await modelOf(GOOD);
    const view = defined(growthView(model));
    const wage = { name: 'Průměrná hrubá měsíční mzda', from: 28_000, to: 40_000 };
    const { lines } = raiseBlock(view.file, view.result, { years: [2015, 2025], wage });
    const shown = lines.map((line) => plain(line));

    expect(shown[0]).toBe(
      'Potřebná částka v roce 2025: 30 000 Kč × 1,55504662 = 46 651,40 Kč, po zaokrouhlení 46 651 Kč.',
    );
    expect(shown[1]).toBe(
      'Průměrná hrubá měsíční mzda: 40 000 Kč (2025) / 28 000 Kč (2015) − 1 = +42,9 %.',
    );
  });
});
