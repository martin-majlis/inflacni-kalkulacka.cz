// oxlint-disable-next-line import/no-nodejs-modules -- the build runs in Node
import path from 'node:path';
import { runnerImport } from 'vite';
import type { ConfigEnv, Plugin } from 'vite';
import type { InflationOptions } from './src/inflation/index.ts';
import type { MethodologyData, PageOptions } from './src/methodology/types.ts';
import { defineConfig } from 'vitest/config';
import { FEED_FILE, renderFeed } from './src/feed/atom.ts';
import { loadExamplesData } from './scripts/examples/load.ts';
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

interface GeneratedPage {
  readonly name: string;
  /** Path in the build, such as `metodika/index.html`. */
  readonly fileName: string;
  /** Source module of the page and the function of it that renders the page. */
  readonly module: string;
  readonly render: 'renderMethodology' | 'renderExamples';
  /** Reads the data of the page from a data directory. */
  readonly load: (dataDir: string) => MethodologyData;
  readonly dataDir: string;
}

/**
 * Generates a static page from the data of the build, with the stylesheets of the calculator
 * (`metodika/` UC-11, `priklady/` IKA-113). `METHODOLOGY_DATA_DIR` names another data directory
 * (the E2E build) for the methodology page.
 */
function generatedPage(page: GeneratedPage): Plugin {
  return {
    name: page.name,
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- hook of Rollup
    async generateBundle(_options, bundle) {
      // Loaded by the module runner of Vite, which resolves the imports of the source as the
      // build does (the config itself is loaded by Node, which needs file extensions).
      const { module } = await runnerImport<
        Record<string, (data: MethodologyData, options: PageOptions) => string>
      >(path.resolve(page.module), { configFile: false, logLevel: 'silent' });
      const render = module[page.render];
      if (render === undefined) {
        throw new Error(`${page.module} does not export ${page.render}`);
      }
      const stylesheets = Object.keys(bundle)
        .filter((name) => name.endsWith('.css'))
        .map((name) => `../${name}`);
      // The script of the generated pages (`src/examples/main.ts`): its entry chunk, named by the entry.
      const scripts = Object.keys(bundle)
        .filter((name) => /^assets\/examples-.+\.js$/u.test(name))
        .map((name) => `../${name}`);
      const data = page.load(path.resolve(page.dataDir));
      const source = render(data, { origin: siteOrigin, isBeta: beta, stylesheets, scripts });
      this.emitFile({ type: 'asset', fileName: page.fileName, source });
    },
  };
}

const methodologyPage = (): Plugin =>
  generatedPage({
    name: 'methodology-page',
    fileName: 'metodika/index.html',
    module: 'src/methodology/page.ts',
    render: 'renderMethodology',
    load: (dir) => loadMethodologyData(dir),
    dataDir: process.env.METHODOLOGY_DATA_DIR ?? 'public/data',
  });

/** The examples are pinned to one data version of `public/data`, also in the E2E build. */
const examplesPage = (): Plugin =>
  generatedPage({
    name: 'examples-page',
    fileName: 'priklady/index.html',
    module: 'src/examples/page.ts',
    render: 'renderExamples',
    load: (dir) => loadExamplesData(dir),
    dataDir: process.env.EXAMPLES_DATA_DIR ?? 'public/data',
  });

/** The Atom feed of data versions (IKA-100), generated from the same data as the methodology. */
const feedFile = (): Plugin => ({
  name: 'atom-feed',
  generateBundle() {
    const dir = path.resolve(process.env.METHODOLOGY_DATA_DIR ?? 'public/data');
    const source = renderFeed(loadMethodologyData(dir), { origin: siteOrigin, isBeta: beta });
    this.emitFile({ type: 'asset', fileName: FEED_FILE, source });
  },
});

/**
 * The pages "Inflace v roce RRRR", the overview `inflace/` and the sitemap that lists them
 * (IKA-99), from the current data version of the same data as the methodology.
 */
const inflationPages = (): Plugin => ({
  name: 'inflation-pages',
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- hook of Rollup
  async generateBundle(_options, bundle) {
    const { module } = await runnerImport<{
      renderInflationPages: (
        data: MethodologyData,
        options: InflationOptions,
      ) => Record<string, string>;
    }>(path.resolve('src/inflation/index.ts'), { configFile: false, logLevel: 'silent' });
    const stylesheets = Object.keys(bundle).filter((name) => name.endsWith('.css'));
    const data = loadMethodologyData(
      path.resolve(process.env.METHODOLOGY_DATA_DIR ?? 'public/data'),
    );
    const pages = module.renderInflationPages(data, {
      origin: siteOrigin,
      isBeta: beta,
      stylesheets,
    });
    for (const [fileName, source] of Object.entries(pages)) {
      this.emitFile({ type: 'asset', fileName, source });
    }
  },
});

export default defineConfig(({ mode }: Readonly<ConfigEnv>) => ({
  base: './',
  plugins:
    mode === 'styleguide'
      ? [htmlVars()]
      : [htmlVars(), methodologyPage(), examplesPage(), feedFile(), inflationPages()],
  build: {
    // The styleguide is a separate entry, built only with `vite build --mode styleguide`.
    outDir: mode === 'styleguide' ? 'dist-styleguide' : 'dist',
    emptyOutDir: true,
    rolldownOptions: {
      // The embed (UC-10) is a second page of the same bundle.
      input:
        mode === 'styleguide'
          ? 'styleguide.html'
          : {
              index: 'index.html',
              embed: 'embed/index.html',
              examples: 'src/examples/main.ts',
            },
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'jsdom',
    // Many jsdom tests (full page mounts, html-validate, data-version scripts) take 1-5 s
    // locally and several times more on a loaded machine; the 5 s default only flakes.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    coverage: {
      provider: 'v8' as const,
      reporter: ['text', 'lcov'],
      include: ['src/**/*.ts'],
    },
  },
}));

export { transformHtml };
