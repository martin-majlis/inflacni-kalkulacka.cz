// Guards against truncated or damaged inputs (docs/data-update.md). The completeness checks are
// strict; the value bounds can be switched off with --allow-unusual.

/** First annual row of CEN0101H and of MZDR. */
const CPI_FIRST_YEAR = 1997;
const WAGE_FIRST_YEAR = 2000;
/** ČSÚ publishes the wage of a year in March; from this month on it must be in the CSV. */
const WAGE_PUBLISHED_BY_MONTH = 4;

interface Range {
  readonly min: number;
  readonly max: number;
}

/** Annual inflation in %; the Czech history since 1993 is 0.1 to 20.8. */
const RATE: Range = { min: -5, max: 25 };
/** Average gross monthly wage in CZK; 13 219 in 2000. */
const WAGE: Range = { min: 10_000, max: 200_000 };
/** Year-on-year change of the wage in %. */
const WAGE_CHANGE: Range = { min: -10, max: 25 };

const HINT = 'check the source; if the value is right, use --allow-unusual';

function checkRange(value: number, { min, max }: Range, what: string): void {
  if (value < min || value > max) {
    throw new Error(`${what} is ${value}, outside ${min} to ${max}; ${HINT}`);
  }
}

function checkRates(rates: Iterable<readonly [number, number]>, what: string): void {
  for (const [year, rate] of rates) {
    checkRange(rate, RATE, `${what}: the rate of ${year}`);
  }
}

function checkWages(wages: ReadonlyMap<number, number>): void {
  for (const [year, wage] of wages) {
    checkRange(wage, WAGE, `wage: the value of ${year}`);
    const before = wages.get(year - 1);
    if (before !== undefined) {
      const change = Math.round((wage / before - 1) * 1000) / 10;
      checkRange(change, WAGE_CHANGE, `wage: the change in ${year} in %`);
    }
  }
}

/** A CSV without the early years would silently keep old values. */
function checkCpiCoverage(rates: ReadonlyMap<number, number>): void {
  const first = Math.min(...rates.keys());
  if (first > CPI_FIRST_YEAR) {
    throw new Error(`CPI: the CSV starts in ${first}, not ${CPI_FIRST_YEAR}; is it complete?`);
  }
}

/** The CSV must hold the whole series up to the last year published by `date`. */
function checkWageCoverage(wages: ReadonlyMap<number, number>, date: string): void {
  const first = Math.min(...wages.keys());
  const last = Math.max(...wages.keys());
  const [year = 0, month = 0] = date.split('-').map(Number);
  const expected = year - (month < WAGE_PUBLISHED_BY_MONTH ? 2 : 1);
  if (first !== WAGE_FIRST_YEAR || last < expected) {
    throw new Error(
      `wage: the CSV covers ${first}–${last}, expected ${WAGE_FIRST_YEAR} to at least ${expected}; is it complete?`,
    );
  }
}

export { checkCpiCoverage, checkRates, checkWageCoverage, checkWages };
