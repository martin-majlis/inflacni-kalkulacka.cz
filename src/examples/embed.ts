/**
 * The chart of a link of the examples (IKA-131): the embed of the calculator (`/embed/`, UC-10)
 * with the same query as the link, in a frame that loads only when it comes near the screen.
 */
import { esc } from '../methodology/html';
import { linkQuery } from './link';
import type { Example, ExampleLink } from './types';

/** The embed is a sibling of `/priklady/`, so the address works at any base path. */
function embedHref(example: Example, link: ExampleLink): string | undefined {
  // The rent scenario has no chart (it is one number), so the embed would only repeat the text.
  return link.mode === 'rent'
    ? undefined
    : `../embed/?${linkQuery(example, link)}&theme=auto&only=chart`;
}

/**
 * The chart in a disclosure (no script): the first link of an example is open, the others open on
 * a click, so that a page with 13 examples is 13 frames at most and not 26. A frame is `lazy`:
 * the browser loads it when it comes near the screen, and not at all inside a closed disclosure.
 * Not `tabindex="-1"`: the embed has one link (to the calculator) and a keyboard user can leave
 * the frame; the title says what the frame is.
 */
function embedHtml(example: Example, link: ExampleLink): string {
  const open = example.links[0] === link;
  const href = embedHref(example, link);
  if (href === undefined) {
    return '';
  }
  const title = `Graf: ${link.label}`;
  return `<details class="example__chart"${open ? ' open' : ''}>
              <summary>Zobrazit graf<span class="visually-hidden"> (${esc(link.label)})</span></summary>
              <iframe class="example__frame" data-src="${esc(href)}" title="${esc(title)}" loading="lazy" referrerpolicy="no-referrer"></iframe>
            </details>`;
}

export { embedHref, embedHtml };
