/** The links of the page of examples (IKA-113): every one is read by the application as written. */
import { describe, expect, it } from 'vitest';
import { DATA_VERSION, EXAMPLES } from '../../src/examples';
import { DESC_LIMIT, TITLE_LIMIT, linkQuery } from '../../src/examples/link';
import { loadContext } from '../../src/ui/context';
import { growthView } from '../../src/ui/growth-model';
import { parseUrl } from '../../src/url/legacy';
import { ALL, canonicalOf, linkNamed, loader, modelOf } from './examples-helpers';

/** Verified links of docs/examples-research.md (chapter 4), without title and description. */
const RESEARCH: Readonly<Record<string, string>> = {
  'minimalni-mzda/cpi': 'mode=growth&values=2001:5000,2025:20800&target=2025&data=2026-12-15',
  'minimalni-mzda/wage':
    'mode=growth&series=wage&values=2001:5000,2025:20800&target=2025&data=2026-12-15',
  'duchod/cpi': 'mode=growth&values=2010:10138,2025:21175&target=2025&data=2026-12-15',
  'duchod/wage': 'mode=growth&series=wage&values=2010:10138,2025:21175&target=2025&data=2026-12-15',
  'mzdy-odvetvi/pohostinstvi':
    'mode=growth&values=2000:7526,2025:28467&target=2025&data=2026-12-15',
  'mzdy-odvetvi/penezni': 'mode=growth&values=2000:25125,2025:80041&target=2025&data=2026-12-15',
  'byty/cpi': 'mode=growth&values=2019:39306,2025:72410&target=2025&data=2026-12-15',
  'byty/wage': 'mode=growth&series=wage&values=2019:39306,2025:72410&target=2025&data=2026-12-15',
  'benzin/cpi': 'mode=growth&values=2001:27.25,2025:34.76&target=2025&data=2026-12-15',
  'elektrina/list-2025': 'mode=growth&values=2021:5015.5,2025:7671.5&target=2025&data=2026-12-15',
  'elektrina/real-2025': 'mode=growth&values=2021:4735.4,2025:7791.35&target=2025&data=2026-12-15',
  'chleb/cpi': 'mode=growth&values=2021:29.15,2025:44.39&target=2025&data=2026-12-15',
};

/**
 * What the research states the application shows (real change, in %). Hand-copied from
 * docs/examples-research.md: the electricity links 2021 to 2022 are not in the research (4.7 has
 * only 2021 to 2025); the page author derived them from the research values, so they are checked
 * for parsing and canonical form only, not against a research headline.
 */
const RESEARCH_HEADLINES: Readonly<Record<string, string>> = {
  'minimalni-mzda/cpi': '+103,5 %',
  'minimalni-mzda/wage': '+22,9 %',
  'duchod/cpi': '+25,2 %',
  'duchod/wage': '+2,4 %',
  'mzdy-odvetvi/pohostinstvi': '+76,7 %',
  'mzdy-odvetvi/penezni': '+48,8 %',
  'byty/cpi': '+28,6 %',
  'byty/wage': '+30,9 %',
  'benzin/cpi': '−37,6 %',
  'elektrina/list-2025': '+14,4 %',
  'elektrina/real-2025': '+23,0 %',
};

const withoutText = (query: string): string =>
  query
    .split('&')
    .filter((pair) => !pair.startsWith('title=') && !pair.startsWith('desc='))
    .join('&');

/** UTF-16 units: never fewer than the code points the parser counts, so the check is strict. */
const lengthOf = (text: string): number => text.length;

/**
 * Real change in % computed by hand from the annual inflation of public/data/2026-12-15/cpi.json:
 * A multiplied by (1 + rate/100) for every year after A up to 2025, then B / that - 1. Plain
 * numbers, written down independently of the code of the application.
 */
const BY_HAND: Readonly<Record<string, number>> = {
  'minimalni-mzda/cpi': 103.45,
  'duchod/cpi': 25.21,
  'benzin/cpi': -37.61,
  'chleb/cpi': 13.87,
};

describe('links of the page of examples', () => {
  it('has the examples of the research and not the beer', () => {
    expect(EXAMPLES.map(({ id }) => id)).toStrictEqual([
      'minimalni-mzda',
      'duchod',
      'mzdy-odvetvi',
      'byty',
      'benzin',
      'elektrina',
      'chleb',
      'najem',
      'obrana',
      'vysoke-skoly',
      'zdravotnictvi',
    ]);
  });

  it.each(ALL)('%s: the title is within the limit', (_name, _example, link) => {
    expect(lengthOf(link.title)).toBeGreaterThan(0);
    expect(lengthOf(link.title)).toBeLessThanOrEqual(TITLE_LIMIT);
  });

  it.each(ALL)('%s: the description is within the limit', (_name, _example, link) => {
    expect(lengthOf(link.desc)).toBeGreaterThan(0);
    expect(lengthOf(link.desc)).toBeLessThanOrEqual(DESC_LIMIT);
  });

  it.each(ALL)('%s: is read without errors or warnings', async (_name, example, link) => {
    const query = linkQuery(example, link);
    const { context } = await loadContext(loader, query);
    const parsed = parseUrl(query, context);

    expect(parsed.errors).toStrictEqual([]);
    expect(parsed.warnings).toStrictEqual([]);
    expect(parsed.unknownParams).toStrictEqual([]);
    expect(parsed.version.versionId).toBe(DATA_VERSION);
  });

  it.each(ALL)('%s: its canonical form is the link itself', async (_name, example, link) => {
    const query = linkQuery(example, link);

    await expect(canonicalOf(query)).resolves.toBe(query);
  });

  it.each(ALL)(
    '%s: the title and the description survive reading',
    async (_name, example, link) => {
      const model = await modelOf(linkQuery(example, link));
      const { state } = model.parsed;

      expect([state?.title, state?.desc]).toStrictEqual([link.title, link.desc]);
    },
  );

  it.each(Object.entries(RESEARCH))(
    '%s: is the verified link of the research',
    (name, expected) => {
      const query = linkQuery(...linkNamed(name));

      expect(withoutText(query)).toBe(expected);
    },
  );

  it.each(Object.entries(RESEARCH_HEADLINES))(
    '%s: the calculator shows the real change of the research',
    async (name, expected) => {
      const model = await modelOf(linkQuery(...linkNamed(name)));

      expect(growthView(model)?.texts.headline).toBe(expected);
    },
  );

  it.each(Object.entries(BY_HAND))(
    '%s: real change equals the hand computation',
    async (name, hand) => {
      const model = await modelOf(linkQuery(...linkNamed(name)));
      const pct = growthView(model)?.result.realPct;

      expect(pct).toBeCloseTo(hand, 2);
    },
  );
});
