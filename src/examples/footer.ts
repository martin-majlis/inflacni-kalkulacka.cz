/** The footer of the page of examples: sources, data version and links. */
import { REPO_URL } from '../ui/footer';
import { code, esc, list, time } from '../methodology/html';
import type { MethodologyData } from '../methodology/types';
import { EXAMPLES } from './index';

/** One line per dataset: the series of the calculation first, then those of the examples. */
function sourceItems(data: MethodologyData): string[] {
  const seen = new Map<string, string>();
  for (const { source } of data.series) {
    if (source.url !== undefined) {
      const name = `${source.title} (${source.dataset ?? source.institution})`;
      seen.set(
        source.url,
        `${esc(source.institution)}, <a href="${esc(source.url)}" rel="noopener">${esc(name)}</a>`,
      );
    }
  }
  for (const { sources } of EXAMPLES) {
    for (const { institution, name, url } of sources) {
      seen.set(url, `${esc(institution)}, <a href="${esc(url)}" rel="noopener">${esc(name)}</a>`);
    }
  }
  return [...seen.values()];
}

function examplesFooter(data: MethodologyData): string {
  const current = data.versions.at(-1);
  if (current === undefined) {
    return '';
  }
  return `<footer id="site-footer" class="footer">
      <div class="footer__inner">
        <section aria-labelledby="footer-sources">
          <h2 id="footer-sources" class="footer__heading">Zdroje dat</h2>
          ${list(sourceItems(data), 'footer__list')}
        </section>
        <p>Výpočty z inflace a mezd: datová verze ${code(current.meta.id)}, data aktualizována ${time(current.meta.published)}.</p>
        <p><a href="../">Kalkulačka</a> · <a href="../inflace/">Inflace po letech</a> · <a href="../metodika/">Metodika a zdroje</a> · <a href="../data/novinky.atom" rel="alternate" type="application/atom+xml">Odběr novinek (Atom)</a> · <a href="${REPO_URL}" rel="noopener">Zdrojový kód na GitHubu</a> · Bez cookies a bez analytiky.</p>
      </div>
    </footer>`;
}

export { examplesFooter };
