/** The link of an example into the calculator, in the canonical spelling of the application. */
import { toCanonicalQuery } from '../url/serialise';
import type { AppState } from '../url/types';
import { DATA_VERSION } from './sources';
import type { Example, ExampleLink } from './types';

/** Longest `title` and `desc` of a link (`url/text`); longer texts would be cut by the parser. */
const TITLE_LIMIT = 80;
const DESC_LIMIT = 300;

function linkState(example: Example, link: ExampleLink): AppState {
  const common = {
    series: link.series,
    target: example.target,
    data: DATA_VERSION,
    title: link.title,
    desc: link.desc,
  };
  if (link.mode === 'rent') {
    return { mode: 'rent', value: link.amount, year: link.year, ...common };
  }
  if (link.mode === 'multi') {
    return { mode: 'multi', values: link.values, ...common };
  }
  const [a, b] = link.values;
  return { mode: 'growth', values: [a, b], ...common };
}

/** Query string of the link without `?`, as the application writes it itself. */
function linkQuery(example: Example, link: ExampleLink): string {
  return toCanonicalQuery(linkState(example, link));
}

/** The calculator is one level above `/priklady/`, so the link works at any base path. */
function linkHref(example: Example, link: ExampleLink): string {
  return `../?${linkQuery(example, link)}`;
}

export { DESC_LIMIT, TITLE_LIMIT, linkHref, linkQuery };
