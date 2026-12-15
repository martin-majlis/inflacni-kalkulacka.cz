/** Chart colours and font, always taken from the design tokens (docs/design.md). */

interface ChartTheme {
  readonly line: string;
  readonly nominal: string;
  /** The second series of a chart (consumer prices beside another series). */
  readonly compare: string;
  readonly forecast: string;
  readonly grid: string;
  readonly axis: string;
  readonly text: string;
  readonly surface: string;
  readonly border: string;
  readonly font: string;
}

/**
 * A custom property keeps its `light-dark()` text, which a canvas cannot paint. A throwaway child
 * of the chart container lets the browser resolve each token for the active colour scheme, or for
 * the one asked for.
 */
function readTheme(container: Element, scheme?: 'light'): ChartTheme {
  const probe = document.createElement('span');
  probe.hidden = true;
  container.append(probe);
  const style = getComputedStyle(probe);
  const color = (token: string): string => {
    probe.style.color = `var(${token})`;
    return style.color;
  };
  // An image for a page or a print is always light, whatever the scheme of the screen is. The
  // tokens are resolved on the root, so the scheme is changed there for as long as they are read
  // (no frame is painted meanwhile).
  const root = document.documentElement;
  const before = root.dataset.theme;
  if (scheme !== undefined) {
    root.dataset.theme = scheme;
  }
  const theme: ChartTheme = {
    line: color('--chart-1'),
    nominal: color('--color-nominal'),
    compare: color('--chart-3'),
    forecast: color('--chart-forecast'),
    grid: color('--chart-grid'),
    axis: color('--chart-axis'),
    text: color('--color-text'),
    surface: color('--color-surface'),
    border: color('--color-border-strong'),
    font: getComputedStyle(document.documentElement).getPropertyValue('--font-sans').trim(),
  };
  if (before === undefined) {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = before;
  }
  probe.remove();
  return theme;
}

export { readTheme };
export type { ChartTheme };
