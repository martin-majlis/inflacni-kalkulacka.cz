import { describe, expect, it } from 'vitest';
import { dataUrl } from '../../src/data/base';

describe('dataUrl', () => {
  it('resolves relative to document.baseURI', () => {
    expect(dataUrl('data/manifest.json').href).toBe(
      new URL('data/manifest.json', document.baseURI).href,
    );
  });

  it('rejects absolute paths', () => {
    expect(() => dataUrl('/data/manifest.json')).toThrow(/must be relative/u);
  });
});
