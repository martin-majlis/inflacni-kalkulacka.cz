/** Guards of rules whose effect jsdom cannot measure. */
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('long words without spaces', () => {
  it.each([
    ['form', '.field__error'],
    ['feedback', '.notice'],
  ])('wrap in %s.css %s (no horizontal scroll at 320 px)', async (file, selector) => {
    const css = await readFile(`src/styles/components/${file}.css`, 'utf8');
    const rule = css.slice(css.indexOf(`\n${selector} {`)).split('}')[0];

    expect(rule).toContain('overflow-wrap: anywhere;');
  });
});
