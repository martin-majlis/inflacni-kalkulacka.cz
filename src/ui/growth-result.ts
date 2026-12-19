/** Result of the "real change" scenario: the real change, the sentences and the chart. */
import { element } from './dom';
import { createGrowthChartPanel } from './growth-chart';
import type { GrowthView } from './growth-model';
import { createCard, fillCard, resultPanel } from './single-result';
import { growthSteps } from './steps';

interface GrowthResultPanel {
  readonly element: HTMLDivElement;
  readonly show: (view: GrowthView | undefined) => void;
}

function createGrowthResult(): GrowthResultPanel {
  const parts = createCard('growth-result-label');
  const real = element('p', 'result__secondary');
  const average = element('p', 'result__secondary');
  // The comparison closes the card, after the lines of this scenario.
  parts.card.append(real, average, parts.comparison);
  const chart = createGrowthChartPanel();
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
      between: [chart.element],
      stepsOf: ({ file, result, target }) => growthSteps(file, result, target),
    },
  );
  return {
    element: panel.element,
    show: (view) => {
      panel.show(view);
      chart.show(view?.chart);
    },
  };
}

export { createGrowthResult };
