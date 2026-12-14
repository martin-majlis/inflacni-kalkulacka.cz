import './styles/index.css';
import { createDataLoader, currentVersion } from './data/loader';
import { forecastNote, renderFooter } from './ui/footer';
import { getLayoutSlots } from './ui/layout';

const REPO_URL = 'https://github.com/martin-majlis/inflacni-kalkulacka.cz';

async function loadFooter(): Promise<HTMLElement | undefined> {
  const loader = createDataLoader();
  const manifest = await loader.manifest();
  const version = manifest.versions.find((v) => v.id === currentVersion(manifest));
  if (version === undefined) {
    return undefined;
  }
  const result = await loader.series(version.id, 'cpi');
  if (!result.found) {
    return undefined;
  }
  return renderFooter({
    dataVersionId: version.id,
    updatedAt: version.published,
    sources: [result.series.source],
    repoUrl: REPO_URL,
    lastFinalYear: result.series.last_final_year,
    forecastNote: forecastNote(result.series.values),
  });
}

try {
  const slots = getLayoutSlots();
  const footer = await loadFooter();
  if (footer !== undefined) {
    slots.footer.replaceWith(footer);
  }
} catch {
  // The static footer from index.html stays when the data cannot be loaded.
}
