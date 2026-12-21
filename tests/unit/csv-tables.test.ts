/** The tables of the CSV file have nothing to say without a result (UC-09). */
import { describe, expect, it } from 'vitest';
import { TABLES } from '../../src/ui/csv-tables';
import type { ViewModel } from '../../src/ui/store';

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only the missing state is read
const NO_RESULT = { parsed: { state: undefined }, series: [], query: '' } as unknown as ViewModel;

describe('the tables', () => {
  it.each(['single', 'multi', 'growth'] as const)(
    'gives nothing for %s without a state',
    (mode) => {
      expect(TABLES[mode](NO_RESULT)).toBeUndefined();
    },
  );
});
