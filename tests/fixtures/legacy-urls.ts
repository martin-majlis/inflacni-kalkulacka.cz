import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/** What www/index.php rendered as the "Nakup" sentence (whole CZK, as PHP prints round()). */
interface LegacyMain {
  readonly target: number;
  /** Input amount (single) or the sum of all amounts (multi), rounded. */
  readonly nominal: number;
  /** "Nakup": the amount in target-year prices, rounded. This is the main result. */
  readonly purchase: number;
  /** "Uspory" (old, inconsistent metric; the new app does not reproduce it). */
  readonly saving: number;
}

/** Parsed inputs and behaviour of the real legacy page. */
interface LegacyPhp {
  /** Tab opened by the old page (`values` present, even empty, plus `target` opens "multi"). */
  readonly tab: 'single' | 'multi';
  readonly status: number;
  readonly response: 'html' | 'json' | 'redirect' | 'fatal';
  readonly errors: readonly string[];
  /** Year after PHP defaulting; null when PHP crashed. */
  readonly year: number | null;
  readonly target: number | null;
  /** Parsed `value`, null when invalid or PHP crashed. */
  readonly value: number | null;
  /** Parsed `values` rows, null when invalid or PHP crashed. */
  readonly values: readonly { readonly year: number; readonly value: number }[] | null;
  readonly single: LegacyMain | null;
  readonly multi: LegacyMain | null;
}

/**
 * Golden record (legacy-urls.json), generated from scripts/legacy-urls.list by
 * `scripts/legacy-golden.php`, which was removed with the PHP site (git tag `legacy-php-final`);
 * the committed output is now the reference. `expectedMode` and `expectedCanonicalQuery` are derived by hand
 * (use-cases 4.5, 6.2); `expectedMain` is the PHP "Nakup" (null when PHP reports an error).
 */
interface LegacyUrlCase {
  /** Query string without the leading `?` (may be empty). */
  readonly query: string;
  readonly expectedMode: 'single' | 'multi';
  /** Canonical query for data version V0; null when the URL must show an error. */
  readonly expectedCanonicalQuery: string | null;
  readonly expectedMain: number | null;
  readonly note: string;
  readonly php: LegacyPhp;
}

const parsed: unknown = JSON.parse(
  await readFile(join(import.meta.dirname, 'legacy-urls.json'), 'utf8'),
);
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
const LEGACY_URLS = parsed as readonly LegacyUrlCase[];

export { LEGACY_URLS };
