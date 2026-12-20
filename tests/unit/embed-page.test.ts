/** What the embed does to its page before it draws (UC-10). */
import { describe, expect, it, onTestFinished } from 'vitest';
import { applyTheme, applyView, useSiteBase } from '../../src/embed/page';

function cleanUp(): void {
  onTestFinished(() => {
    delete document.documentElement.dataset.theme;
    document.head.querySelector('base')?.remove();
  });
}

describe('applyTheme', () => {
  it.each(['light', 'dark'] as const)('sets %s on the document', (theme) => {
    cleanUp();

    applyTheme(document, theme);

    expect(document.documentElement.dataset.theme).toBe(theme);
  });

  it('leaves the choice to the visitor with auto', () => {
    cleanUp();
    applyTheme(document, 'dark');

    applyTheme(document, 'auto');

    expect(document.documentElement.dataset.theme).toBeUndefined();
  });
});

describe('useSiteBase', () => {
  it('points the relative addresses (the data) to the root of the site', () => {
    cleanUp();
    window.history.replaceState(null, '', '/beta/embed/?mode=single');

    useSiteBase(document);

    expect(new URL('data/manifest.json', document.baseURI).pathname).toBe(
      '/beta/data/manifest.json',
    );
  });
});

describe('applyView', () => {
  it('marks the page for the chart only and takes the mark off again', () => {
    applyView(document, true);

    expect(document.body.className).toBe('embed-page--chart');

    applyView(document, false);

    expect(document.body.className).toBe('');
  });
});
