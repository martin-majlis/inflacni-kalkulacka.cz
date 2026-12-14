/** TypeScript types of the data files; keep in sync with public/data/schema/*.schema.json. */

type SeriesKind = 'rate' | 'level';
type ValueStatus = 'final' | 'forecast' | 'assumption';
type Terms = 'prices' | 'level_growth';
/** `convert`: a value of `series` (UC-07); `express`: the amount is divided by it (UC-08). */
type SeriesUse = 'convert' | 'express';

interface ManifestVersion {
  /** Format YYYY-MM-DD (publication date). */
  readonly id: string;
  readonly published: string;
  /** Series ids contained in the version. */
  readonly series: readonly string[];
  readonly note: string;
}

interface Manifest {
  readonly schema: 1;
  /** Ascending by id; the current version is the last one. */
  readonly versions: readonly ManifestVersion[];
}

interface VersionMeta {
  readonly schema: 1;
  readonly id: string;
  readonly published: string;
  readonly updated: string;
  readonly changelog: readonly string[];
  readonly series: Readonly<Record<string, { readonly file: string }>>;
}

interface SeriesSource {
  readonly institution: string;
  readonly title: string;
  readonly dataset?: string;
  readonly url?: string;
  readonly retrieved: string;
  readonly license?: string;
}

interface SeriesValue {
  readonly v: number;
  /** Default `final`. */
  readonly status?: ValueStatus;
  /** Required for forecast and assumption. */
  readonly source?: string;
  readonly issued?: string;
}

interface SeriesFile {
  readonly schema: 1;
  readonly id: string;
  readonly name: string;
  readonly short_name: string;
  readonly kind: SeriesKind;
  /** Default `prices`. */
  readonly terms?: Terms;
  /** Default `['convert']`. */
  readonly uses?: readonly SeriesUse[];
  readonly unit: string;
  readonly period: 'year';
  readonly source: SeriesSource;
  readonly first_year: number;
  readonly last_final_year: number;
  readonly max_year: number;
  readonly notes: readonly string[];
  /** Keys are years as strings; years above max_year are allowed but never offered. */
  readonly values: Readonly<Record<string, SeriesValue>>;
}

export type {
  SeriesKind,
  ValueStatus,
  Terms,
  SeriesUse,
  ManifestVersion,
  Manifest,
  VersionMeta,
  SeriesSource,
  SeriesValue,
  SeriesFile,
};
