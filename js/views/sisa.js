import { $, h, rp } from '../utils.js';
import { state, bulanAktif } from '../state.js';
import { apiGet, cacheGet, cacheSet, cacheKey } from '../api.js';
import { skeletonList } from '../components.js';

let onSetBulan = () => {};
export function setSisaHandlers(handlers) {
  if (handlers.setBulan) onSetBulan = handlers.setBulan;
}

export function loadSisa() {
  const S = state.S;
  S.bulan = bulanAktif();
  const param = { action: 'sisa', bulan: S.bulan };
  const key = cacheKey(param);
  if (!S.res || S.res.bulan !== S.bulan) {
    const cached = cacheGet(key);
    if (cached && cached.ok) S.res = cached;
  }
  S.loading = true;
  S.error = '';
  renderSisa();

  return apiGet(param)
    .then((r) => {
      S.loading = false;
      if (r && r.ok) {
        S.res = r;
        cacheSet(key, r);
      } else {
        S.error = (r && r.error) || 'Gagal memuat.';
      }
      renderSisa();
    })
    .catch(() => {
      S.loading = false;
      if (!S.res) S.error = 'Tidak bisa terhubung.';
      renderSisa();
    });
}

export function renderSisa() {
  const S = state.S;
  const data = state.data;
  const root = $('#view-sisa');
  root.textContent = '';

  const pilih = h(
    'select',
    {
      class: 'field',
      'aria-label': 'Pilih bulan',
      style: 'max-width:260px',
      onchange: (e) => onSetBulan(Number(e.target.value)),
    },
    data.bulan.map((b) => h('option', { value: b.no, text: b.label, selected: b.no === S.bulan }))
  );

  root.append(
    h(
      'div',
      { style: 'display:flex;justify-content:space-between;align-items:center;gap:12px' },
      h('h2', { text: 'Sisa anggaran' }),
      pilih
    )
  );
  if (data.bulanIni === null) {
    root.append(h('div', { class: 'note', text: 'Periode anggaran belum dimulai (mulai ' + data.bulan[0].label + ').' }));
  }
  if (S.error) root.append(h('div', { class: 'err', text: S.error }));
  if (S.loading && !S.res) {
    root.append(...skeletonList(3));
    return;
  }
  const r = S.res;
  if (!r) return;

  const over = r.total.sisa < 0;
  root.append(
    blokArusKas(r),
    h(
      'div',
      { class: 'card' },
      h(
        'div',
        { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px' },
        h('div', { class: 'note', text: 'Sisa total pengeluaran' }),
        h('span', {
          class: over ? 'badge' : 'badge in',
          style: over ? 'background:var(--tint-r-bg);color:var(--tint-r-ink)' : '',
          text: over ? 'Over budget' : 'Under budget',
        })
      ),
      h('div', { class: 'big' + (over ? ' neg' : ''), text: rp(r.total.sisa) }),
      h('div', { class: 'note', text: rp(r.total.realisasi) + ' dari ' + rp(r.total.budget) })
    )
  );

  const daftar = h('div', { class: 'daftar-sisa' });
  r.kategori
    .filter((k) => k.budget > 0 || k.realisasi > 0)
    .forEach((k) => {
      const pct = k.budget > 0 ? Math.min(100, Math.round((k.realisasi / k.budget) * 100)) : 100;
      const lewat = k.sisa < 0 || (k.budget === 0 && k.realisasi > 0);
      const hati = !lewat && k.budget > 0 && pct >= 80;
      const label = k.budget === 0 ? 'tanpa budget' : k.sisa < 0 ? 'lewat ' + rp(-k.sisa) : rp(k.sisa) + ' sisa';
      daftar.append(
        h(
          'div',
          { class: 'item' + (lewat ? ' warn' : hati ? ' hati' : '') },
          h('div', { class: 'top' }, h('span', { text: k.nama }), h('span', { text: label })),
          h('div', { class: 'sub', text: rp(k.realisasi) + ' dari ' + rp(k.budget) }),
          h('div', { class: 'bar' }, h('i', { style: 'width:' + pct + '%' }))
        )
      );
    });
  root.append(daftar);

  const tab = (r.tabungan || []).filter((k) => k.budget > 0 || k.realisasi > 0);
  if (tab.length) {
    const daftarTab = h('div', { class: 'daftar-sisa' });
    tab.forEach((k) => {
      const pct = k.budget > 0 ? Math.min(100, Math.round((k.realisasi / k.budget) * 100)) : 100;
      const label =
        k.budget === 0
          ? 'tanpa target'
          : k.realisasi > k.budget
          ? 'lebih ' + rp(k.realisasi - k.budget)
          : k.realisasi === k.budget
          ? '✓ tercapai'
          : rp(k.sisa) + ' lagi';
      daftarTab.append(
        h(
          'div',
          { class: 'item tab' },
          h('div', { class: 'top' }, h('span', { text: k.nama }), h('span', { text: label })),
          h('div', { class: 'sub', text: 'disetor ' + rp(k.realisasi) + (k.budget > 0 ? ' dari target ' + rp(k.budget) : '') }),
          h('div', { class: 'bar' }, h('i', { style: 'width:' + pct + '%' }))
        )
      );
    });
    root.append(h('div', { class: 'sub-judul' }, h('span', { class: 'dot', 'aria-hidden': 'true' }), 'Tabungan & Investasi'), daftarTab);
  }

  root.append(h('button', { class: 'secondary', type: 'button', text: 'Muat ulang', onclick: () => loadSisa() }));
}

function blokArusKas(r) {
  const ak = r.arusKas || {};
  const inc = Math.max(0, ak.pemasukan || 0);
  const out = Math.max(0, ak.pengeluaran || 0);
  const tab = Math.max(0, ak.tabungan || 0);
  const bdg = Math.max(0, (r.total && r.total.budget) || 0);
  const totalKeluar = out + tab;
  const sisa = inc - totalKeluar;
  const maxVal = Math.max(inc, totalKeluar, 1);

  const pctW = (v) => (v > 0 ? Math.max(2, Math.min(100, (v / maxVal) * 100)).toFixed(1) + '%' : '0%');
  const overBudget = bdg > 0 && out > bdg;
  const outColor = overBudget ? 'var(--red-fill)' : 'var(--orange-fill)';

  const statusText = sisa >= 0 ? `Surplus ${rp(sisa)}` : `Defisit ${rp(-sisa)}`;
  const statusClass = sisa >= 0 ? 'badge in' : 'badge';
  const statusStyle = sisa < 0 ? 'background:var(--tint-r-bg);color:var(--tint-r-ink)' : '';

  return h(
    'div',
    { class: 'card' },
    h(
      'div',
      { class: 'neraca-head' },
      h('strong', { text: 'Neraca bulan ini' }),
      h('span', { class: statusClass, style: statusStyle, text: statusText })
    ),
    h(
      'div',
      { class: 'neraca-rows' },
      h(
        'div',
        { class: 'neraca-row' },
        h(
          'div',
          { class: 'nr-top' },
          h('span', { class: 'nr-lbl', text: 'Pemasukan' }),
          h('span', { class: 'nr-val', text: rp(inc) })
        ),
        h('div', { class: 'nr-track' }, inc > 0 ? h('i', { class: 'nr-fill', style: `width:${pctW(inc)};background:var(--green-fill)` }) : null)
      ),
      h(
        'div',
        { class: 'neraca-row' },
        h(
          'div',
          { class: 'nr-top' },
          h('span', { class: 'nr-lbl', text: 'Pengeluaran + Tabungan' }),
          h('span', { class: 'nr-val', text: rp(totalKeluar) })
        ),
        h(
          'div',
          { class: 'nr-track' },
          out > 0 ? h('i', { class: 'nr-fill', style: `width:${pctW(out)};background:${outColor}` }) : null,
          tab > 0 ? h('i', { class: 'nr-fill', style: `width:${pctW(tab)};background:var(--blue)` }) : null
        ),
        h(
          'div',
          { class: 'chart-legend' },
          h('span', {}, h('i', { style: `background:${outColor}` }), `Pengeluaran ${rp(out)}` + (bdg > 0 ? ` (budget ${rp(bdg)})` : '')),
          h('span', {}, h('i', { style: 'background:var(--blue)' }), `Tabungan ${rp(tab)}`)
        )
      )
    )
  );
}
