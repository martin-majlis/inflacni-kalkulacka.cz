/** The application on the real data, for the tests of the page of examples. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createDataLoader } from '../../src/data/loader';
import { EXAMPLES } from '../../src/examples';
import type { Example, ExampleLink } from '../../src/examples';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { toCanonicalQuery } from '../../src/url/serialise';

const DATA = join(import.meta.dirname, '..', '..', 'public', 'data');

const loader = createDataLoader(async (url) => {
  const path = new URL(url).pathname.split('/data/')[1] ?? '';
  return new Response(await readFile(join(DATA, path), 'utf8'));
});

/** The model of the application for a query: what the calculator shows when it is opened. */
async function modelOf(query: string): Promise<ViewModel> {
  const store = createStore({ loader });
  let model: ViewModel | undefined;
  store.subscribe((next) => {
    model = next;
  });
  await store.load(query);
  if (model === undefined) {
    throw new Error('The store did not answer');
  }
  return model;
}

/** Every link of every example with its name `example/link`. */
const ALL: readonly (readonly [string, Example, ExampleLink])[] = EXAMPLES.flatMap((example) =>
  example.links.map((link) => [`${example.id}/${link.id}`, example, link] as const),
);

const BY_NAME = new Map(ALL.map(([name, example, link]) => [name, [example, link] as const]));

/** The pair of a name; fails loudly for an unknown one. */
function linkNamed(name: string): readonly [Example, ExampleLink] {
  const pair = BY_NAME.get(name);
  if (pair === undefined) {
    throw new Error(`No link ${name}`);
  }
  return pair;
}

/** The canonical query the application writes for a query; undefined when it has errors. */
async function canonicalOf(query: string): Promise<string | undefined> {
  const model = await modelOf(query);
  const { state } = model.parsed;
  return state === undefined ? undefined : toCanonicalQuery(state);
}

export { ALL, DATA, canonicalOf, linkNamed, loader, modelOf };
