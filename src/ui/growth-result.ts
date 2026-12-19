/** Result of the "real change" scenario: the real change, the sentences and the chart. */
import { element } from './dom';
import { createGrowthChartPanel } from './growth-chart';
import type { GrowthView } from './growth-model';
import type { RaiseView } from './raise-model';
import { createCard, fillCard, resultPanel } from './single-result';
import { growthSteps, raiseBlock } from './steps';
import type { RaiseSteps } from './steps';

/** The section "Stačilo zvýšení?": the needed amount, the average wage and what it does not say. */
function createRaise() {
  const root = element('section', 'raise stack');
  root.setAttribute('aria-labelledby', 'growth-raise-label');
  const heading = element('h2', 'raise__title');
  heading.id = 'growth-raise-label';
  const lines = [element('p', 'num'), element('p', 'num'), element('p', 'num')] as const;
  const caveat = element('p', 'raise__caveat muted');
  root.append(heading, ...lines, caveat);
  return {
    element: root,
    show: (view: RaiseView | null): void => {
      root.hidden = view === null;
      if (view === null) {
        return;
      }
      const { texts } = view;
      heading.textContent = texts.heading;
      const shown = [texts.neededLine, texts.wageLine, texts.compareLine];
      for (const [index, line] of lines.entries()) {
        line.textContent = shown[index] ?? null;
        line.hidden = shown[index] === null;
      }
      caveat.textContent = texts.caveat;
    },
  };
}

function stepsOfRaise({ a, b }: GrowthView['result'], { raised, wage }: RaiseView): RaiseSteps {
  const { wage: levels } = raised;
  return {
    years: [a.year, b.year],
    wage: levels === null || wage === undefined ? null : { name: wage.name, ...levels },
  };
}

interface GrowthResultPanel {
  readonly element: HTMLDivElement;
  readonly show: (view: GrowthView | undefined, compared: RaiseView | null) => void;
}

function createGrowthResult(): GrowthResultPanel {
  const parts = createCard('growth-result-label');
  const real = element('p', 'result__secondary');
  const average = element('p', 'result__secondary');
  // The comparison closes the card, after the lines of this scenario.
  parts.card.append(real, average, parts.comparison);
  const chart = createGrowthChartPanel();
  const raise = createRaise();
  let compared: RaiseView | null = null;
  const panel = resultPanel<GrowthView>(
    parts,
    ({ label, texts, comparison }) => {
      fillCard(parts, {
        label,
        comparison,
        headline: texts.headline,
        sentence: texts.sentence,
        secondary: texts.nominalLine,
        forecastNote: texts.forecastNote,
      });
      real.textContent = texts.realLine;
      average.textContent = texts.averageLine;
      average.hidden = texts.averageLine === null;
    },
    {
      between: [raise.element, chart.element],
      stepsOf: ({ file, result, target }) => {
        const steps = growthSteps(file, result, target);
        return compared === null
          ? steps
          : {
              ...steps,
              blocks: [...steps.blocks, raiseBlock(file, result, stepsOfRaise(result, compared))],
            };
      },
    },
  );
  return {
    element: panel.element,
    show: (view, raised) => {
      compared = raised;
      panel.show(view);
      chart.show(view?.chart);
      raise.show(view === undefined ? null : raised);
    },
  };
}

export { createGrowthResult };
