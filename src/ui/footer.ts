/** Page footer: data sources, update date, data version, link to the repository. */
import type { SeriesValue } from '../data/types';
import { fmtPercent } from '../format/number';

interface FooterSource {
  readonly institution: string;
  readonly title: string;
  readonly dataset?: string;
  readonly url?: string;
  /** Date of the data of this source, `YYYY-MM-DD`; only where the sources may differ. */
  readonly updatedAt?: string;
}

interface FooterInput {
  /** Data version id, `YYYY-MM-DD`. */
  readonly dataVersionId: string;
  /** Date of the last data update, `YYYY-MM-DD`. */
  readonly updatedAt: string;
  readonly sources: readonly FooterSource[];
  readonly repoUrl: string;
  /** Last year with final (not forecast) data; omitted when unknown. */
  readonly lastFinalYear?: number;
  /** Attribution of forecast and assumed years, see `forecastNote`. */
  readonly forecastNote?: string;
}

const NBSP = ' ';
/** The repository, linked from the footers of the calculator and of the methodology page. */
const REPO_URL = 'https://github.com/martin-majlis/inflacni-kalkulacka.cz';
/** The methodology page, relative to the calculator (works under any base path). */
const METHODOLOGY_HREF = './metodika/';
/** The page of examples (IKA-113), relative to the calculator as well. */
const EXAMPLES_HREF = './priklady/';
/** The pages of inflation by year (IKA-99), relative as well. */
const INFLATION_HREF = './inflace/';
/** The Atom feed of data versions (IKA-100), relative as well. */
const FEED_HREF = './data/novinky.atom';
const ISO_DATE = /^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})$/u;

/** `2026-12-14` -> `14. 12. 2026` with non-breaking spaces; other input is returned unchanged. */
function formatDate(iso: string): string {
  const match = ISO_DATE.exec(iso);
  if (match === null) {
    return iso;
  }
  const { year = '', month = '', day = '' } = match.groups ?? {};
  return `${String(Number(day))}.${NBSP}${String(Number(month))}.${NBSP}${year}`;
}

/** `2024-11` -> `11/2024`; other input is returned unchanged. */
function formatIssued(issued: string): string {
  const match = /^(?<year>\d{4})-(?<month>\d{2})$/u.exec(issued);
  const { year = '', month = '' } = match?.groups ?? {};
  return match === null ? issued : `${String(Number(month))}/${year}`;
}

/**
 * Attribution of the forecast and assumed values of a series, derived from their
 * `source` and `issued` fields; `undefined` when the series has no such values.
 */
function forecastNote(values: Readonly<Record<string, SeriesValue>>): string | undefined {
  const years = Object.keys(values).toSorted((a, b) => Number(a) - Number(b));
  const forecastYears: string[] = [];
  let forecast: SeriesValue | undefined;
  let assumedYear: string | undefined;
  let assumed: SeriesValue | undefined;
  for (const year of years) {
    const value = values[year];
    if (value?.source !== undefined && value.status === 'forecast') {
      forecast ??= value;
      forecastYears.push(year);
    } else if (value?.source !== undefined && value.status === 'assumption' && !assumed) {
      assumed = value;
      assumedYear = year;
    }
  }
  const parts: string[] = [];
  if (forecast !== undefined) {
    const issued =
      forecast.issued === undefined ? '' : ` (vydáno ${formatIssued(forecast.issued)})`;
    const range =
      forecastYears.length > 1
        ? `roky ${forecastYears.join(', ')}`
        : `rok ${forecastYears.join('')}`;
    parts.push(`Prognóza ${forecast.source ?? ''}${issued} pro ${range}`);
  }
  if (assumed !== undefined) {
    const lead = parts.length === 0 ? 'Od' : 'od';
    parts.push(
      `${lead} roku ${assumedYear ?? ''} předpoklad (${assumed.source ?? ''}) ${fmtPercent(assumed.v)}`,
    );
  }
  return parts.length === 0 ? undefined : `${parts.join('; ')}.`;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function externalLink(href: string, text: string): HTMLAnchorElement {
  const a = el('a', text);
  a.href = href;
  a.rel = 'noopener';
  return a;
}

function renderSource(source: FooterSource): HTMLLIElement {
  const li = el('li');
  const label = source.dataset === undefined ? source.title : `${source.title} (${source.dataset})`;
  li.append(`${source.institution},${NBSP}`);
  li.append(source.url === undefined ? label : externalLink(source.url, label));
  if (source.updatedAt !== undefined) {
    li.append(` (data aktualizována ${formatDate(source.updatedAt)})`);
  }
  return li;
}

/** The line of links below the sources. */
function footerLinks(repoUrl: string): HTMLElement {
  const methodology = el('a', 'Metodika a zdroje');
  methodology.href = METHODOLOGY_HREF;
  const inflation = el('a', 'Inflace po letech');
  inflation.href = INFLATION_HREF;
  const examples = el('a', 'Příklady');
  examples.href = EXAMPLES_HREF;
  const feed = el('a', 'Odběr novinek (Atom)');
  feed.href = FEED_HREF;
  feed.rel = 'alternate';
  feed.type = 'application/atom+xml';
  const links = el('p');
  links.append(
    inflation,
    ' · ',
    examples,
    ' · ',
    methodology,
    ' · ',
    feed,
    ' · ',
    externalLink(repoUrl, 'Zdrojový kód na GitHubu'),
    ' · Bez cookies a bez analytiky.',
  );
  return links;
}

function renderFooter(input: FooterInput): HTMLElement {
  const footer = el('footer');
  footer.className = 'footer';
  footer.id = 'site-footer';
  const inner = el('div');
  inner.className = 'footer__inner';

  const sources = el('section');
  sources.setAttribute('aria-labelledby', 'footer-sources');
  const heading = el('h2', input.sources.length === 1 ? 'Zdroj dat' : 'Zdroje dat');
  heading.id = 'footer-sources';
  heading.className = 'footer__heading';
  const list = el('ul');
  list.className = 'footer__list';
  list.append(...input.sources.map(renderSource));
  sources.append(heading, list);

  const meta = el('p');
  const updated = el('time', formatDate(input.updatedAt));
  updated.dateTime = input.updatedAt;
  meta.append('Data aktualizována ', updated);
  if (input.lastFinalYear !== undefined) {
    meta.append(`, poslední známý rok ${String(input.lastFinalYear)}`);
  }
  meta.append(', datová verze ');
  const version = el('code', input.dataVersionId);
  meta.append(version, '.');

  const note = input.forecastNote === undefined ? undefined : el('p', input.forecastNote);

  const links = footerLinks(input.repoUrl);

  inner.append(sources, ...(note === undefined ? [] : [note]), meta, links);
  footer.append(inner);
  return footer;
}

export { forecastNote, formatDate, formatIssued, renderFooter, REPO_URL };
