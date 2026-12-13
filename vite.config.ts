import type { Plugin } from 'vite';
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

export default defineConfig({
  base: './',
  plugins: [htmlVars()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'jsdom',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.ts'],
    },
  },
});
