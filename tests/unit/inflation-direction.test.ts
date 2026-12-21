// @vitest-environment jsdom
/** Wording of the conversion by the direction of time and the attribution of early years (IKA-99). */
import { describe, expect, it } from 'vitest';
import { file, graphOf, overviewDoc, pageDoc, textOf } from './inflation-helpers';

const AFTER = [file.last_final_year + 1, file.last_final_year + 2, file.max_year];
const BEFORE = [file.first_year + 1, 2010, file.last_final_year - 1];

describe.each(AFTER)('conversion of the later year %i', (year) => {
  const text = textOf(pageDoc(year), 'main');

  it('says that prices rise and purchasing power falls, never that prices fell', () => {
    expect(text).toContain(`mezi roky ${file.last_final_year} a ${year} vzrostou`);
    expect(text).toContain('kupní síla klesne');
    expect(text).not.toContain('klesly');
  });
});

describe.each(BEFORE)('conversion of the earlier year %i', (year) => {
  it('says that prices rose up to the target year', () => {
    const text = textOf(pageDoc(year), 'main');

    expect(text).toContain(`mezi roky ${year} a ${file.last_final_year} vzrostly`);
    expect(text).not.toContain('kupní síla klesne');
  });
});

describe('attribution and coverage', () => {
  it('does not attribute the years before the open data to ČSÚ in the lead', () => {
    expect(textOf(pageDoc(file.first_year), '.lead')).not.toContain('ČSÚ');
  });

  it('describes the coverage of the dataset as the description does', () => {
    const dataset = graphOf(overviewDoc()).find((node) => node['@type'] === 'Dataset');

    const span = `${file.first_year}–${file.last_final_year}`;

    expect(dataset).toMatchObject({ temporalCoverage: span.replace('–', '/') });
    expect(JSON.stringify(dataset)).toContain(span);
  });
  });
});
