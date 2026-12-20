/** Input of the page of examples (UC-13 follow-up, IKA-113): raw values with their sources. */

interface Point {
  readonly year: number;
  /** Amount as it is published (or derived, see `Example.derived`), in the unit of the example. */
  readonly amount: number;
}

interface LinkBase {
  /** Stable name of the link, for tests and anchors. */
  readonly id: string;
  /** What this variant compares, shown above the link. */
  readonly label: string;
  /** `cpi`: the real change against inflation; `wage`: against the average wage. */
  readonly series: 'cpi' | 'wage';
  /** Title and description of the calculation (`title`, `desc` of the link; 80 and 300 chars). */
  readonly title: string;
  readonly desc: string;
  /** Visible note under the label, e.g. that the values are derived by the author of the page. */
  readonly note?: string;
}

/** `mode=growth`: exactly two values, the calculator shows the change between them. */
interface GrowthLink extends LinkBase {
  readonly mode?: 'growth';
  readonly values: readonly [Point, Point];
}

/** `mode=multi`: any number of values, the calculator shows their sum in prices of the target. */
interface MultiLink extends LinkBase {
  readonly mode: 'multi';
  readonly values: readonly Point[];
}

/** `mode=rent` (IKA-98): `amount` rent after the raise of the year `year`, raised up to `target`. */
interface RentLink extends LinkBase {
  readonly mode: 'rent';
  readonly series: 'cpi';
  readonly amount: number;
  readonly year: number;
}

type ExampleLink = GrowthLink | MultiLink | RentLink;

interface Licence {
  readonly text: string;
  readonly url?: string;
}

interface ExampleSource {
  readonly institution: string;
  readonly name: string;
  readonly url: string;
  /** ISO date the file or page was downloaded and checked. */
  readonly retrieved: string;
  readonly licence: Licence;
}

interface Example {
  readonly id: string;
  /** `budget`: listed under the heading of the public budget examples. */
  readonly group?: 'budget';
  readonly title: string;
  /** Two or three neutral sentences about what the example shows. */
  readonly shows: string;
  /** Unit of the values as shown next to them: `Kč/l`, `Kč/MWh`. */
  readonly unit: string;
  /** What exactly one value is (unit, month, definition). */
  readonly definition: string;
  readonly sources: readonly ExampleSource[];
  /** Set when the values are derived from the published ones (annual average and the like). */
  readonly derived?: string;
  /** Caveats of the research, shown with the example. */
  readonly caveats: readonly string[];
  /** Year in whose prices the amounts are compared. */
  readonly target: number;
  readonly links: readonly ExampleLink[];
}

export type {
  Example,
  ExampleLink,
  GrowthLink,
  MultiLink,
  Point,
  RentLink,
  ExampleSource,
  Licence,
};
