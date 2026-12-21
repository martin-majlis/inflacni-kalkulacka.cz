/** The wrapping of the text of the picture of a chart (UC-09). */
import { describe, expect, it } from 'vitest';
import { wrapText, wrapUrl } from '../../src/chart/wrap';

/** Every character is 10 wide. */
const measure = (text: string): number => text.length * 10;

describe('wrapUrl', () => {
  it('breaks after an ampersand and cuts what is still too long', () => {
    expect(wrapUrl('http://a/?x=1&y=2&z=3', 150, measure)).toStrictEqual([
      'http://a/?x=1&',
      'y=2&z=3',
    ]);
    expect(wrapUrl('http://a/?x=12&y=2026-12-14', 130, measure)).toStrictEqual([
      'http://a/?',
      'x=12&',
      'y=2026-12-14',
    ]);
    expect(wrapUrl('abcdefghij', 40, measure)).toStrictEqual(['abcd', 'efgh', 'ij']);
  });
});

describe('wrapText', () => {
  it('keeps an amount with a no-break space together', () => {
    expect(wrapText('aaa 48\u00A0971\u00A0Kč', 100, measure)).toStrictEqual([
      'aaa',
      '48\u00A0971\u00A0Kč',
    ]);
  });

  it('breaks the text between words', () => {
    expect(wrapText('aaa bbb ccc', 70, measure)).toStrictEqual(['aaa bbb', 'ccc']);
  });

  it('cuts an address that has no place to break at', () => {
    expect(wrapText('see https://example.org/long', 80, measure)).toStrictEqual([
      'see',
      'https://',
      'example.',
      'org/long',
    ]);
  });

  it('gives no line for an empty text', () => {
    expect(wrapText('  ', 80, measure)).toStrictEqual([]);
  });
});
