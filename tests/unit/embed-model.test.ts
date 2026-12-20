/** What the embed shows for each scenario, and for a query that has no result (UC-10). */
import { describe, expect, it } from 'vitest';
import { embedView } from '../../src/embed/model';
import type { EmbedErrors, EmbedResult } from '../../src/embed/model';
import type { ViewModel } from '../../src/ui/store';
import { modelOf, OLD, plain, QUERIES } from './embed-helpers';

const HREF = 'https://example.org/beta/embed/?theme=dark';

async function resultOf(search: string): Promise<EmbedResult> {
  const view = embedView(await modelOf(search), HREF);
  if (view.kind !== 'result') {
    throw new Error('expected a result');
  }
  return view;
}

function errorsIn(model: ViewModel): EmbedErrors {
  const view = embedView(model, HREF);
  if (view.kind !== 'errors') {
    throw new Error('expected errors');
  }
  return view;
}

const errorsOf = async (search: string): Promise<EmbedErrors> => errorsIn(await modelOf(search));

describe('embedView of a result', () => {
  it('has the number and the sentence of the calculator', async () => {
    const view = await resultOf(QUERIES.single);

    expect(plain(view.headline)).toBe('2 145 Kč');
    expect(view.label).not.toBe('');
    expect(view.sentence).toContain('2025');
    expect(view.tag).toBeNull();
  });

  it('names the source and the data version', async () => {
    const { source } = await resultOf(QUERIES.single);

    expect(source).toContain('Zdroj: ');
    expect(source).toContain(OLD);
  });

  it('opens the same state in the calculator, at the path without embed/', async () => {
    const { open } = await resultOf(QUERIES.single);

    expect(open).toBe(`https://example.org/beta/${QUERIES.single}`);
  });

  it('keeps the title and the description of the link in the address', async () => {
    const { open } = await resultOf(`${QUERIES.single}&title=Plat&desc=Babi%C4%8Dka`);

    expect(new URL(open).searchParams.get('title')).toBe('Plat');
    expect(new URL(open).searchParams.get('desc')).toBe('Babička');
  });

  it('names the sums of the multi scenario', async () => {
    const view = await resultOf(QUERIES.multi);

    expect(view.label).toBe('Součet částek');
    expect(view.headline).not.toBe('');
  });

  it('names the period of the real change', async () => {
    const view = await resultOf(QUERIES.growth);

    expect(view.label).toContain('2015');
    expect(view.sentence).not.toBe('');
  });

  it('marks a number that rests on a forecast', async () => {
    const view = await resultOf(QUERIES.single.replace('target=2025', 'target=2033'));

    expect(view.tag).toBe('odhad');
  });
});

describe('embedView of a query without a result', () => {
  it.each([
    ['one amount', '?year=abc&value=xyz'],
    ['amounts by year', '?mode=multi&values=abc&target=2025'],
    ['real change', '?mode=growth&values=2015:abc,1800:1'],
  ])('explains the errors of %s as the calculator does', async (_name, search) => {
    const view = await errorsOf(search);

    expect(view.messages.length).toBeGreaterThan(0);
    expect(view.open).toBe(`https://example.org/beta/${search}`);
  });

  it('sends to the calculator when no message tells why there is no result', async () => {
    const model = await modelOf(QUERIES.single);
    const parsed = { ...model.parsed, state: undefined, errors: [] };

    const view = errorsIn({ ...model, result: undefined, parsed });

    expect(view.messages.map(({ text }) => text)).toStrictEqual([
      'Pro toto zadání nejde výsledek spočítat. Otevřete ho v kalkulačce.',
    ]);
  });
});
