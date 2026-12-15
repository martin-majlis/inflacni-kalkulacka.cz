import { describe, expect, it, vi } from 'vitest';
import { composeImage } from '../../src/chart/export';
import type { ExportContent } from '../../src/chart/export';

const CONTENT: ExportContent = {
  headline: '2 145 Kč',
  sentence: '1 000 Kč v roce 2000 mělo stejnou kupní sílu jako 2 145 Kč v roce 2025.',
  legend: [
    { text: 'Odpovídající částka', kinds: ['swatch--real'] },
    { text: 'Zadaná částka', kinds: ['swatch--nominal'] },
    { text: 'Prognóza', kinds: ['swatch--forecast'] },
    { text: 'Sloupce', kinds: ['swatch--bar'] },
    { text: 'Cíl', kinds: ['swatch--target'] },
    { text: 'Porovnání', kinds: ['swatch--compare'] },
    { text: 'Šrafováno', kinds: ['swatch--hatched'] },
  ],
  source: ['Zdroj: ČSÚ', 'Data: verze 2026-12-14'],
  url: 'https://example.org/?mode=single&value=1000&year=2000',
};

const METHODS = [
  'save',
  'restore',
  'translate',
  'scale',
  'fillRect',
  'strokeRect',
  'setLineDash',
  'beginPath',
  'moveTo',
  'lineTo',
  'stroke',
  'drawImage',
  'fillText',
] as const;

/** A drawing surface that remembers what was painted and measures 8 px for each character. */
function fakeContext() {
  const calls: string[] = [];
  const surface: Record<string, unknown> = {
    measureText: (text: string) => ({ width: text.length * 8 }),
    createPattern: () => 'pattern',
  };
  for (const name of METHODS) {
    surface[name] = (...args: unknown[]) => {
      calls.push(`${name}:${args.length}`);
    };
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return { ctx: surface as unknown as CanvasRenderingContext2D, calls };
}

describe('composeImage', () => {
  it('draws on white, at the scale, the headline, the chart, the legend and the address', () => {
    const { ctx, calls } = fakeContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
    const chart = document.createElement('canvas');

    const picture = composeImage(CONTENT, chart);

    expect(picture?.width).toBe(2400);
    expect(picture?.height).toBeGreaterThan(1500);
    expect(calls).toContain('fillRect:4');
    expect(calls).toContain('drawImage:5');
    expect(calls.filter((call) => call.startsWith('fillText')).length).toBeGreaterThan(10);
  });

  it('gives nothing without a drawing surface', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    expect(composeImage(CONTENT, document.createElement('canvas'))).toBeUndefined();
  });
});
