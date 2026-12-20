/** The name of a series for the texts of errors: from the loaded data, or a known one. */
import { knownSeriesName } from '../texts/series';
import type { ViewModel } from './store';

const seriesNames =
  ({ series }: Pick<ViewModel, 'series'>) =>
  (id: string): string =>
    series.find((file) => file.id === id)?.name ?? knownSeriesName(id) ?? id;

export { seriesNames };
