/** The code to paste into a page to embed a result (UC-10): the frame and the optional script. */
import { EMBED_SCRIPT_COMMENT, embedTitle } from '../texts/embed';

/** Tall enough for the card and the chart on a phone; the script lets the frame follow its content. */
const FRAME_HEIGHT = 720;

interface SnippetInput {
  /** Address of the calculator page the code is made on: origin and directory give the embed. */
  readonly href: string;
  /** Query of the result (the canonical one), with or without `?`. */
  readonly query: string;
  readonly headline: string;
}

const ESCAPED: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

const escapeAttribute = (text: string): string =>
  text.replaceAll(/[&<>"]/gu, (c) => ESCAPED[c] ?? c);

/** `embed/` beside the page, whichever file or path it is served at. */
function embedUrl(href: string, query: string): string {
  const url = new URL(href);
  url.pathname = `${url.pathname.replace(/[^/]*$/u, '')}embed/`;
  const params = query.replace(/^\?/u, '');
  url.search = `?${params === '' ? '' : `${params}&`}theme=auto`;
  url.hash = '';
  return url.href;
}

/** Sets the height of the frame that sent the message; nothing else on the page is touched. */
const LISTENER = [
  'window.addEventListener("message", function (event) {',
  '  var data = event.data;',
  '  if (!data || data.type !== "ika-embed-height" || typeof data.height !== "number") return;',
  '  if (!(data.height > 0 && data.height < 20000)) return;',
  '  var frames = document.getElementsByTagName("iframe");',
  '  for (var i = 0; i < frames.length; i++) {',
  '    if (frames[i].contentWindow === event.source) frames[i].style.height = data.height + "px";',
  '  }',
  '});',
].join('\n');

function embedSnippet({ href, query, headline }: SnippetInput): string {
  const src = escapeAttribute(embedUrl(href, query));
  const title = escapeAttribute(embedTitle(headline));
  return [
    `<iframe src="${src}" title="${title}" width="100%" height="${String(FRAME_HEIGHT)}" loading="lazy" style="border:0"></iframe>`,
    `<!-- ${EMBED_SCRIPT_COMMENT} -->`,
    `<script>\n${LISTENER}\n</script>`,
  ].join('\n');
}

export { embedSnippet, embedUrl, FRAME_HEIGHT };
