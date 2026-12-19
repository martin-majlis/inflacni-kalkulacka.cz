/** The hidden live region never keeps a result after an error and reads the corrected one (IKA-93). */
import { describe, expect, it, vi } from 'vitest';
import { ANNOUNCE_DELAY_MS, announcer } from '../../src/ui/single-result';
import { find, openPage } from '../fixtures/page';

/** The region of the scenario that is shown (the others are in the page, hidden). */
const live = (): string => find('[role="status"].visually-hidden:not([hidden] *)').textContent;

describe('announcer', () => {
  it('clears at once on an empty message and reads the same result again after it', () =>
    timed(() => {
      const region = document.createElement('p');
      const announce = announcer(region);
      announce('first');
      announce('second');
      vi.advanceTimersByTime(ANNOUNCE_DELAY_MS);

      expect(region.textContent).toBe('second');

      announce('');

      expect(region.textContent).toBe('');

      announce('second');
      vi.advanceTimersByTime(ANNOUNCE_DELAY_MS);

      expect(region.textContent).toBe('second');
    }));

  it('drops a pending message when an error comes', () =>
    timed(() => {
      const region = document.createElement('p');
      const announce = announcer(region);
      announce('first');
      announce('second');
      announce('');
      vi.advanceTimersByTime(ANNOUNCE_DELAY_MS * 2);

      expect(region.textContent).toBe('');
    }));
});

/** Runs a test body under fake timers (only the announcement delay is faked). */
async function timed(body: () => Promise<void> | void): Promise<void> {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    await body();
  } finally {
    vi.useRealTimers();
  }
}

type Step = readonly [selector: string, type: string, value: string];
interface Scenario {
  readonly name: string;
  readonly query: string;
  readonly change: Step;
  readonly bad: Step;
  readonly good: Step;
}

const SCENARIOS: readonly Scenario[] = [
  {
    name: 'single',
    query: '?mode=single&value=1000&year=2000&target=2005',
    change: ['#single-value', 'input', '2000'],
    bad: ['#single-year', 'change', '1980'],
    good: ['#single-year', 'change', '2000'],
  },
  {
    name: 'multi',
    query: '?mode=multi&values=2000:5000,2001:7000&target=2005',
    change: ['#multi-target', 'change', '2004'],
    bad: ['#multi-target', 'change', '1800'],
    good: ['#multi-target', 'change', '2005'],
  },
  {
    name: 'growth',
    query: '?mode=growth&values=2015:30000,2025:46000',
    change: ['#growth-amount-a', 'input', '31000'],
    bad: ['#growth-year-a', 'change', '1900'],
    good: ['#growth-year-a', 'change', '2015'],
  },
];

describe.each(SCENARIOS)('live region of $name', ({ query, change, bad, good }) => {
  it('is emptied by an error, silent while it lasts and reads the corrected result', () =>
    timed(async () => {
      const { fire } = await openPage(query);

      await fire(...change);
      vi.advanceTimersByTime(ANNOUNCE_DELAY_MS);
      const result = live();

      expect(result).not.toBe('');

      await fire(...bad);

      expect(live()).toBe('');

      await fire(...bad);
      vi.advanceTimersByTime(ANNOUNCE_DELAY_MS * 2);

      expect(live()).toBe('');

      await fire(...good);
      vi.advanceTimersByTime(ANNOUNCE_DELAY_MS);

      expect(live()).not.toBe('');
    }));
});
