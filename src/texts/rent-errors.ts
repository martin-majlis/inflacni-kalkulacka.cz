/**
 * Czech texts of the errors of the rent scenario (IKA-98, UC-12): what the clause cannot use and
 * why, with a one-click correction where there is one. Pure.
 */
import type { RentError } from '../calc/rent-validate';
import type { ErrorMessage } from './errors';

const isRentError = (error: { readonly code: string }): error is RentError =>
  error.code.startsWith('RENT_');

type Target = Extract<RentError, { code: 'RENT_TARGET' }>['params'];

function targetMessage({ reason, target, year, last, lastFinal }: Target): ErrorMessage {
  if (reason === 'order') {
    const next = year + 1;
    return {
      field: 'target',
      text: `Rok výpočtu musí být pozdější než rok poslední úpravy (${String(year)}).`,
      ...(next <= last && {
        fix: { label: `Použít rok ${String(next)}`, param: 'target', value: String(next) },
      }),
    };
  }
  return {
    field: 'target',
    text:
      `Úpravu v roce ${String(target)} nejde spočítat: potřebuje průměrnou roční míru inflace za rok ` +
      `${String(target - 1)}, která ještě není zveřejněna jako konečná (konečná data jsou do roku ` +
      `${String(lastFinal)}). Prognózu ani odhad nepoužíváme.`,
    fix: { label: `Použít rok ${String(last)}`, param: 'target', value: String(last) },
  };
}

function describeRentError(error: RentError): ErrorMessage {
  if (error.code === 'RENT_SERIES') {
    return {
      field: 'series',
      text: 'Inflační doložka se počítá z průměrné roční míry inflace, jiná řada se nepoužije.',
      fix: { label: 'Použít inflaci', param: 'series', value: undefined },
    };
  }
  if (error.code === 'RENT_AMOUNT') {
    return { field: 'value', text: 'Nájemné musí být kladná částka.' };
  }
  if (error.code === 'RENT_YEAR') {
    const { year, first, last } = error.params;
    const nearest = year < first ? first : last;
    return {
      field: 'year',
      text: `Rok poslední úpravy musí být z let ${String(first)}–${String(last)}: používá se jen konečná míra inflace.`,
      fix: { label: `Použít rok ${String(nearest)}`, param: 'year', value: String(nearest) },
    };
  }
  return targetMessage(error.params);
}

export { describeRentError, isRentError };
