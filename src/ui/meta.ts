/**
 * Title, description, `og:*`, `twitter:*` and canonical link by the result (NF-14, NF-15). Only
 * for visitors and crawlers running JavaScript; the generic texts are in index.html.
 */
import { fmtKc } from '../format/number';
import { bySeries, inYear } from '../texts/series';
import { DEFAULT_SERIES, PARAMS } from '../url/types';
import { growthView } from './growth-model';
import { multiView } from './multi-model';
import { rentView } from './rent-model';
import { shareUrl, withoutAuthor } from './share';
import { seriesFile, singleView } from './single-model';
import type { ViewModel } from './store';

const SITE_NAME = 'Inflační kalkulačka';

interface PageTexts {
  readonly title: string;
  readonly description: string;
}

const estimate = (isEstimate: boolean): string => (isEstimate ? ' (odhad)' : '');

/** A title must not read as a result by inflation when it is one by another series. */
function seriesSuffix(model: ViewModel): string {
  const file = seriesFile(model);
  return file === undefined || file.id === DEFAULT_SERIES ? '' : bySeries(file.short_name);
}

/** The rent raised by an inflation clause (IKA-98). */
function rentPage(model: ViewModel): PageTexts | undefined {
  const view = rentView(model);
  if (view === undefined) {
    return undefined;
  }
  const { amount, from, to } = view.result;
  const { headline, sentence } = view.texts;
  const title = `Nájemné ${fmtKc(amount)} z roku ${String(from)} = ${headline} v roce ${String(to)} | ${SITE_NAME}`;
  return { title, description: sentence };
}

/** Undefined when there is no result, so that the generic texts apply. */
function resultTexts(model: ViewModel): PageTexts | undefined {
  const { state } = model.parsed;
  if (state?.mode === 'rent') {
    return rentPage(model);
  }
  const single = singleView(model);
  if (state?.mode === 'single' && single !== undefined) {
    const { headline, sentence, forecastNote } = single.texts;
    const from = `${fmtKc(state.value)} z roku ${String(state.year)}`;
    const to = `${headline} v roce ${String(single.target)}${estimate(forecastNote !== null)}`;
    return { title: `${from} = ${to}${seriesSuffix(model)} | ${SITE_NAME}`, description: sentence };
  }
  const growth = growthView(model);
  if (growth !== undefined) {
    const { label, texts } = growth;
    const mark = estimate(texts.forecastNote !== null);
    return {
      title: `${label}: ${texts.headline}${mark}${seriesSuffix(model)} | ${SITE_NAME}`,
      description: texts.sentence,
    };
  }
  const multi = multiView(model);
  const first = multi?.rows[0]?.year;
  const last = multi?.rows.at(-1)?.year;
  if (multi === undefined || first === undefined || last === undefined) {
    return undefined;
  }
  const { headline, sentence, forecastNote } = multi.texts;
  const period = first === last ? `z roku ${String(first)}` : `z let ${first}–${last}`;
  const mark = estimate(forecastNote !== null);
  const to = `${headline} ${inYear(seriesFile(model)?.terms, multi.target)}${mark}`;
  const title = `Částky ${period} = ${to}${seriesSuffix(model)} | ${SITE_NAME}`;
  return { title, description: sentence };
}

/** An attribute that names a tag of the head, as `['property', 'og:title']`. */
type Name = readonly [key: 'name' | 'property' | 'rel', value: string];

/** Sets `attribute` of a tag of the head, created when the page (the beta one) has none. */
function setInHead(
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the DOM is mutable
  doc: Document,
  [key, value]: Name,
  [attribute, content]: readonly [string, string],
): void {
  const tag = key === 'rel' ? 'link' : 'meta';
  let node = doc.head.querySelector(`${tag}[${key}="${value}"]`);
  if (node === null) {
    node = doc.createElement(tag);
    node.setAttribute(key, value);
    doc.head.append(node);
  }
  node.setAttribute(attribute, content);
}

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the DOM is mutable
function write(doc: Document, { title, description }: PageTexts, url: string): void {
  doc.title = title;
  const tags: readonly (readonly [Name, string])[] = [
    [['name', 'description'], description],
    [['property', 'og:title'], title],
    [['property', 'og:description'], description],
    [['property', 'og:url'], url],
    [['name', 'twitter:title'], title],
    [['name', 'twitter:description'], description],
  ];
  for (const [name, content] of tags) {
    setInHead(doc, name, ['content', content]);
  }
  setInHead(doc, ['rel', 'canonical'], ['href', url]);
}

/**
 * The text of the link's author (UC-13) may be anything: it goes to the end of the title of the tab
 * and the history only, and never to the description or the `og:*` tags that crawlers and previews read.
 * A page with it asks not to be indexed.
 */
function writeAuthor(
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the DOM is mutable
  doc: Document,
  { title, hasText }: { readonly title: string | undefined; readonly hasText: boolean },
): void {
  if (title !== undefined) {
    doc.title = `${doc.title} | ${title}`;
  }
  // Only the tag made here is ever removed: a static one (the beta page) must stay.
  const own = doc.head.querySelector(`meta[${OWN_ROBOTS}]`);
  if (!hasText) {
    own?.remove();
  } else if (own === null && doc.head.querySelector('meta[name="robots"]') === null) {
    const tag = doc.createElement('meta');
    tag.setAttribute('name', 'robots');
    tag.setAttribute('content', 'noindex');
    tag.setAttribute(OWN_ROBOTS, '');
    doc.head.append(tag);
  }
}

/** Marks the robots tag that this code added for a link with text of its author. */
const OWN_ROBOTS = 'data-author-robots';

/** Opened without any calculator parameter (`utm_*` and the like do not count). */
function isHomePage({ query }: ViewModel): boolean {
  const params = new URLSearchParams(query);
  return PARAMS.every((name) => !params.has(name));
}

/**
 * A store listener. The address is that of the page (so a base path stays) with the query of the
 * result. It is the bare page for the home page, as in index.html and the sitemap (NF-15), and
 * without a result, when the texts are those of index.html too.
 */
function createMetaUpdater(
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the DOM is mutable
  doc: Document,
  win: Readonly<{ location: Readonly<{ origin: string; pathname: string }> }>,
): (model: ViewModel) => void {
  const generic: PageTexts = {
    title: doc.title,
    description:
      doc.head.querySelector('meta[name="description"]')?.getAttribute('content') ?? SITE_NAME,
  };
  return (model) => {
    const page = `${win.location.origin}${win.location.pathname}`;
    const url = isHomePage(model) ? page : withoutAuthor(shareUrl(model, page) ?? page);
    write(doc, resultTexts(model) ?? generic, url);
    const { state } = model.parsed;
    const hasText = state?.title !== undefined || state?.desc !== undefined;
    writeAuthor(doc, { title: state?.title, hasText });
  };
}

export { createMetaUpdater };
