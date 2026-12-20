/** The code to paste into a page to embed a result (UC-10). */
import { describe, expect, it } from 'vitest';
import { embedSnippet, embedUrl, FRAME_HEIGHT } from '../../src/embed/snippet';

const QUERY = 'mode=single&value=1000&year=2000&target=2025&data=2026-12-14';

describe('embedUrl', () => {
  it.each([
    ['https://inflacni-kalkulacka.cz/', 'https://inflacni-kalkulacka.cz/embed/'],
    ['https://inflacni-kalkulacka.cz/?x=1#skip', 'https://inflacni-kalkulacka.cz/embed/'],
    ['https://beta.inflacni-kalkulacka.cz/', 'https://beta.inflacni-kalkulacka.cz/embed/'],
    ['https://example.org/beta/', 'https://example.org/beta/embed/'],
    ['https://example.org/beta/index.html', 'https://example.org/beta/embed/'],
    ['http://localhost:4173/', 'http://localhost:4173/embed/'],
  ])('%s is embedded from %s', (href, base) => {
    expect(embedUrl(href, QUERY)).toBe(`${base}?${QUERY}&theme=auto`);
  });

  it('keeps the readable characters of the query and takes a leading question mark', () => {
    expect(embedUrl('https://example.org/', '?values=2000:100,2001:200')).toBe(
      'https://example.org/embed/?values=2000:100,2001:200&theme=auto',
    );
  });

  it('has the theme alone for an empty query', () => {
    expect(embedUrl('https://example.org/', '')).toBe('https://example.org/embed/?theme=auto');
  });
});

describe('embedSnippet', () => {
  const code = embedSnippet({
    href: 'https://example.org/',
    query: `${QUERY}&title=A%20%22B%22`,
    headline: '2 145 Kč <b>',
  });

  it('is a lazy frame with the address, a title and no border', () => {
    expect(code).toContain(
      `<iframe src="https://example.org/embed/?${QUERY.replaceAll('&', '&amp;')}&amp;title=A%20%22B%22&amp;theme=auto"`,
    );
    expect(code).toContain(
      ` width="100%" height="${String(FRAME_HEIGHT)}" loading="lazy" style="border:0"></iframe>`,
    );
  });

  it('escapes what the title and the address hold, so that nothing leaves the attribute', () => {
    expect(code).toContain('title="Inflační kalkulačka: 2 145 Kč &lt;b&gt;"');
    expect(code).not.toContain('<b>');
  });

  it('adds the optional script that sets the height of the frame that sent the message', () => {
    expect(code).toContain('<script>');
    expect(code).toContain('"ika-embed-height"');
    expect(code).toContain('frames[i].contentWindow === event.source');
  });
});
