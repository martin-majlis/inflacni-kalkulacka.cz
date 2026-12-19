// oxlint-disable-next-line import/no-nodejs-modules -- the build runs in Node
import path from 'node:path';
import { runnerImport } from 'vite';
import type { ConfigEnv, Plugin } from 'vite';
import type { renderMethodology } from './src/methodology/page.ts';
import { defineConfig } from 'vitest/config';
import { loadMethodologyData } from './scripts/methodology/load.ts';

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

/**
 * Generates `metodika/index.html` (UC-11) from the data of the build, with the stylesheets of the
 * calculator. `METHODOLOGY_DATA_DIR` names another data directory (the E2E build).
 */
function methodologyPage(): Plugin {
  return {
    name: 'methodology-page',
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- hook of Rollup
    async generateBundle(_options, bundle) {
      // Loaded by the module runner of Vite, which resolves the imports of the source as the
      // build does (the config itself is loaded by Node, which needs file extensions).
      const { module } = await runnerImport<{ renderMethodology: typeof renderMethodology }>(
        path.resolve('src/methodology/page.ts'),
        { configFile: false, logLevel: 'silent' },
      );
      const stylesheets = Object.keys(bundle)
        .filter((name) => name.endsWith('.css'))
        .map((name) => `../${name}`);
      const dataDir = path.resolve(process.env.METHODOLOGY_DATA_DIR ?? 'public/data');
      this.emitFile({
        type: 'asset',
        fileName: 'metodika/index.html',
        source: module.renderMethodology(loadMethodologyData(dataDir), {
          origin: siteOrigin,
          isBeta: beta,
          stylesheets,
        }),
      });
    },
  };
}

export default defineConfig(({ mode }: Readonly<ConfigEnv>) => ({
  base: './',
  plugins: mode === 'styleguide' ? [htmlVars()] : [htmlVars(), methodologyPage()],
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
