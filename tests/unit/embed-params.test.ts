/** The address of the embed (UC-10): `theme` is the only parameter that is not the calculator's. */
import { describe, expect, it } from 'vitest';
import { calculatorUrl, readEmbedParams } from '../../src/embed/params';

describe('readEmbedParams', () => {
  it.each(['light', 'dark', 'auto'] as const)('reads theme=%s', (theme) => {
    expect(readEmbedParams(`?mode=single&theme=${theme}`).theme).toBe(theme);
  });

  it('is auto without a theme and for a theme it does not know', () => {
    expect(readEmbedParams('?mode=single').theme).toBe('auto');
    expect(readEmbedParams('?theme=blue').theme).toBe('auto');
    expect(readEmbedParams('').theme).toBe('auto');
  });

  it('hands the rest of the query on as it is', () => {
    expect(readEmbedParams('?theme=dark&values=2000:100,2001:200&title=A%20B').search).toBe(
      '?values=2000:100,2001:200&title=A%20B',
    );
  });

  it('has no query when there is nothing but the theme', () => {
    expect(readEmbedParams('?theme=dark').search).toBe('');
    expect(readEmbedParams('').search).toBe('');
  });
});

describe('readEmbedParams: chart only', () => {
  it('reads only=chart and does not hand it on', () => {
    const params = readEmbedParams('?only=chart&mode=single&theme=dark');

    expect(params).toMatchObject({ chartOnly: true, search: '?mode=single' });
  });

  it('hands the view of the calculator on: it is not the parameter of the embed', () => {
    const params = readEmbedParams('?mode=single&view=drawer&only=chart');

    expect(params).toMatchObject({ chartOnly: true, search: '?mode=single&view=drawer' });
    expect(readEmbedParams('?view=chart')).toMatchObject({
      chartOnly: false,
      search: '?view=chart',
    });
  });

  it('shows everything without it or for another value', () => {
    expect(readEmbedParams('?mode=single')).toMatchObject({ chartOnly: false });
    expect(readEmbedParams('?only=card')).toMatchObject({ chartOnly: false });
  });
});

describe('calculatorUrl', () => {
  it.each([
    ['https://example.org/embed/?theme=dark', 'https://example.org/?mode=single'],
    ['https://example.org/beta/embed/#x', 'https://example.org/beta/?mode=single'],
    ['https://example.org/embed/index.html', 'https://example.org/?mode=single'],
  ])('%s', (href, expected) => {
    expect(calculatorUrl(href, '?mode=single')).toBe(expected);
  });
});
