// Reads the data of the page of examples (IKA-113): the version the links are pinned to, with the
// series `cpi` and `wage` that the previews are computed from.
import { DATA_VERSION } from '../../src/examples/sources.ts';
import type { MethodologyData } from '../../src/methodology/types.ts';
import { loadMethodologyData } from '../methodology/load.ts';

/** @param {string} root - A data directory such as `public/data`. */
function loadExamplesData(root: string): MethodologyData {
  return loadMethodologyData(root, DATA_VERSION);
}

export { loadExamplesData };
