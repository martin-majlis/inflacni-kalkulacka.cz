/**
 * Czech texts of the errors of UC-12 (NF-26). Errors are data (`UrlError`: code, field, params);
 * this is the only place that turns them into sentences. Pure.
 */
import { plural } from '../format/plural';
import type { DuplicateYear, ParamError, UrlError, ValuesItemReason } from '../url/types';
import { describeRentError, isRentError } from './rent-errors';
import { yearList } from './sentences';

/** A one-click correction offered next to the message ("Použít rok 1993"). */
interface ErrorFix {
  readonly label: string;
  /** URL parameter to change. */
  readonly param: string;
  /** New value; undefined removes the parameter (= the default is used). */
  readonly value: string | undefined;
}

interface ErrorMessage {
  /** Form field / URL parameter the message belongs to. */
  readonly field: string;
  readonly text: string;
  readonly fix?: ErrorFix;
}

type SeriesName = (seriesId: string) => string;
type ItemParams = Extract<ParamError, { code: 'VALUES_ITEM' }>['params'];

const AMOUNT_EXAMPLES = 'Příklady: 12345; 12 345,67.';

const AMOUNT_REASONS: Record<'empty' | 'invalid' | 'ambiguous', (text: string) => string> = {
  empty: () => `Částka chybí. ${AMOUNT_EXAMPLES}`,
  invalid: (text) => `„${text}“ není platná částka. ${AMOUNT_EXAMPLES}`,
  ambiguous: (text) =>
    `„${text}“ je nejednoznačná částka, použijte jen jeden oddělovač desetin. ${AMOUNT_EXAMPLES}`,
};

const ITEM_REASONS: Record<ValuesItemReason, string> = {
  format: 'očekávaný tvar je rok:částka nebo od-do:částka',
  range_order: 'počáteční rok je větší než koncový',
  bad_year: 'rok není platný',
  too_many: 'je zadáno příliš mnoho roků',
  too_long: 'zadání je příliš dlouhé',
  empty: 'částka chybí',
  invalid: 'částka není platná',
  ambiguous: 'částka je nejednoznačná',
  too_large: 'částka je příliš velká',
};

const PARAM_NAMES: Record<'mode' | 'series' | 'express' | 'view', string> = {
  mode: 'scénář (mode)',
  series: 'řada (series)',
  express: 'vyjádření (express)',
  view: 'zobrazení (view)',
};

/** `2026-12-15` -> `15. 12. 2026`. */
function czechDate(id: string): string {
  const [year, month, day] = id.split('-').map(Number);
  return `${String(day)}. ${String(month)}. ${String(year)}`;
}

function yearOutOfRange(
  error: Extract<UrlError, { code: 'YEAR_OUT_OF_RANGE' }>,
  seriesName: SeriesName,
): ErrorMessage {
  const { year, first, max, series } = error.params;
  const text =
    `Rok ${String(year)} není podporován. Data řady ${seriesName(series)} jsou v této ` +
    `datové verzi k dispozici pro roky ${String(first)}–${String(max)}.`;
  // `values` has no single year to replace; the user edits the list.
  if (error.field === 'values') {
    return { field: error.field, text };
  }
  const nearest = year < first ? first : max;
  return {
    field: error.field,
    text,
    fix: { label: `Použít rok ${String(nearest)}`, param: error.field, value: String(nearest) },
  };
}

type YearError = Extract<UrlError, { code: 'YEAR_OUT_OF_RANGE' }>;

/** One message for all the years of `values` outside the series, not one per year. */
function describeYearsOutOfRange(
  errors: readonly YearError[],
  seriesName: SeriesName,
  field: string,
): ErrorMessage[] {
  const [error] = errors;
  if (error === undefined) {
    return [];
  }
  if (errors.length === 1) {
    return [{ ...yearOutOfRange(error, seriesName), field }];
  }
  const { first, max, series } = error.params;
  const years = errors.map((item) => item.params.year).toSorted((a, b) => a - b);
  const text =
    `Nepodporované ${yearList(years)}. Data řady ${seriesName(series)} jsou v této ` +
    `datové verzi k dispozici pro roky ${String(first)}–${String(max)}.`;
  return [{ field, text }];
}

/**
 * The year of the target and another one outside the series give the same words and the same
 * button: those of the target say which year they mean.
 */
function distinctTarget(messages: readonly ErrorMessage[]): readonly ErrorMessage[] {
  return messages.map((message) => {
    const twin = messages.some((other) => other !== message && other.text === message.text);
    if (message.field !== 'target' || !twin) {
      return message;
    }
    const { fix } = message;
    return {
      ...message,
      text: message.text.replace(/^Rok /u, 'Cílový rok '),
      ...(fix && { fix: { ...fix, label: fix.label.replace('rok', 'cílový rok') } }),
    };
  });
}

/** Stands for the messages that are not listed. */
function describeMore(count: number): string {
  return `A ještě ${String(count)} ${plural(count, ['chyba', 'chyby', 'chyb'])}.`;
}

function seriesNotInVersion(
  error: Extract<UrlError, { code: 'SERIES_NOT_IN_VERSION' }>,
  seriesName: SeriesName,
): ErrorMessage {
  const { series, oldestVersionWithSeries } = error.params;
  const text = `Řada ${seriesName(series)} v této datové verzi není k dispozici.`;
  if (oldestVersionWithSeries === null) {
    return { field: error.field, text };
  }
  return {
    field: error.field,
    text: `${text} Je k dispozici od datové verze ${czechDate(oldestVersionWithSeries)}.`,
    // Only on a click: the version of a link is never replaced silently (AC-12.4).
    fix: { label: 'Použít novější verzi', param: 'data', value: oldestVersionWithSeries },
  };
}

