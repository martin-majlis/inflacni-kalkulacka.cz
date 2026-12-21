/** The footer of the methodology page: sources, date of the data and links. */
import { REPO_URL } from '../ui/footer';
import { code, esc, list, NBSP, time } from './html';
import { datasetName } from './names';
import type { MethodologyData } from './types';

function sourceItem(file: MethodologyData['series'][number]): string {
  const { source } = file;
  const name = datasetName(file);
  const title = source.dataset === undefined ? name : `${name} (${source.dataset})`;
  const label =
    source.url === undefined
      ? esc(title)
      : `<a href="${esc(source.url)}" rel="noopener">${esc(title)}</a>`;
  return `${esc(source.institution)},${NBSP}${label}`;
}

function pageFooter(data: MethodologyData): string {
  const current = data.versions.at(-1);
  if (current === undefined) {
    return '';
  }
  const sources = data.series.map(sourceItem);
  const heading = sources.length === 1 ? 'Zdroj dat' : 'Zdroje dat';
  const lastFinal = data.series.find((file) => file.id === 'cpi')?.last_final_year;
  const year = lastFinal === undefined ? '' : `, poslední známý rok ${lastFinal}`;
  return `<footer id="site-footer" class="footer">
      <div class="footer__inner">
        <section aria-labelledby="footer-sources">
          <h2 id="footer-sources" class="footer__heading">${heading}</h2>
          ${list(sources, 'footer__list')}
        </section>
        <p>Data aktualizována ${time(current.meta.published)}${year}, datová verze ${code(current.meta.id)}.</p>
        <p><a href="../">Kalkulačka</a> · <a href="../inflace/">Inflace po letech</a> · <a href="../data/novinky.atom" rel="alternate" type="application/atom+xml">Odběr novinek (Atom)</a> · <a href="${REPO_URL}" rel="noopener">Zdrojový kód na GitHubu</a> · Bez cookies a bez analytiky.</p>
      </div>
    </footer>`;
}

export { pageFooter };
