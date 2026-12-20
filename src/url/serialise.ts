/**
 * Canonical query string of an `AppState` (docs/use-cases.md 4.5): `mode` and `data` always,
 * inputs relevant for the mode always, defaults (`series=cpi`, `view=value`, no `express`) and
 * irrelevant parameters never, fixed order, dot decimals, ASCII only. Pure.
 */
import { canonicalValues, formatAmount } from './values';
import { DEFAULT_SERIES } from './types';
import type { AppState } from './types';

/** `encodeURIComponent` that keeps `:` and `,`, which stay readable in `values` and `express`. */
function encode(text: string): string {
  return (
    encodeURIComponent(text)
      .replaceAll('%3A', ':')
      .replaceAll('%2C', ',')
      // Left alone by `encodeURIComponent`, but they end or break a link in a text (4.5.7).
      .replaceAll(
        /['()!*]/gu,
        (char) => `%${(char.codePointAt(0) ?? 0).toString(16).toUpperCase()}`,
      )
  );
}

type Pair = readonly [string, string];

function modeParams(state: AppState): readonly Pair[] {
  if (state.mode === 'single' || state.mode === 'rent') {
    return [
      ['value', formatAmount(state.value)],
      ['year', String(state.year)],
      ['target', String(state.target)],
    ];
  }
  // The two values of `growth` are not joined, merged or sorted: A stays A.
  const values =
    state.mode === 'growth'
      ? state.values.map(({ year, amount }) => `${String(year)}:${formatAmount(amount)}`).join(',')
      : canonicalValues(state.values);
  return [
    ['values', values],
    ['target', String(state.target)],
  ];
}

/** Query string without the leading `?`; the parameter order is rule 4.5.5. */
function toCanonicalQuery(state: AppState): string {
  const pairs: Pair[] = [['mode', state.mode]];
  if (state.series !== DEFAULT_SERIES) {
    pairs.push(['series', state.series]);
  }
  pairs.push(...modeParams(state));
  if (state.express !== undefined) {
    pairs.push(['express', state.express]);
  }
  if (state.view !== undefined) {
    pairs.push(['view', state.view]);
  }
  for (const name of ['title', 'desc'] as const) {
    const text = state[name];
    if (text !== undefined) {
      pairs.push([name, text]);
    }
  }
  pairs.push(['data', state.data]);
  return pairs.map(([name, value]) => `${name}=${encode(value)}`).join('&');
}

export { toCanonicalQuery };
