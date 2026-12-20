/** The things the embed does to its page before anything is drawn. */
import type { EmbedTheme } from './params';

/** The data lives at the root of the site, one level above `embed/`. */
// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the DOM is mutable
function useSiteBase(doc: Document): void {
  const base = doc.createElement('base');
  base.href = new URL('../', doc.baseURI).href;
  doc.head.prepend(base);
}

/** `auto` follows the colour scheme of the visitor, as the calculator does. */
// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the DOM is mutable
function applyTheme(doc: Document, theme: EmbedTheme): void {
  if (theme === 'auto') {
    delete doc.documentElement.dataset.theme;
  } else {
    doc.documentElement.dataset.theme = theme;
  }
}

/** `view=chart` (IKA-131) hides the card and the footer; see `embed.css`. */
// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the DOM is mutable
function applyView(doc: Document, chartOnly: boolean): void {
  doc.body.classList.toggle('embed-page--chart', chartOnly);
}

export { applyTheme, applyView, useSiteBase };
