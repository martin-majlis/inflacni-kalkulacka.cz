import type { ConfigEnv, Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const siteOrigin = (process.env.SITE_ORIGIN ?? 'https://inflacni-kalkulacka.cz').replace(
  /\/+$/u,
  '',
);
const beta = process.env.BETA === '1';

// Substitutes build-time variables in index.html (static canonical, beta noindex).
function htmlVars(): Plugin {
  return {
    name: 'html-vars',
    transformIndexHtml(html) {
      return html
        .replaceAll('%SITE_ORIGIN%', siteOrigin)
        .replace('<!--BETA_ROBOTS-->', beta ? '<meta name="robots" content="noindex" />' : '');
    },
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
