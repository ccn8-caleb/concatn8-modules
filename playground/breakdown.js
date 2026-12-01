// breakdown: the shared display, run on the toy engine (breakdown-engine.js).
import { analyzeText } from './breakdown-engine.js';
import { initShell } from '../modules/shell/hub.js';
import { debounce } from '../modules/web-core/util.js';
import { t } from '../modules/web-core/prefs.js';
import { paragraphChart } from '../modules/breakdown/discourse.js';
import { sentenceLineHtml, skeletonHtml, threadsHtml, drawThreads, focusThreads, logicChartHtml, patternChipsHtml } from '../modules/breakdown/render.js';

const $ = (id) => document.getElementById(id);
function show() {
  const text = $('bd-text')?.value || '';
  const sentences = analyzeText(text);
  $('bd-out').innerHTML =
    sentences
      .map(
        (s) => `<section class="card pg-block">${sentenceLineHtml(s)}${skeletonHtml(s)}
          <div class="pg-block">${patternChipsHtml(s)}</div>${threadsHtml(s)}</section>`
      )
      .join('') + `<section class="card pg-block"><h2 class="section-title">${t('論理の流れ', 'Line of reasoning')}</h2>${logicChartHtml(paragraphChart(sentences, text))}</section>`;
  drawThreads($('bd-out'));
}
$('bd-out').addEventListener('click', (e) => {
  const c = e.target.closest('[data-chunk]');
  if (c) focusThreads($('bd-out'), Number(c.dataset.chunk));
});
$('bd-text').addEventListener('input', debounce(show, 150));
initShell('breakdown', { onRender: show }); // draws, and redraws on a language change
