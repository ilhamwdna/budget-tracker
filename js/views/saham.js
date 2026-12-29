import { $, h, rp, pct, angkaOr, toast, panelPesan } from '../utils.js';
import { state } from '../state.js';
import { muat, kirimData } from '../api.js';
import { barAtas, tabel, skeletonList } from '../components.js';

export function loadSaham(target) {
  return muat(state.SH, { action: 'saham' }, () => renderSaham2(target));
}

function jalankanSnapshot() {
  const SN = state.SN;
  if (SN.sending || !SN.tanggal) return;
  SN.sending = true;
  SN.msg = '';
  renderSaham2();
  kirimData(
    { action: 'snapshotSaham', tanggal: SN.tanggal, timpa: true },
    (r) => {
      SN.sending = false;
      SN.msg = r.pesan;
      SN.ok = true;
      toast(r.pesan);
      loadSaham();
    },
    (m) => {
      SN.sending = false;
      SN.msg = m;
      SN.ok = false;
      renderSaham2();
      toast(m, true);
    }
  );
}

function blokSnapshotManual() {
  const SN = state.SN;
  return h(
    'div',
    { class: 'card stack', style: 'gap:10px' },
    h('div', { style: 'font-weight:700;font-size:15px', text: 'Snapshot manual' }),
    h('div', { class: 'note', text: 'Pemicu otomatis hanya berjalan tanggal 1-3 tiap bulan. Dipakai di sini untuk memperbarui sekarang, tanpa menunggu jadwal itu.' }),
    h(
      'div',
      { class: 'row2' },
      h(
        'div',
        {},
        h('label', { class: 'lbl', for: 'snTgl', text: 'Tanggal snapshot' }),
        h('input', {
          class: 'field',
          id: 'snTgl',
          type: 'date',
          value: SN.tanggal,
          oninput: (e) => {
            SN.tanggal = e.target.value;
          },
        })
      ),
      h(
        'div',
        { style: 'display:flex;align-items:flex-end' },
        h('button', {
          class: 'primary',
          type: 'button',
          style: 'padding:11px;font-size:14px',
          disabled: SN.sending,
          text: SN.sending ? 'Memproses...' : 'Perbarui sekarang',
          onclick: jalankanSnapshot,
        })
      )
    ),
    panelPesan(SN.msg, SN.ok)
  );
}

export function renderSaham2(target) {
  const SH = state.SH;
  const root = target || (state.page === 'Investasi' && $('#inv-body')) || $('#view-data');
  root.textContent = '';
  if (root.id === 'view-data') root.append(barAtas('Portofolio Saham'));
  root.append(blokSnapshotManual());
  if (SH.err) root.append(h('div', { class: 'err', text: SH.err }));
  if (SH.loading && !SH.res) {
    root.append(...skeletonList(3));
    return;
  }
  if (!SH.res) return;

  const t = SH.res.total;
  function kartu(j, v, cls) {
    return h(
      'div',
      { class: 'card kartu ' + (cls === 'pos' ? 'tint-g' : cls === 'neg' ? 'tint-r' : '') },
      h('div', { class: 'note', text: j }),
      h('div', { class: 'v ' + (cls || ''), text: v })
    );
  }
  const urTeks =
    typeof t.ur === 'number' ? (t.ur >= 0 ? '+' : '') + rp(t.ur) + (typeof t.urPct === 'number' ? ` (${pct(t.urPct)})` : '') : '–';

  root.append(
    h(
      'div',
      { style: 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px' },
      kartu('Modal', angkaOr(t.modal)),
      kartu('Nilai pasar', angkaOr(t.pasar)),
      kartu('Untung/rugi', urTeks, typeof t.ur === 'number' ? (t.ur >= 0 ? 'pos' : 'neg') : '')
    )
  );
  root.append(
    tabel(
      [
        { t: 'Kode', f: (x) => h('strong', { text: x.kode }) },
        { t: 'Lembar', r: true, f: (x) => (typeof x.lembar === 'number' ? x.lembar.toLocaleString('id-ID') : '–') },
        { t: 'Harga rata-rata', r: true, f: (x) => angkaOr(x.rata) },
        { t: 'Modal', r: true, f: (x) => angkaOr(x.modal) },
        { t: 'Harga sekarang', r: true, f: (x) => angkaOr(x.sekarang) },
        { t: 'Nilai pasar', r: true, f: (x) => angkaOr(x.pasar) },
        {
          t: 'Untung/rugi',
          r: true,
          kelas: (x) => (typeof x.ur === 'number' ? (x.ur >= 0 ? 'pos' : 'neg') : ''),
          f: (x) =>
            typeof x.ur === 'number' ? (x.ur >= 0 ? '+' : '') + rp(x.ur) + (typeof x.urPct === 'number' ? ` (${pct(x.urPct)})` : '') : '–',
        },
        { t: 'Bobot', r: true, f: (x) => (typeof x.bobot === 'number' ? (x.bobot * 100).toFixed(1).replace('.', ',') + '%' : '–') },
        {
          t: 'Terealisasi',
          r: true,
          kelas: (x) => (typeof x.real === 'number' && x.real !== 0 ? (x.real >= 0 ? 'pos' : 'neg') : ''),
          f: (x) => (typeof x.real === 'number' && x.real !== 0 ? (x.real >= 0 ? '+' : '') + rp(x.real) : '–'),
        },
      ],
      SH.res.baris
    ),
    h('div', { class: 'note', text: 'Harga dari GOOGLEFINANCE, bisa tertunda dari harga bursa. Untuk mencatat beli/jual, gunakan form di sebelah kanan.' })
  );
}
