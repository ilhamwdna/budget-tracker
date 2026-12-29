import { $, h } from '../utils.js';
import { state } from '../state.js';
import { renderCatat } from './catat.js';
import { loadSaham, renderSaham2 } from './saham.js';
import { loadEmas, renderEmas } from './emas.js';

export function loadInvestasi() {
  renderInvestasi();
  const body = $('#inv-body');
  if (state.INV_TAB === 'Saham') return loadSaham(body);
  return loadEmas(body);
}

export function renderInvestasi() {
  const root = $('#view-data');
  root.textContent = '';

  const tabs = h(
    'div',
    { class: 'chips' },
    ['Saham', 'Emas'].map((t) =>
      h('button', {
        type: 'button',
        class: 'chip',
        'aria-pressed': String(t === state.INV_TAB),
        text: t,
        onclick: () => {
          state.INV_TAB = t;
          state.f.jenis = 'Tabungan & Investasi';
          state.f.kategori = null;
          state.f.saham = t === 'Saham';
          state.f.emas = t === 'Emas';
          state.f.rekening = null;
          renderCatat();
          loadInvestasi();
        },
      })
    )
  );

  const body = h('div', { id: 'inv-body', class: 'stack' });
  root.append(tabs, body);

  if (state.INV_TAB === 'Saham' && state.SH.res) renderSaham2(body);
  if (state.INV_TAB === 'Emas' && state.EM.res) renderEmas(body);
}
