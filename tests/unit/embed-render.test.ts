/** The page of the embed (UC-10) rendered from the view models of the fixture data. */
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { createEmbedRenderer, renderLoadFailure } from '../../src/embed/render';
import { modelOf, plain, QUERIES } from './embed-helpers';
import { defined } from './url-helpers';

const HREF = 'https://example.org/embed/?theme=light';

function mount(): HTMLElement {
  stubCharts();
  document.body.innerHTML = '<main id="embed"><p data-placeholder>Čeká se.</p></main>';
  const root = document.querySelector<HTMLElement>('#embed');
  if (root === null) {
    throw new Error('no root');
  }
  return root;
}

const shown = (root: HTMLElement, selector: string): HTMLElement[] =>
  [...root.querySelectorAll<HTMLElement>(selector)].filter(
    (node) => node.closest('[hidden]') === null,
  );

const text = (root: HTMLElement, selector: string): string =>
  defined(shown(root, selector)[0]).textContent;

const linkOf = (root: HTMLElement): HTMLAnchorElement =>
  defined(root.querySelector<HTMLAnchorElement>('a.btn') ?? undefined);

/** The charts are not drawn here: Chart.js needs a real canvas. */
function stubCharts(): void {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe(): void {
        // Never on screen.
      }

      disconnect(): void {
        // Nothing is watched.
      }
    },
  );
  onTestFinished(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
}

describe('createEmbedRenderer: only=chart', () => {
  it('marks the page of a chart-only embed, and not another one', () => {
    createEmbedRenderer(mount(), 'https://example.org/embed/?only=chart');

    expect(document.body.className).toBe('embed-page--chart');

    createEmbedRenderer(mount(), HREF);

    expect(document.body.className).toBe('');
  });
});

describe('createEmbedRenderer', () => {
  it('replaces the placeholder with the number, the source and the link', async () => {
    const root = mount();

    createEmbedRenderer(root, HREF)(await modelOf(QUERIES.single));

    expect(root.querySelector('[data-placeholder]')).toBeNull();
    expect(plain(text(root, '.result__value'))).toBe('2 145 Kč');
    expect(text(root, '.embed__source')).toContain('Zdroj: ');
  });

  it('links to the same state in the calculator, in a new tab', async () => {
    const root = mount();

    createEmbedRenderer(root, HREF)(await modelOf(QUERIES.single));

    const link = linkOf(root);

    expect([link.href, link.target, link.rel]).toStrictEqual([
      `https://example.org/${QUERIES.single}`,
      '_blank',
      'noopener',
    ]);
  });

  it.each(['single', 'multi', 'growth'] as const)(
    'shows only the chart of the %s scenario',
    async (mode) => {
      const root = mount();

      createEmbedRenderer(root, HREF)(await modelOf(QUERIES[mode]));

      expect(shown(root, 'figure.chart')).toHaveLength(1);
      expect(defined(shown(root, 'canvas')[0]).getAttribute('aria-label')).not.toBe('');
    },
  );

  it('shows the text of the link author as the calculator does', async () => {
    const root = mount();

    createEmbedRenderer(
      root,
      HREF,
    )(await modelOf(`${QUERIES.single}&title=Plat&desc=Babi%C4%8Dka`));

    expect(text(root, '.author-note')).toContain('Plat');
  });

  it('explains errors and hides the result', async () => {
    const root = mount();

    createEmbedRenderer(root, HREF)(await modelOf('?year=abc&value=xyz'));

    expect(shown(root, '.notice')).toHaveLength(1);
    expect(shown(root, '.result')).toHaveLength(0);
    expect(shown(root, 'figure.chart')).toHaveLength(0);
    expect(linkOf(root).href).toContain('year=abc');
  });

  it('shows the result again after errors', async () => {
    const root = mount();
    const render = createEmbedRenderer(root, HREF);

    render(await modelOf('?year=abc&value=xyz'));
    render(await modelOf(QUERIES.single));

    expect(shown(root, '.notice')).toHaveLength(0);
    expect(shown(root, '.result')).toHaveLength(1);
  });
});

describe('renderLoadFailure', () => {
  it('says that the data did not load', () => {
    const root = mount();

    renderLoadFailure(root);

    expect(root.querySelector('[data-placeholder]')).toBeNull();
    expect(root.querySelector('.notice--error')).not.toBeNull();
  });
});
