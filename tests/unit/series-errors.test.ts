/** UC-07 with UC-12: a series that cannot be used never gives a result. */
import { describe, expect, it } from 'vitest';
import { describeError } from '../../src/texts/errors';
import { V0_ID } from '../fixtures/v0';
import { TEST_W, expressWageLoader, open, spaced } from './series-load-helpers';

const PAIR = 'growth&values=2000:1000,2025:3000';

async function messages(query: string, loader?: Parameters<typeof open>[1]) {
  const { parsed, series } = await open(query, loader);

  expect(parsed.state).toBeUndefined();

  const name = (id: string): string => series.find((file) => file.id === id)?.name ?? id;
  return parsed.errors.map((error) => {
    const message = describeError(error, name);
    const { field, fix } = message;
    return { code: error.code, field, text: spaced(message.text), fix };
  });
}

const codes = async (query: string, loader?: Parameters<typeof open>[1]) => {
  const found = await messages(query, loader);
  return found.map((message) => message.code);
};

describe('errors of series', () => {
  it('rejects a target after the last year of wages, though CPI goes on (AC-07.8)', async () => {
    const found = await messages(
      `mode=single&series=wage&value=1000&year=2000&target=2026&data=${TEST_W}`,
    );

    expect(found).toStrictEqual([
      {
        code: 'YEAR_OUT_OF_RANGE',
        field: 'target',
        text: 'Rok 2026 není podporován. Data řady Průměrná hrubá měsíční mzda jsou v této datové verzi k dispozici pro roky 2000–2025.',
        fix: { label: 'Použít rok 2025', param: 'target', value: '2025' },
      },
    ]);
  });

  it.each([
    'mode=multi&series=wage&values=1999:1000&target=2025',
    'mode=growth&series=wage&values=2000:1000,2026:3000',
  ])('checks the years of %s against the chosen series', async (query) => {
    await expect(codes(`${query}&data=${TEST_W}`)).resolves.toStrictEqual(['YEAR_OUT_OF_RANGE']);
  });

  it.each(['single', 'multi&values=2000:1000', PAIR])(
    'offers the oldest version with the series for mode=%s with V0',
    async (mode) => {
      const found = await messages(`mode=${mode}&series=wage&data=${V0_ID}`);

      expect(found).toStrictEqual([
        {
          code: 'SERIES_NOT_IN_VERSION',
          field: 'series',
          text: 'Řada wage v této datové verzi není k dispozici. Je k dispozici od datové verze 20. 12. 2026.',
          fix: { label: 'Použít novější verzi', param: 'data', value: TEST_W },
        },
      ]);
    },
  );

  it.each(['bogus', 'min_wage'])('computes nothing for the unknown series %s', async (series) => {
    await expect(codes(`mode=single&series=${series}&data=${TEST_W}`)).resolves.toStrictEqual([
      'UNKNOWN_VALUE',
    ]);
  });

  it.each(['single', 'multi&values=2000:1000', PAIR])(
    'computes nothing in mode=%s for a series usable only for multiples (AC-07.2)',
    async (mode) => {
      const query = `mode=${mode}&series=wage&data=${TEST_W}`;

      await expect(codes(query, expressWageLoader())).resolves.toStrictEqual(['UNKNOWN_VALUE']);
    },
  );
});
