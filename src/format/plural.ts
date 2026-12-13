/** Czech noun forms for 1, 2-4 and 5+ (also 0 and fractions): `['rok', 'roky', 'let']`. */
type PluralForms = readonly [one: string, few: string, other: string];

const RULES = new Intl.PluralRules('cs');

/**
 * Picks the Czech form for `n` (`1 rok`, `2 roky`, `5 let`, `21 let`). The sign is ignored.
 * Fractions use the last form, which is only right for nouns whose genitive plural
 * matches it; sentences should avoid fractional counts.
 */
function plural(n: number, forms: PluralForms): string {
  const category = RULES.select(Math.abs(n));
  if (category === 'one') {
    return forms[0];
  }
  return category === 'few' ? forms[1] : forms[2];
}

export { plural };
export type { PluralForms };
