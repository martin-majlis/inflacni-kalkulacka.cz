import { describe, expect, it } from 'vitest';
import { toCanonicalQuery } from '../../src/url/serialise';
import { parseQuery } from '../../src/url/state';
import { DESC_LIMIT, TITLE_LIMIT, cleanText } from '../../src/url/text';
import { V0_ID } from '../fixtures/v0';
import { contextFor, defined } from './url-helpers';

const BASE = `mode=single&value=1000&year=2000&target=2020&data=${V0_ID}`;
const read = (extra: string) => {
  const query = `${BASE}&${extra}`;
  return parseQuery(query, contextFor(query));
};

const RLO = '\u202E';
const ZERO_WIDTH_SPACE = '\u200B';
const BOM = '\uFEFF';
const LRI = '\u2066';
const PRIVATE_USE = '\uE000';
const NEXT_LINE = '\u0085';
const LINE_SEPARATOR = '\u2028';
const HANGUL_FILLER = '\u3164';
const BRAILLE_BLANK = '\u2800';
const PARAGRAPH_SEPARATOR = '\u2029';

describe('cleanText', () => {
  it('is undefined for nothing, for blanks and for invisible characters only', () => {
    expect(cleanText(undefined, 10)).toBeUndefined();
    expect(cleanText('  \n\t ', 10)).toBeUndefined();
    expect(cleanText(`${RLO}${ZERO_WIDTH_SPACE}${BOM}`, 10)).toBeUndefined();
  });

  it('keeps Czech diacritics and collapses whitespace to single spaces', () => {
    expect(cleanText('  Hrubá   mzda\nmé\tbabičky  ', 80)).toBe('Hrubá mzda mé babičky');
  });

  it('removes control, bidi, zero-width and private use characters', () => {
    const dirty = `a\u0000b\u0007c${RLO}d${LRI}e${ZERO_WIDTH_SPACE}f${PRIVATE_USE}`;

    expect(cleanText(dirty, 80)).toBe('a b cdef');
    expect(cleanText(`g${NEXT_LINE}h`, 80)).toBe('g h');
  });

  it('treats line and paragraph separators as spaces', () => {
    const lines = `a${LINE_SEPARATOR}b${PARAGRAPH_SEPARATOR}c`;

    expect(cleanText(lines, 80)).toBe('a b c');
  });

  it('removes lone surrogates', () => {
    expect(cleanText('a\uD800b', 80)).toBe('ab');
  });

  it('cuts by characters, not by UTF-16 units, and trims after the cut', () => {
    expect(cleanText('😀'.repeat(10), 3)).toBe('😀😀😀');
    expect(cleanText('abc def', 4)).toBe('abc');
  });

  it.each([
    ` ${'ě'.repeat(100)} ${RLO} x`,
    `a ${ZERO_WIDTH_SPACE} b`,
    `a${ZERO_WIDTH_SPACE} ${ZERO_WIDTH_SPACE}b`,
    `a ${HANGUL_FILLER} b`,
    `${BRAILLE_BLANK}${HANGUL_FILLER} x`,
    'e\u0301'.repeat(60),
    '😀'.repeat(90),
    `${'a'.repeat(79)}e\u0301 tail`,
    `a ${NEXT_LINE} ${LINE_SEPARATOR}${BOM} b`,
  ])('is idempotent and stable through the URL for %j', (raw) => {
    const cleaned = cleanText(raw, TITLE_LIMIT);
    const once = read(`title=${encodeURIComponent(raw)}`).state;
    const query = toCanonicalQuery(defined(once));
    const twice = parseQuery(query, contextFor(query)).state;

    expect(cleanText(cleaned, TITLE_LIMIT)).toBe(cleaned);
    expect(twice?.title).toBe(once?.title);
    expect(toCanonicalQuery(defined(twice))).toBe(query);
  });

  it('leaves no double space where an invisible character was between spaces', () => {
    expect(cleanText(`a ${ZERO_WIDTH_SPACE} b`, 10)).toBe('a b');
  });

  it('is undefined for text that only looks blank', () => {
    expect(cleanText(`${HANGUL_FILLER}${BRAILLE_BLANK} `, 10)).toBeUndefined();
  });

  it('never cuts a letter from its accents', () => {
    expect(cleanText(`${'a'.repeat(9)}x\u0301`, 10)).toBe('a'.repeat(9));
    expect(cleanText(`${'a'.repeat(8)}x\u0301`, 10)).toBe(`${'a'.repeat(8)}x\u0301`);
  });
});

