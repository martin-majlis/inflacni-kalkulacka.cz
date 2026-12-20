/** IKA-100: the Atom feed of data versions is served, linked from the pages and not in the sitemap. */
import { expect } from '@playwright/test';
import { NEWER_ID, test } from './helpers';
import { V0_ID } from '../fixtures/v0';

test('serves the feed with an entry per version, newest first', async ({ request }) => {
  const response = await request.get('./data/novinky.atom');
  expect(response.status()).toBe(200);
  // vite preview may send another Content-Type; nginx has to send application/atom+xml (deploy.md).
  const body = await response.text();
  expect(body).toContain('<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="cs">');
  const ids = [...body.matchAll(/<id>tag:[^<]*:data\/(?<id>[^<]+)<\/id>/gu)].map(
    (match) => match.groups?.id,
  );
  expect(ids.length).toBeGreaterThanOrEqual(2);
  expect(ids[0]).toBe(NEWER_ID);
  expect(ids.at(-1)).toBe(V0_ID);
});

test('links to the feed from the head and the footer, and not from the sitemap', async ({
  page,
  request,
}) => {
  await page.goto('./');
  await expect(page.locator('link[rel="alternate"][type="application/atom+xml"]')).toHaveAttribute(
    'href',
    './data/novinky.atom',
  );
  await expect(
    page.locator('footer').getByRole('link', { name: 'Odběr novinek (Atom)' }),
  ).toHaveAttribute('href', './data/novinky.atom');
  const sitemap = await request.get('./sitemap.xml');
  expect(await sitemap.text()).not.toContain('novinky.atom');
});
