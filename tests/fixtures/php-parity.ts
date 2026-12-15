import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Parity table (php-parity.json): output of the legacy www/Calculator.php,
 * `Calculator::conversionTable(amount, from)[to]`, generated with PHP 8.6 (docker php:cli).
 * The PHP sources are in the git tag `legacy-php-final`.
 */
interface PhpParityCase {
  readonly amount: number;
  readonly from: number;
  readonly to: number;
  /** VALUE_PURCHASE, unrounded. */
  readonly result: number;
  /** COEF_PURCHASE. */
  readonly k: number;
  /** PHP round(VALUE_PURCHASE). */
  readonly rounded: number;
}

const parsed: unknown = JSON.parse(
  await readFile(join(import.meta.dirname, 'php-parity.json'), 'utf8'),
);
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
const PHP_PARITY = parsed as readonly PhpParityCase[];

export { PHP_PARITY };
