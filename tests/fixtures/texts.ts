import { convertSingle } from '../../src/calc/convert';
import { convertMulti } from '../../src/calc/multi';
import { buildSeries } from '../../src/calc/series';
import type { SeriesFile } from '../../src/data/types';
import { multiTexts, singleTexts } from '../../src/texts/sentences';
import type { ResultTexts } from '../../src/texts/sentences';
import { cpiFile as v0Cpi } from './calc';

const spaced = (text: string): string => text.replaceAll('\u00A0', ' ');
const optional = (text: string | null): string | null => (text === null ? null : spaced(text));

/** Texts with plain spaces instead of U+00A0, for readable expectations. */
function plain(texts: ResultTexts | null): ResultTexts {
  if (texts === null) {
    throw new Error('No texts');
  }
  const note = texts.forecastNote;
  return {
    headline: spaced(texts.headline),
    sentence: spaced(texts.sentence),
    secondary: optional(texts.secondary),
    forecastNote: note === null ? null : { ...note, detail: spaced(note.detail) },
    explanation: optional(texts.explanation),
  };
}

interface Request {
  readonly amount: number;
  readonly from: number;
  readonly to: number;
}

function convert(request: Request, file: SeriesFile = v0Cpi): ResultTexts {
  const result = convertSingle(buildSeries(file), request);
  return plain(singleTexts(result, request, file));
}

const single = (from: number, to: number, file?: SeriesFile): ResultTexts =>
  convert({ amount: 1000, from, to }, file);

function multi(
  entries: readonly (readonly [number, number])[],
  target: number,
  file: SeriesFile = v0Cpi,
): ResultTexts {
  const list = entries.map(([year, amount]) => ({ year, amount }));
  const result = convertMulti(list, target, buildSeries(file));
  return plain(multiTexts(result, target, file));
}

const everyYear = (from: number, to: number): [number, number][] =>
  Array.from({ length: to - from + 1 }, (_, index) => [from + index, 1000]);

export { convert, everyYear, multi, single };
