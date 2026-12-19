/** Examples of the page `/priklady/`: the top picks of docs/examples-research.md (chapter 3). */
import { BREAD } from './bread';
import { ELECTRICITY } from './electricity';
import { FLATS } from './flats';
import { MINIMUM_WAGE } from './minimum-wage';
import { PENSION } from './pension';
import { PETROL } from './petrol';
import { SECTOR_WAGES } from './sector-wages';
import type { Example } from './types';

/** Order of the research: minimum wage, pension, wages, flats, petrol, electricity, bread. */
const EXAMPLES: readonly Example[] = [
  MINIMUM_WAGE,
  PENSION,
  SECTOR_WAGES,
  FLATS,
  PETROL,
  ELECTRICITY,
  BREAD,
];

export { EXAMPLES };
export { DATA_VERSION } from './sources';
export type { Example, ExampleLink } from './types';
