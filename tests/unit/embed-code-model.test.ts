/** The embed code of the result on screen (UC-10), from the view models of the fixture data. */
import { describe, expect, it } from 'vitest';
import { embedCodeOf } from '../../src/ui/embed-code-model';
import { modelOf, QUERIES } from './embed-helpers';

const HREF = 'https://beta.example.org/?mode=growth#skip';

describe('embedCodeOf', () => {
  it.each(['single', 'multi', 'growth'] as const)('is made for the %s scenario', async (mode) => {
    const code = embedCodeOf(await modelOf(QUERIES[mode]), HREF);

    expect(code).toContain('<iframe src="https://beta.example.org/embed/?');
    expect(code).toContain(`mode=${mode}`);
  });

  it('carries the title and the description of the link and the data version', async () => {
    const code = embedCodeOf(await modelOf(`${QUERIES.single}&title=Plat&desc=Babi%C4%8Dka`), HREF);

    expect(code).toContain('title=Plat');
    expect(code).toContain('desc=Babi%C4%8Dka');
    expect(code).toContain('data=2026-12-14');
  });

  it('names the result in the title of the frame', async () => {
    const code = embedCodeOf(await modelOf(QUERIES.single), HREF);

    expect(code?.replaceAll(' ', ' ')).toContain('title="Inflační kalkulačka: 2 145 Kč"');
  });

  it('is not made without a result', async () => {
    expect(embedCodeOf(await modelOf('?year=abc&value=xyz'), HREF)).toBeUndefined();
  });
});
