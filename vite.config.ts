import type { ConfigEnv, Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const siteOrigin = (process.env.SITE_ORIGIN ?? 'https://inflacni-kalkulacka.cz').replace(
  /\/+$/u,
  '',
);
const beta = process.env.BETA === '1';

/** Tags naming the public address of the page: the beta is not at the root of the site. */
const SITE_URL_TAGS = /\s*<(?:link\s+rel="canonical"|meta\s+property="og:url")[^>]*>/gu;

interface HtmlOptions {
  readonly origin: string;
  readonly isBeta: boolean;
}

/**
 * Substitutes build-time variables in index.html. A beta is noindex and has no static canonical
 * or `og:url`, which would point to the production page; `ui/meta` adds them from the address.
 */
function transformHtml(html: string, { origin, isBeta }: HtmlOptions): string {
  return (isBeta ? html.replaceAll(SITE_URL_TAGS, '') : html)
    .replaceAll('%SITE_ORIGIN%', origin)
    .replace('<!--BETA_ROBOTS-->', isBeta ? '<meta name="robots" content="noindex" />' : '');
}

function htmlVars(): Plugin {
  return {
    name: 'html-vars',
    transformIndexHtml: (html) => transformHtml(html, { origin: siteOrigin, isBeta: beta }),
  };
}

export default defineConfig(({ mode }: Readonly<ConfigEnv>) => ({
  base: './',
  plugins: [htmlVars()],
  build: {
    // The styleguide is a separate entry, built only with `vite build --mode styleguide`.
    outDir: mode === 'styleguide' ? 'dist-styleguide' : 'dist',
    emptyOutDir: true,
    rolldownOptions: {
      input: mode === 'styleguide' ? 'styleguide.html' : 'index.html',
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'jsdom',
    coverage: {
      provider: 'v8' as const,
      reporter: ['text', 'lcov'],
      include: ['src/**/*.ts'],
    },
  },
}));

export { transformHtml };
