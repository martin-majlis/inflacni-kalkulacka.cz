/** The Atom feed of data versions (IKA-100): one entry per version, newest first. */
import type { MethodologyData, PageOptions, VersionEntry } from '../methodology/types';

const SITE_NAME = 'Inflační kalkulačka';
const FEED_TITLE = `${SITE_NAME} – novinky o datech`;
/** Authority and date of the tag URIs (RFC 4151): the site and the date of its first data. */
const TAG = 'tag:inflacni-kalkulacka.cz,2026-12-14';
/** Place of the feed in the build; the page links to it. */
const FEED_FILE = 'data/novinky.atom';

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

/** Text for XML content and attribute values. */
const xml = (text: string): string => text.replaceAll(/[&<>"']/gu, (char) => ESCAPES[char] ?? char);

/** Addresses of the feed: absolute on the site, relative to the feed on a beta (its own origin). */
interface Links {
  readonly self: string;
  readonly home: string;
  readonly methodology: string;
  readonly calculator: string;
}

function linksOf({ origin, isBeta }: Pick<PageOptions, 'origin' | 'isBeta'>): Links {
  if (isBeta) {
    return { self: 'novinky.atom', home: '../', methodology: '../metodika/', calculator: '../' };
  }
  return {
    self: `${origin}/${FEED_FILE}`,
    home: `${origin}/`,
    methodology: `${origin}/metodika/`,
    calculator: `${origin}/`,
  };
}

/** The changelog as HTML (the content of the entry is escaped once more as XML). */
function contentOf({ manifest, meta }: VersionEntry): string {
  const lines = meta.changelog.filter((line) => line !== manifest.note);
  const items = lines.map((line) => `<li>${xml(line)}</li>`).join('');
  const changes = items === '' ? '' : `<p>Změny oproti předchozí verzi:</p><ul>${items}</ul>`;
  return `<p>${xml(manifest.note)}</p>${changes}`;
}

function entry(item: VersionEntry, links: Links, prefix: string): string {
  const { manifest, meta } = item;
  const id = encodeURIComponent(meta.id);
  return `  <entry>
    <id>${TAG}:${prefix}data/${xml(meta.id)}</id>
    <title>${xml(`Nová verze dat ${meta.id}: ${manifest.series.join(', ')}`)}</title>
    <updated>${xml(meta.updated)}T00:00:00Z</updated>
    <published>${xml(manifest.published)}T00:00:00Z</published>
    <link rel="alternate" type="text/html" href="${xml(`${links.methodology}#verze-${id}`)}"/>
    <link rel="related" type="text/html" title="Kalkulačka s touto verzí dat" href="${xml(`${links.calculator}?data=${id}`)}"/>
    <summary>${xml(manifest.note)}</summary>
    <content type="html">${xml(contentOf(item))}</content>
  </entry>`;
}

/** Atom 1.0 (RFC 4287) of the versions of the data, newest first. */
function renderFeed(
  data: MethodologyData,
  options: Pick<PageOptions, 'origin' | 'isBeta'>,
): string {
  const newest = data.versions.toSorted((a, b) => b.meta.id.localeCompare(a.meta.id, 'en'));
  const [first] = newest;
  if (first === undefined) {
    throw new Error('The feed needs at least one data version');
  }
  const links = linksOf(options);
  // A beta has feed and entry ids of its own: it is not the feed of the site.
  const prefix = options.isBeta ? 'beta/' : '';
  const title = options.isBeta ? `${FEED_TITLE} (beta)` : FEED_TITLE;
  const entries = newest.map((item) => entry(item, links, prefix)).join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="cs">
  <id>${TAG}:${prefix}novinky</id>
  <title>${xml(title)}</title>
  <subtitle>Nové verze dat inflační kalkulačky: co a kdy se změnilo.</subtitle>
  <updated>${xml(first.meta.updated)}T00:00:00Z</updated>
  <author><name>${SITE_NAME}</name></author>
  <link rel="self" type="application/atom+xml" href="${xml(links.self)}"/>
  <link rel="alternate" type="text/html" href="${xml(links.home)}"/>
${entries}
</feed>
`;
}

export { FEED_FILE, renderFeed };
