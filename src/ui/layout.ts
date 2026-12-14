/**
 * Page shell. The static markup (skip link, header, main landmark, footer) lives in
 * index.html so it is indexable without JavaScript; this module only finds its slots.
 */

interface LayoutSlots {
  /** Page-level notices (data version fallback, forecast warnings). */
  readonly alerts: HTMLElement;
  /** Scenario switcher (single amount / amounts by year / ...). */
  readonly switcher: HTMLElement;
  /** Form, result, chart and table. */
  readonly calculator: HTMLElement;
  /** Placeholder footer, replaced by `renderFooter`. */
  readonly footer: HTMLElement;
}

function slot(id: string): HTMLElement {
  const node = document.querySelector<HTMLElement>(`#${id}`);
  if (node === null) {
    throw new Error(`Layout slot #${id} is missing in the page.`);
  }
  return node;
}

function getLayoutSlots(): LayoutSlots {
  return {
    alerts: slot('slot-alerts'),
    switcher: slot('slot-switcher'),
    calculator: slot('slot-calculator'),
    footer: slot('site-footer'),
  };
}

export { getLayoutSlots };