describe('title and desc in the URL', () => {
  it('are read into the state and absent without the parameters', () => {
    const state = defined(read('title=Důchod&desc=V%20roce%202010').state);

    expect(state.title).toBe('Důchod');
    expect(state.desc).toBe('V roce 2010');

    const plain = defined(read('').state);

    expect(plain).not.toHaveProperty('title');
    expect(plain).not.toHaveProperty('desc');
  });

  it('are no unknown parameters and no errors', () => {
    const parsed = read('title=A&desc=B');

    expect(parsed.errors).toStrictEqual([]);
    expect(parsed.unknownParams).toStrictEqual([]);
  });

  it('are cut at the limits', () => {
    const state = defined(read(`title=${'a'.repeat(500)}&desc=${'b'.repeat(2000)}`).state);

    expect(state.title).toHaveLength(TITLE_LIMIT);
    expect(state.desc).toHaveLength(DESC_LIMIT);
  });

  it('with only blanks are dropped', () => {
    const state = defined(read('title=%20%20&desc=%0A').state);

    expect(state).not.toHaveProperty('title');
    expect(state).not.toHaveProperty('desc');
  });

  it('are written after view and before data, as ASCII', () => {
    const state = defined(read('desc=Řeka%20%26%20<b>&view=drawer&title=Mzda%20babičky').state);
    const query = toCanonicalQuery(state);

    expect(query).toBe(
      `mode=single&value=1000&year=2000&target=2020&view=drawer&title=Mzda%20babi%C4%8Dky&desc=%C5%98eka%20%26%20%3Cb%3E&data=${V0_ID}`,
    );
    expect(query).toMatch(/^[\w\-.~%&=:,]*$/u);
  });

  it('survive a round trip', () => {
    const state = defined(read('title=Žluťoučký%20kůň&desc=Popis%2C%20a%3A%20b').state);
    const query = toCanonicalQuery(state);
    const again = defined(parseQuery(query, contextFor(query)).state);

    expect(again).toStrictEqual(state);
    expect(toCanonicalQuery(again)).toBe(query);
  });

  it('round-trip in the multi and growth scenarios', () => {
    const multi = `mode=multi&values=2000:100,2001:200&target=2020&title=T&desc=D&data=${V0_ID}`;
    const growth = `mode=growth&values=2000:100,2010:200&target=2010&title=T&desc=D&data=${V0_ID}`;
    for (const query of [multi, growth]) {
      const state = defined(parseQuery(query, contextFor(query)).state);

      expect(state.title).toBe('T');
      expect(toCanonicalQuery(state)).toBe(query);
    }
  });

  it('uses the first of a repeated parameter', () => {
    expect(defined(read('title=A&title=B').state).title).toBe('A');
  });

  it('keeps hostile text as text and takes nothing from it', () => {
    const hostile = '<img src=x onerror=alert(1)>"\'><script>alert(1)</script>&data=2000-01-01';
    const state = defined(read(`title=${encodeURIComponent(hostile)}`).state);

    expect(state.title).toBe(hostile.slice(0, TITLE_LIMIT));
    expect(state.data).toBe(V0_ID);

    const query = toCanonicalQuery(state);

    expect(query).not.toMatch(/[<>"']/u);

    const again = defined(parseQuery(query, contextFor(query)).state);

    expect(again).toStrictEqual(state);
  });
});
