/** What the rent scenario (IKA-98) shows, derived from the view model. No DOM here. */
import type { RentResult } from '../calc/rent';
import type { SeriesFile } from '../data/types';
import { fmtKc, fmtPercent } from '../format/number';
import { describeError } from '../texts/errors';
import type { ErrorMessage } from '../texts/errors';
import { rentTexts } from '../texts/rent';
import type { RentTexts } from '../texts/rent';
import { DEFAULT_VALUE } from '../url/types';
import { seriesFile } from './single-model';
import type { YearOption } from './single-model';
import type { StepsTableView } from './steps-model';
import type { ViewModel } from './store';

/** Contents of the form; a string amount is the raw text of the URL, shown so that it can be fixed. */
interface RentInputs {
  readonly amount: number | string;
  readonly year: string;
  readonly target: string;
}

interface RentView {
  readonly texts: RentTexts;
  readonly table: StepsTableView;
  readonly file: SeriesFile;
  readonly result: RentResult;
}

interface RentMessages {
  readonly form: readonly ErrorMessage[];
  readonly page: readonly ErrorMessage[];
}

const HEAD = [
  'Rok úpravy',
  'Míra inflace za předchozí rok',
  'Nájemné před úpravou',
  'Nájemné po úpravě',
  'Navýšení',
] as const;

const FIELDS: ReadonlySet<string> = new Set(['value', 'year', 'target']);

function isRentResult(result: ViewModel['result']): result is RentResult {
  return result !== undefined && 'steps' in result;
}

/** The default year of the last raise and of the one to compute: one raise by the last final rate. */
function rentInputs(model: ViewModel): RentInputs {
  const { state } = model.parsed;
  if (state?.mode === 'rent') {
    return { amount: state.value, year: String(state.year), target: String(state.target) };
  }
  const params = new URLSearchParams(model.query);
  const lastFinal = seriesFile(model)?.last_final_year ?? 0;
  const year = params.get('year') ?? String(lastFinal);
  const next = Number(year) + 1;
  return {
    amount: params.get('value') ?? DEFAULT_VALUE,
    year,
    target: params.get('target') ?? String(Number.isNaN(next) ? lastFinal + 1 : next),
  };
}

/**
 * Years of the last raise: those whose rate the first raise uses. The first year of a series is
 * its base and has no rate of its own in the model (as in every scenario), so the earliest is the
 * second year (1994 for the CPI, although the file also lists a rate for 1993).
 */
function rentYearOptions(file: SeriesFile, kind: 'year' | 'target'): YearOption[] {
  const first = file.first_year + (kind === 'year' ? 1 : 2);
  const last = file.last_final_year + (kind === 'year' ? 0 : 1);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => ({
    year: first + index,
    status: 'final',
  }));
}

/** "v roce 2026" for one raise, "v letech 2023–2026" for more. */
function captionOf(first: number, last: number): string {
  const years =
    first === last ? `v roce ${String(last)}` : `v letech ${String(first)}–${String(last)}`;
  return `Nájemné po úpravách ${years}`;
}

function tableOf(result: RentResult): StepsTableView {
  const { steps, amount, final, totalIncrease, to } = result;
  return {
    caption: captionOf(result.from + 1, to),
    head: HEAD,
    rows: steps.map(({ year, ratePct, before, after, increase }) => ({
      cells: [String(year), fmtPercent(ratePct), fmtKc(before), fmtKc(after), fmtKc(increase)],
      tag: '',
      role: year === to ? 'výsledek' : '',
    })),
    foot: ['Celkem', '', fmtKc(amount), fmtKc(final), fmtKc(totalIncrease)],
  };
}

/** Undefined when there is nothing to show (errors, another scenario). */
function rentView(model: ViewModel): RentView | undefined {
  const { parsed, result } = model;
  const file = seriesFile(model);
  if (parsed.state?.mode !== 'rent' || !isRentResult(result) || file === undefined) {
    return undefined;
  }
  return { texts: rentTexts(result), table: tableOf(result), file, result };
}

/** Errors of the controls of the form, and the others as page notices. */
function rentMessages(model: ViewModel, seriesName: (id: string) => string): RentMessages {
  const all = model.parsed.errors.map((error) => describeError(error, seriesName));
  return {
    form: all.filter((message) => FIELDS.has(message.field)),
    page: all.filter((message) => !FIELDS.has(message.field)),
  };
}

export { rentInputs, rentMessages, rentView, rentYearOptions };
export type { RentInputs, RentMessages, RentView };
