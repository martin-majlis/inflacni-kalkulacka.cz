// @vitest-environment jsdom
/** The Atom feed of data versions (IKA-100): order, stable ids, valid XML, escaping, beta. */
import { describe, expect, it } from 'vitest';
import { loadMethodologyData } from '../../scripts/methodology/load';
import { FEED_FILE, renderFeed } from '../../src/feed/atom';
import type { MethodologyData, VersionEntry } from '../../src/methodology/types';
import { DATA } from './examples-helpers';

const ATOM = 'http://www.w3.org/2005/Atom';
const SITE = { origin: 'https://inflacni-kalkulacka.cz', isBeta: false };
const BETA = { origin: 'https://inflacni-kalkulacka.cz', isBeta: true };

function version(id: string, note: string, changelog: readonly string[] = [note]): VersionEntry {
  return {
    manifest: { id, published: id, series: ['cpi', 'wage'], note },
    meta: { schema: 1, id, published: id, updated: id, changelog, series: {} },
  };
}

const dataOf = (...versions: VersionEntry[]): MethodologyData => ({ versions, series: [] });
/** Parsed feed; a document that is not well-formed XML fails here. */
function parse(source: string): Document {
  const doc = new DOMParser().parseFromString(source, 'text/xml');

  expect(doc.querySelectorAll('parsererror')).toHaveLength(0);

  return doc;
}
const text = (parent: Element | Document, tag: string): string =>
  parent.querySelector(tag)?.textContent ?? '';
/** The parsed feed of the versions. */
const feedOf = (data: MethodologyData, options = SITE): Document =>
  parse(renderFeed(data, options));
const firstN = (count: number): MethodologyData => dataOf(...THREE.versions.slice(0, count));
const idOf = (doc: Document, index: number): string => text(entries(doc)[index]!, 'id');
const entries = (doc: Document): Element[] => [...doc.querySelectorAll('entry')];
const hrefsOf = (parent: Element | Document): (string | null)[] =>
  [...parent.querySelectorAll('link')].map((link) => link.getAttribute('href'));

const THREE = dataOf(
  version('2026-12-14', 'První'),
  version('2026-12-15', 'Druhá', ['Druhá', 'Změna A', 'Změna B']),
  version('2027-01-20', 'Třetí'),
);

describe('atom feed', () => {
  it('has one entry per version, newest first, for two and for three versions', () => {
    for (const count of [2, 3]) {
      const ids = entries(feedOf(firstN(count))).map((item) => text(item, 'id'));

      expect(ids).toHaveLength(count);
      expect(ids).toStrictEqual(ids.toSorted().toReversed());
    }
  });

  it('sorts by id whatever the order of the input', () => {
    const shuffled = dataOf(THREE.versions[2]!, THREE.versions[0]!, THREE.versions[1]!);
    const doc = feedOf(shuffled);

    expect(entries(doc).map((item) => text(item, 'title').slice(15, 25))).toStrictEqual([
      '2027-01-20',
      '2026-12-15',
      '2026-12-14',
    ]);
  });

  it('has stable tag URIs that do not change when a version is added', () => {
    const two = feedOf(firstN(2));
    const three = feedOf(THREE);

    expect(idOf(three, 0)).toBe('tag:inflacni-kalkulacka.cz,2026-12-14:data/2027-01-20');
    expect(idOf(three, 1)).toBe(idOf(two, 0));
    expect(idOf(three, 2)).toBe(idOf(two, 1));
  });

  it('has a feed id that does not change when a version is added', () => {
    const [three, two] = [feedOf(THREE), feedOf(firstN(2))];

    expect(text(three, 'id')).toBe(text(two, 'id'));
  });

  it('has the elements RFC 4287 requires', () => {
    const feed = feedOf(THREE).documentElement;

    expect(feed.localName).toBe('feed');
    expect(feed.namespaceURI).toBe(ATOM);
    expect(feed.getAttribute('xml:lang')).toBe('cs');
  });

  it('has the title, author and date of the feed', () => {
    const feed = feedOf(THREE).documentElement;

    expect(text(feed, 'title')).toBe('Inflační kalkulačka – novinky o datech');
    expect(text(feed, 'author')).toBe('Inflační kalkulačka');
    expect(text(feed, 'updated')).toBe('2027-01-20T00:00:00Z');
  });

  it('has every required element in every entry', () => {
    for (const item of entries(feedOf(THREE))) {
      for (const tag of ['id', 'title', 'updated', 'summary', 'content']) {
        expect(text(item, tag)).not.toBe('');
      }

      expect(text(item, 'updated')).toMatch(/^\d{4}-\d{2}-\d{2}T00:00:00Z$/u);
    }
  });

  it('links to the methodology of the version and to the calculator with it', () => {
    const item = entries(feedOf(THREE))[1]!;

    expect(hrefsOf(item)).toStrictEqual([
      'https://inflacni-kalkulacka.cz/metodika/#verze-2026-12-15',
      'https://inflacni-kalkulacka.cz/?data=2026-12-15',
    ]);
  });

  it('puts the changelog without the summary into the content, as HTML', () => {
    const item = entries(feedOf(THREE))[1]!;
    const content = text(item, 'content');

    expect(item.querySelector('content')?.getAttribute('type')).toBe('html');
    expect(content).toBe(
      '<p>Druhá</p><p>Změny oproti předchozí verzi:</p><ul><li>Změna A</li><li>Změna B</li></ul>',
    );

    const newest = entries(feedOf(THREE))[0]!;

    expect(text(newest, 'content')).toBe('<p>Třetí</p>');
  });

  it('escapes XML special characters', () => {
    const tricky = dataOf(version('2026-12-14', `A & B <i> "q" 'a'`, [`x </ul> & "y"`, 'z']));
    const xmlText = renderFeed(tricky, SITE);
    const doc = parse(xmlText);

    expect(text(doc, 'summary')).toBe(`A & B <i> "q" 'a'`);
    expect(text(doc, 'content')).toContain('&lt;/ul&gt; &amp; &quot;y&quot;');
    expect(xmlText).not.toContain('<i>');
  });

  it('refuses an empty list of versions', () => {
    expect(() => renderFeed(dataOf(), SITE)).toThrow(/at least one/u);
  });

  it('is a feed of its own on a beta, with addresses relative to the feed', () => {
    const doc = feedOf(THREE, BETA);

    expect(text(doc, 'id')).toBe('tag:inflacni-kalkulacka.cz,2026-12-14:beta/novinky');
    expect(text(doc, 'title')).toContain('(beta)');
  });

  it('has entry ids of its own on a beta', () => {
    expect(idOf(feedOf(THREE, BETA), 0)).toBe(
      'tag:inflacni-kalkulacka.cz,2026-12-14:beta/data/2027-01-20',
    );
  });

  it('has addresses relative to the feed on a beta', () => {
    const links = hrefsOf(feedOf(THREE, BETA));

    expect(links).toContain('novinky.atom');
    expect(links).toContain('../metodika/#verze-2027-01-20');
    expect(links).toContain('../?data=2027-01-20');
  });

  it('has no absolute address on a beta', () => {
    expect(renderFeed(THREE, BETA)).not.toContain('https://');
  });

  it('is built from the real data of the site', () => {
    const doc = feedOf(loadMethodologyData(DATA));

    expect(entries(doc).length).toBeGreaterThanOrEqual(2);
    expect(FEED_FILE).toBe('data/novinky.atom');
  });
});
