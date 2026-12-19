/** Texts of the optional title and description of a calculation (UC-13). */

/** The label of text written by whoever made the link; it is never shown without it. */
const AUTHOR_LABEL = 'Popis od autora odkazu';

const AUTHOR_FIELDS = {
  summary: 'Přidat název a popis',
  hint: 'Nepovinné. Zobrazí se nad výsledkem, v citaci a v obrázku grafu jako popis od autora odkazu. Jen prostý text.',
  title: 'Název',
  desc: 'Popis',
} as const;

export { AUTHOR_FIELDS, AUTHOR_LABEL };
