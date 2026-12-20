/** Czech texts of the embed code (UC-10). */

const EMBED_SUMMARY = 'Vložit na web';
const EMBED_HINT =
  'Zkopírujte kód a vložte ho do stránky nebo článku. Ukáže tento výsledek s grafem.';
const EMBED_LABEL = 'Kód pro vložení na web';
const EMBED_COPY = 'Kopírovat kód';
const EMBED_COPIED = 'Kód zkopírován';
const EMBED_COPY_FAILED = 'Kopírování není dostupné. Zkopírujte Ctrl+C označený text z pole.';
const EMBED_NOTE =
  'Vložený výsledek uvádí zdroj dat a odkaz na kalkulačku, nechte je prosím viditelné. ' +
  'Nepoužívá cookies ani sledování. Druhý řádek kódu (skript) je nepovinný: ' +
  'přizpůsobí výšku rámečku obsahu.';
/** The comment above the optional script of the code. */
const EMBED_SCRIPT_COMMENT = 'Nepovinné: výška rámečku se přizpůsobí obsahu.';

/** The title of the frame, which a screen reader reads before it enters the frame. */
const embedTitle = (headline: string): string => `Inflační kalkulačka: ${headline}`;

export {
  EMBED_COPIED,
  EMBED_COPY,
  EMBED_COPY_FAILED,
  EMBED_HINT,
  EMBED_LABEL,
  EMBED_NOTE,
  EMBED_SCRIPT_COMMENT,
  EMBED_SUMMARY,
  embedTitle,
};
