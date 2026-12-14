/** Page footer: data sources, update date, data version, link to the repository. */

interface FooterSource {
  readonly institution: string;
  readonly title: string;
  readonly dataset?: string;
  readonly url?: string;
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
}

const NBSP = ' ';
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
  return li;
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

  const links = el('p');
  links.append(
    externalLink(input.repoUrl, 'Zdrojový kód na GitHubu'),
    ' · Bez cookies a bez analytiky.',
  );

  inner.append(sources, meta, links);
  footer.append(inner);
  return footer;
}

export { renderFooter };
