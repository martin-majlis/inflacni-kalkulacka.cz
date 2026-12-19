/** Small HTML helpers of the methodology page; every text is escaped here. */
import { formatDate } from '../ui/footer';

const NBSP = '\u00A0';

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

function esc(text: string): string {
  return text.replaceAll(/[&<>"]/gu, (char) => ESCAPES[char] ?? char);
}

/** Escaped text in which web addresses are links. */
function linkify(text: string): string {
  return esc(text).replaceAll(
    /https?:\/\/[^\s<]+[^\s<.,;:)]/gu,
    (url) => `<a class="url" href="${url}" rel="noopener">${url}</a>`,
  );
}

const code = (text: string): string => `<code>${esc(text)}</code>`;

function time(iso: string): string {
  return `<time datetime="${esc(iso)}">${formatDate(iso)}</time>`;
}

function list(items: readonly string[], className = ''): string {
  const attr = className === '' ? '' : ` class="${className}"`;
  return `<ul${attr}>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
}

/** A definition list; rows with an empty description are left out. */
function definitions(rows: readonly (readonly [string, string])[]): string {
  const body = rows
    .filter(([, description]) => description !== '')
    .map(([term, description]) => `<dt>${term}</dt><dd>${description}</dd>`)
    .join('');
  return `<dl class="defs">${body}</dl>`;
}

export { code, definitions, esc, linkify, list, NBSP, time };
