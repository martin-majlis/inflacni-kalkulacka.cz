/**
 * Resolves a data path relative to the document base URI, so the site works
 * both at the domain root and under a sub-path such as /beta/.
 * The path must be relative; never start it with '/'.
 */
export function dataUrl(path: string): URL {
  if (path.startsWith('/')) {
    throw new Error(`dataUrl: path must be relative, got "${path}"`);
  }
  return new URL(path, document.baseURI);
}