/** A line of a legacy URL (AC-02.4); its format differs from an item of the canonical `values`. */
function lineText(line: number, reason: ValuesItemReason, text: string): string {
  if (reason === 'bad_year') {
    const [year = ''] = text.split(';');
    return `Řádek ${String(line)}: rok „${year.trim()}“ není platný.`;
  }
  const why = reason === 'format' ? 'očekávaný tvar je rok;hodnota' : ITEM_REASONS[reason];
  return `Řádek ${String(line)}: „${text}“ – ${why}.`;
}

function itemText({ item, reason, text, unit }: ItemParams): string {
  if (item === 0) {
    return `Zadání je neplatné: ${ITEM_REASONS[reason]}.`;
  }
  return unit === 'line'
    ? lineText(item, reason, text)
    : `Položka ${String(item)} („${text}“): ${ITEM_REASONS[reason]}.`;
}

/** Errors found by the URL parser (`ParamError`). */
function describeParamError(error: ParamError): ErrorMessage {
  if (error.code === 'INVALID_AMOUNT') {
    return { field: error.field, text: AMOUNT_REASONS[error.params.reason](error.params.text) };
  }
  if (error.code === 'INVALID_YEAR') {
    return {
      field: error.field,
      text: `„${error.params.text}“ není platný rok. Zadejte rok číslicemi, například 2000.`,
    };
  }
  if (error.code === 'UNKNOWN_VALUE') {
    return {
      field: error.field,
      text: `Hodnota „${error.params.value}“ parametru ${PARAM_NAMES[error.field]} není známá.`,
      // Removing `mode` would make the URL a legacy one with other defaults (IKA-12).
      fix: {
        label: 'Použít výchozí hodnotu',
        param: error.field,
        value: error.field === 'mode' ? 'single' : undefined,
      },
    };
  }
  if (error.code === 'VALUES_ITEM') {
    return { field: error.field, text: itemText(error.params) };
  }
  if (error.code === 'VALUES_COUNT') {
    return {
      field: error.field,
      text: `Zadejte právě dvě částky s rokem (zadáno: ${String(error.params.count)}).`,
    };
  }
  return { field: error.field, text: 'Zadejte aspoň jednu částku s rokem.' };
}

/** Czech message of one error; `seriesName` maps a series id to its name (default: the id). */
function describeError(
  error: UrlError,
  seriesName: SeriesName = (seriesId) => seriesId,
): ErrorMessage {
  if (error.code === 'YEAR_OUT_OF_RANGE') {
    return yearOutOfRange(error, seriesName);
  }
  if (error.code === 'AMOUNT_TOO_LARGE') {
    return { field: error.field, text: 'Částka je příliš velká.' };
  }
  if (error.code === 'SERIES_NOT_IN_VERSION') {
    return seriesNotInVersion(error, seriesName);
  }
  if (isRentError(error)) {
    return describeRentError(error);
  }
  return describeParamError(error);
}

/** Warning of UC-02/A5 shown with the result when `count` items of `values` were ignored. */
function describeIgnored(count: number): string {
  const what = plural(count, [
    'řádek byl ignorován',
    'řádky byly ignorovány',
    'řádků bylo ignorováno',
  ]);
  return `${String(count)} ${what}.`;
}

/** Notice of UC-02/A2 for a year entered more than once. */
function describeDuplicateYear({ year, count }: DuplicateYear): string {
  return `Rok ${String(year)} je zadán ${String(count)}×, částky byly sečteny.`;
}

/** Stands for the duplicate years that are not listed. */
function describeMoreDuplicates(count: number): string {
  const years = plural(count, ['dalšího roku', 'dalších let', 'dalších let']);
  return `Částky byly sečteny i u ${String(count)} ${years}.`;
}

/** Warning of UC-03/A2: the `data` of the link does not exist. */
function describeMissingVersion(requested: string, used: string): string {
  return `Datová verze ${requested} neexistuje, použita verze ${used}.`;
}

interface NewerData {
  /** Publication date of the version of the link and of the current one, `YYYY-MM-DD`. */
  readonly published: string;
  readonly currentPublished: string;
  /** Formatted headline numbers of the version of the link and of the current one. */
  readonly oldAmount: string;
  readonly newAmount: string;
}

/** A date that does not break at the end of a line. */
const unbroken = (id: string): string => czechDate(id).replaceAll(' ', '\u00A0');

/** UC-03 A1. */
function describeNewerData({
  published,
  currentPublished,
  oldAmount,
  newAmount,
}: NewerData): string {
  return (
    `Výsledek je spočítán z dat zveřejněných ${unbroken(published)}. ` +
    `S aktuálními daty (${unbroken(currentPublished)}) vychází ${newAmount} místo ${oldAmount}.`
  );
}

/** OQ-05: the link over the soft and over the hard limit. */
const LINK_LONG =
  'Odkaz je dlouhý a nemusí fungovat ve všech aplikacích; zkraťte řady nebo použijte rozsahy.';
const LINK_TOO_LONG =
  'Odkaz je příliš dlouhý: adresní řádek se neaktualizuje a odkaz nejde zkopírovat, takže po ' +
  'obnovení stránky se poslední úpravy ztratí. Zkraťte řady nebo použijte rozsahy.';

const LOAD_FAILED = 'Data se nepodařilo načíst. Zkontrolujte připojení a načtěte stránku znovu.';

export {
  describeDuplicateYear,
  describeError,
  describeIgnored,
  describeMissingVersion,
  describeMore,
  describeMoreDuplicates,
  describeNewerData,
  describeYearsOutOfRange,
  distinctTarget,
  LINK_LONG,
  LINK_TOO_LONG,
  LOAD_FAILED,
};
export type { ErrorFix, ErrorMessage, YearError };
