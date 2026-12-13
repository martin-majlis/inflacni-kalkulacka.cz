import { describe, expect, it } from 'vitest';
import { mergeEntries } from '../../src/calc/multi';
import type { Entry } from '../../src/calc/multi';
import { canonicalValues, parseCanonicalValues } from '../../src/url/values';

const canon = (text: string): string => canonicalValues(parseCanonicalValues(text).entries);

/** Small deterministic PRNG (mulberry32), so failures are reproducible. */
function prng(seed: number): () => number {
  let s = seed;
  return () => {
    s = Math.trunc(s + 1_831_565_813);
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

describe('round trip', () => {
  it('parse(canonical(x)) equals the merged x for random inputs', () => {
    const random = prng(20_261_214);
    for (let round = 0; round < 300; round += 1) {
      const count = 1 + Math.floor(random() * 30);
      const entries: Entry[] = Array.from({ length: count }, () => ({
        year: 1993 + Math.floor(random() * 15),
        amount: (Math.floor(random() * 40) - 10) * 0.25,
      }));
      const text = canonicalValues(entries);
      const back = parseCanonicalValues(text);

      expect(back.errors).toStrictEqual([]);
      expect(mergeEntries(back.entries).map((e) => e.year)).toStrictEqual(
        mergeEntries(entries).map((e) => e.year),
      );
      expect(canonicalValues(back.entries)).toBe(text);
    }
  });

  it('serialises, parses and re-serialises to the same string', () => {
    for (const text of [
      '2000-2026:1000',
      '2000:1000,2001:1200.5,2005:-300',
      '2000-2004:1,2005:2',
    ]) {
      expect(canon(text)).toBe(text);
    }
  });
});
