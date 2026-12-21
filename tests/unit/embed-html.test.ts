/** The shell of the embed page (UC-10): never indexed, no address of its own, no tracking. */
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { pages } from './inflation-helpers';

async function embedDocument(): Promise<Document> {
  return new DOMParser().parseFromString(await readFile('embed/index.html', 'utf8'), 'text/html');
}

describe('embed/index.html', () => {
  it('is noindex and has no canonical or social tags', async () => {
    const doc = await embedDocument();

    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    expect(doc.querySelector('link[rel="canonical"]')).toBeNull();
    expect(doc.querySelector('meta[property^="og:"]')).toBeNull();
  });

  it('has the main landmark that the script fills, and loads nothing but the bundle', async () => {
    const doc = await embedDocument();

    expect(doc.querySelector('main#embed')).not.toBeNull();
    expect(
      [...doc.querySelectorAll('script')].map((node) => node.getAttribute('src')),
    ).toStrictEqual(['../src/embed/main.ts']);
  });

  it('is not in the sitemap, which the build generates', () => {
    expect(pages['sitemap.xml']).not.toContain('/embed/');
  });
});
