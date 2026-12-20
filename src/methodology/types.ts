/** Input and options of the methodology page. */
import type { ManifestVersion, SeriesFile, VersionMeta } from '../data/types';

interface VersionEntry {
  readonly manifest: ManifestVersion;
  readonly meta: VersionMeta;
}

interface MethodologyData {
  /** Every published version, ascending; the current one is the last. */
  readonly versions: readonly VersionEntry[];
  /** The series of the current version. */
  readonly series: readonly SeriesFile[];
}

interface PageOptions {
  /** Address of the site without a trailing slash, for the canonical address and JSON-LD. */
  readonly origin: string;
  /** A beta is noindex and has no canonical address of its own. */
  readonly isBeta: boolean;
  /** Stylesheets of the built calculator, as addresses relative to the page. */
  readonly stylesheets: readonly string[];
  /** Scripts of the built site the page loads (the page of examples), relative to the page. */
  readonly scripts?: readonly string[];
}

export type { MethodologyData, PageOptions, VersionEntry };
