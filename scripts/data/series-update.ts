// Builds the new content of a series file from imported values (used by new-version.ts).
import type { SeriesFile, SeriesValue } from '../../src/data/types.ts';
import type { Forecast } from './importers/cnb-cpi.ts';

/** The series being rewritten, the values to put in and the context of the new version. */
interface CpiInput {
  readonly previous: SeriesFile;
  readonly previousId: string;
  readonly rates: ReadonlyMap<number, number> | undefined;
  readonly forecast: Forecast | undefined;
  readonly date: string;
}

type Values = Record<string, SeriesValue>;

/** Licence of ČSÚ data: CC BY 4.0, further conditions on the linked page. */
const CSU_LICENSE =
  'CC BY 4.0, podmínky ČSÚ: https://csu.gov.cz/podminky_pro_vyuzivani_a_dalsi_zverejnovani_statistickych_udaju_csu';

/** Imported years replace the previous values; earlier years stay. Returns the last final year. */
function applyRates(
  values: Values,
  previous: SeriesFile,
  rates: ReadonlyMap<number, number>,
): number {
  const years = [...rates.keys()];
  const first = Math.min(...years);
  const last = Math.max(...years);
  if (last < previous.last_final_year) {
    throw new Error(
      `CPI: the CSV ends in ${last}, the previous version has final data to ${previous.last_final_year}`,
    );
  }
  if (first > previous.last_final_year + 1) {
    throw new Error(`CPI: the CSV starts in ${first}, leaving a gap after the previous data`);
  }
  for (const [year, v] of rates) {
    values[String(year)] = { v };
  }
  return last;
}

/** Puts in the forecast and, when given, the long-term assumption. Returns the new max_year. */
function applyForecast(
  values: Values,
  { forecast, lastFinal, maxYear }: { forecast: Forecast; lastFinal: number; maxYear: number },
): number {
  const { source, issued, assumption } = forecast;
  const years = [...forecast.values.keys()];
  if (years[0] !== lastFinal + 1) {
    throw new Error(
      `forecast: must start with the first year without final data, ${lastFinal + 1}`,
    );
  }
  for (const [year, v] of forecast.values) {
    values[String(year)] = { v, status: 'forecast', source, issued };
  }
  if (assumption === undefined) {
    return maxYear;
  }
  const newMax = assumption.maxYear ?? maxYear;
  // Years after max_year that the previous version carries are kept up to date too.
  const end = Math.max(newMax, ...Object.keys(values).map(Number));
  for (let year = Math.max(...years) + 1; year <= end; year += 1) {
    values[String(year)] = { v: assumption.v, status: 'assumption', source: assumption.source };
  }
  return newMax;
}

/** Notes of the CPI series, derived from its content so that they cannot go stale. */
function cpiNotes(
  input: CpiInput,
  { values, lastFinal }: { values: Values; lastFinal: number },
): string[] {
  const { previous, previousId, rates, date } = input;
  const notes: string[] = [];
  if (rates === undefined) {
    notes.push(`Roky do ${lastFinal} jsou převzaty beze změny z datové verze ${previousId}.`);
  } else {
    const from = Math.min(...rates.keys());
    notes.push(
      `Roky ${from}–${lastFinal}: průměrná roční míra inflace podle ČSÚ (CEN0101H), staženo ${date}.`,
    );
    if (previous.first_year < from) {
      notes.push(
        `Roky ${previous.first_year}–${from - 1} v otevřených datech ČSÚ nejsou a jsou převzaty beze změny z datové verze ${previousId}.`,
      );
    }
  }
  for (const [year, value] of Object.entries(values)) {
    if (value.status === 'forecast') {
      const issued = value.issued === undefined ? '' : ` (vydána ${value.issued})`;
      notes.push(`Rok ${year}: prognóza, zdroj ${value.source ?? ''}${issued}.`);
    }
  }
  if (Object.values(values).some((value) => value.status === 'assumption')) {
    notes.push('Vzdálenější roky jsou předpoklad, nikoli prognóza ani skutečnost.');
  }
  return notes;
}

function updateCpi(input: CpiInput): SeriesFile {
  const { previous, rates, forecast, date } = input;
  const values: Values = { ...previous.values };
  const lastFinal =
    rates === undefined ? previous.last_final_year : applyRates(values, previous, rates);
  const maxYear =
    forecast === undefined
      ? previous.max_year
      : applyForecast(values, { forecast, lastFinal, maxYear: previous.max_year });
  return {
    ...previous,
    source:
      rates === undefined
        ? previous.source
        : { ...previous.source, retrieved: date, license: CSU_LICENSE },
    last_final_year: lastFinal,
    max_year: maxYear,
    notes: cpiNotes(input, { values, lastFinal }),
    values,
  };
}

/** The wage series is rebuilt from the CSV, which holds its whole history. */
function buildWage(
  wages: ReadonlyMap<number, number>,
  previous: SeriesFile | undefined,
  date: string,
): SeriesFile {
  const first = Math.min(...wages.keys());
  const last = Math.max(...wages.keys());
  if (previous && (first > previous.first_year || last < previous.last_final_year)) {
    throw new Error(
      `wage: the CSV covers ${first}–${last}, the previous version ${previous.first_year}–${previous.last_final_year}`,
    );
  }
  return {
    schema: 1,
    id: 'wage',
    name: 'Průměrná hrubá měsíční mzda',
    short_name: 'průměrné mzdy',
    kind: 'level',
    terms: 'level_growth',
    unit: 'Kč/měsíc',
    period: 'year',
    source: {
      institution: 'ČSÚ',
      title: 'Průměrná hrubá měsíční mzda na přepočtené počty zaměstnanců',
      dataset: 'MZDR',
      url: 'https://data.csu.gov.cz/opendata/sady/MZDR',
      retrieved: date,
      license: CSU_LICENSE,
    },
    first_year: first,
    last_final_year: last,
    max_year: last,
    notes: [
      'Národní hospodářství celkem, přepočtené počty zaměstnanců, zaokrouhleno na celé Kč.',
      `Řada začíná rokem ${first}; starší údaje mají jinou metodiku a nejsou zahrnuty.`,
    ],
    values: Object.fromEntries([...wages].map(([year, v]) => [String(year), { v }])),
  };
}

/** Value with its status and origin, so that a newer forecast of the same value is a change. */
const format = (value: SeriesValue): string => {
  const kind = { final: '', forecast: ' prognóza', assumption: ' předpoklad' };
  const origin = [value.source, value.issued].filter((part) => part !== undefined).join(' ');
  const suffix = origin === '' ? '' : ` (${origin})`;
  return `${value.v.toLocaleString('cs-CZ')}${kind[value.status ?? 'final']}${suffix}`;
};

/** Changelog lines of one series: what a reader of the previous version will see differently. */
function describeChanges(next: SeriesFile, previous: SeriesFile | undefined): string[] {
  if (previous === undefined) {
    return [`Nová řada „${next.name}“, roky ${next.first_year}–${next.last_final_year}.`];
  }
  const changes = Object.entries(next.values).flatMap(([year, value]) => {
    const old = previous.values[year];
    if (old === undefined) {
      return [`${year}: ${format(value)} (nově)`];
    }
    return format(old) === format(value) ? [] : [`${year}: ${format(old)} → ${format(value)}`];
  });
  if (next.max_year !== previous.max_year) {
    changes.push(`nejzazší nabízený rok: ${previous.max_year} → ${next.max_year}`);
  }
  return changes.length === 0 ? [] : [`${next.name} (${next.unit}): ${changes.join('; ')}.`];
}

export { buildWage, describeChanges, updateCpi };
