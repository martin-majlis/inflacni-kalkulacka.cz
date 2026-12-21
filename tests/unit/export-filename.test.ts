/** The name of the file with the picture of a chart (UC-09): from the result, ASCII only. */
import { describe, expect, it } from 'vitest';
import { exportFilename } from '../../src/ui/export-filename';

describe('exportFilename', () => {
  it.each<[string, number, string]>([
    ['2 145 Kč', 2025, 'inflacni-kalkulacka-2145-kc-2025.png'],
    ['1 234 567 Kč', 2024, 'inflacni-kalkulacka-1234567-kc-2024.png'],
    ['+23,5 %', 2025, 'inflacni-kalkulacka-plus-23-5-procent-2025.png'],
    ['−4,1 %', 2020, 'inflacni-kalkulacka-minus-4-1-procent-2020.png'],
    ['Žluťoučký kůň', 2025, 'inflacni-kalkulacka-zlutoucky-kun-2025.png'],
  ])('names the file of %s in %i', (headline, target, name) => {
    expect(exportFilename(headline, target)).toBe(name);
  });

  it('has the extension of the file', () => {
    expect(exportFilename('2 145 Kč', 2025, 'csv')).toBe('inflacni-kalkulacka-2145-kc-2025.csv');
  });

  it('keeps to ASCII letters, digits and hyphens, and stays short', () => {
    const name = exportFilename(`${'Ř/ž: '.repeat(40)}Kč`, 2025);

    expect(name).toMatch(/^[a-z0-9-]+\.png$/u);
    expect(name.length).toBeLessThan(90);
    expect(name).not.toContain('--');
  });
});
