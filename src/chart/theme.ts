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
 * of the chart container lets the browser resolve each token for the active colour scheme.
 */
function readTheme(container: Element): ChartTheme {
  const probe = document.createElement('span');
  probe.hidden = true;
  container.append(probe);
  const style = getComputedStyle(probe);
  const color = (token: string): string => {
    probe.style.color = `var(${token})`;
    return style.color;
  };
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
  probe.remove();
  return theme;
}

export { readTheme };
export type { ChartTheme };
