/**
 * "Přepočítat podle" (UC-07): the choice of the series of the data version of the URL. It is shown
 * only when there is something to choose from. A choice changes `series` only: years the new series
 * does not have stay and are reported as errors (UC-12).
 */
import type { SeriesFile } from '../data/types';
import { knownSeriesName, PICKER_LABEL, seriesInfo, UNKNOWN_SERIES } from '../texts/series';
import { DEFAULT_SERIES } from '../url/types';
import { element } from './dom';
import { selectYear } from './form-controls';
import { modeOf } from './scenario-memory';
import type { ViewModel } from './store';

interface SeriesPicker {
  readonly element: HTMLDivElement;
  readonly update: (model: ViewModel) => void;
}

/** The series of the query, also an unknown one, so that the select does not claim another. */
const chosenSeries = ({ parsed, query }: ViewModel): string =>
  parsed.state?.series ?? new URLSearchParams(query).get('series') ?? DEFAULT_SERIES;

const convertible = (files: readonly SeriesFile[]): readonly SeriesFile[] =>
  files.filter((file) => file.uses?.includes('convert') ?? true);

function createParts() {
  const root = element('div', 'series-picker');
  root.dataset.slot = 'series';
  root.hidden = true;
  const select = element('select', 'select');
  select.id = 'series-picker';
  select.name = 'series';
  const label = element('label', 'field__label', PICKER_LABEL);
  label.htmlFor = select.id;
  const info = element('p', 'series-picker__info muted');
  info.id = 'series-picker-info';
  select.setAttribute('aria-describedby', info.id);
  const field = element('div', 'field');
  field.append(label, select);
  root.append(field, info);
  return { root, select, info };
}

/** `onSelect` gets the `series` parameter of the URL; the default one is left out. */
function createSeriesPicker(onSelect: (series: string | undefined) => void): SeriesPicker {
  const { root, select, info } = createParts();
  let offered = '';
  select.addEventListener('change', () => {
    onSelect(select.value === DEFAULT_SERIES ? undefined : select.value);
  });
  return {
    element: root,
    update: (model) => {
      const files = convertible(model.series);
      // The rent clause names consumer prices only (IKA-98), there is nothing to choose.
      root.hidden = files.length < 2 || modeOf(model) === 'rent';
      if (root.hidden) {
        return;
      }
      const signature = JSON.stringify(files.map(({ id, name }) => [id, name]));
      if (signature !== offered) {
        offered = signature;
        select.replaceChildren(...files.map(({ id, name }) => new Option(name, id)));
      }
      const id = chosenSeries(model);
      selectYear(select, id);
      // A series the version does not have is offered by its name, never by its id.
      const extra = select.querySelector('[data-unsupported]');
      if (extra !== null) {
        extra.textContent = knownSeriesName(id) ?? UNKNOWN_SERIES;
      }
      const file = files.find((item) => item.id === id);
      info.textContent = file === undefined ? '' : seriesInfo(file);
    },
  };
}

export { createSeriesPicker };
