/** What the footer says for a view model: the data version and every series behind the numbers. */
import type { SeriesFile } from '../data/types';
import { PRICES_LEGEND } from '../texts/series';
import { DEFAULT_SERIES } from '../url/types';
import { comparisonOf } from './comparison-model';
import { forecastNote, renderFooter } from './footer';
import { seriesFile } from './single-model';
import type { ViewModel } from './store';

const REPO_URL = 'https://github.com/martin-majlis/inflacni-kalkulacka.cz';

/**
 * The attribution of forecast and assumed years of the chosen series; one of consumer prices shown
 * beside another series says that it is theirs.
 */
function noteOf([chosen, compared]: readonly SeriesFile[]): string | undefined {
  const own = chosen && forecastNote(chosen.values);
  const prices = compared && forecastNote(compared.values);
  return own ?? (prices === undefined ? undefined : `${PRICES_LEGEND}: ${prices}`);
}

/** The footer describes the data version and every series the numbers on screen come from. */
function footerFor(model: ViewModel): HTMLElement | undefined {
  const file = seriesFile(model);
  if (file === undefined) {
    return undefined;
  }
  const compared = comparisonOf(model)?.cpi;
  const files = compared === undefined ? [file] : [file, compared];
  // Their data may be of different dates (AC-07.9); CPI alone has the date of the version.
  const dated = file.id !== DEFAULT_SERIES;
  return renderFooter({
    dataVersionId: model.version.id,
    updatedAt: model.version.published,
    sources: files.map(({ source }) =>
      dated ? { ...source, updatedAt: source.retrieved } : source,
    ),
    repoUrl: REPO_URL,
    lastFinalYear: file.last_final_year,
    forecastNote: noteOf(files),
  });
}

export { footerFor };
