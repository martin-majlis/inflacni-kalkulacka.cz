/** The chart module is loaded and drawn only once the chart comes on screen (NF-10). */
import { describe, expect, it, vi } from 'vitest';
import { chartPanel, createParts } from '../../src/ui/chart-panel';

interface View {
  readonly description: string;
  readonly summary: string;
}

const view = (summary: string): View => ({ description: 'd', summary });

type Report = (entries: readonly { readonly isIntersecting: boolean }[]) => void;

function fakeObserver() {
  const state = {
    callbacks: [] as Report[],
    disconnected: 0,
  };
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(report: Report) {
        state.callbacks.push(report);
      }

      observe(): void {
        // Reports only when the test says so.
      }

      disconnect(): void {
        state.disconnected += 1;
      }
    },
  );
  const report = (isIntersecting: boolean): void => {
    state.callbacks.at(-1)?.([{ isIntersecting }]);
  };
  return { state, report };
}

function panel() {
  const render = vi.fn<(drawn: View, still?: boolean) => void>();
  const load = vi.fn<() => Promise<typeof render>>().mockResolvedValue(render);
  const chart = chartPanel<View>(createParts('t'), load, () => {
    // No legend.
  });
  return { chart, load, render };
}

describe('chart off screen', () => {
  it('fetches the module in idle time and draws at once before a print', async () => {
    const { report } = fakeObserver();
    const idle: (() => void)[] = [];
    vi.stubGlobal('requestIdleCallback', (task: () => void) => idle.push(task));
    const { chart, load, render } = panel();
    chart.show(view('first'));

    expect(load).not.toHaveBeenCalled();

    idle.forEach((task) => {
      task();
    });
    await vi.waitFor(() => {
      expect(load).toHaveBeenCalledTimes(1);
    });
    await Promise.resolve();

    expect(render).not.toHaveBeenCalled();

    globalThis.dispatchEvent(new Event('beforeprint'));

    expect(render).toHaveBeenLastCalledWith(view('first'), true);

    report(true);
    await vi.waitFor(() => {
      expect(render).toHaveBeenLastCalledWith(view('first'));
    });

    vi.unstubAllGlobals();
  });

  it('waits for the screen and then draws the newest data once', async () => {
    const { state, report } = fakeObserver();
    const { chart, load, render } = panel();

    chart.show(view('first'));
    chart.show(view('second'));
    report(false);

    expect(load).not.toHaveBeenCalled();
    expect(chart.element.textContent).toContain('second');

    report(true);

    await vi.waitFor(() => {
      expect(render).toHaveBeenCalledExactlyOnceWith(view('second'));
    });

    expect(state.callbacks).toHaveLength(1);
    expect(state.disconnected).toBe(1);

    chart.show(view('third'));

    await vi.waitFor(() => {
      expect(render).toHaveBeenLastCalledWith(view('third'));
    });

    vi.unstubAllGlobals();
  });
});
