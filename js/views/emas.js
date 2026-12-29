import { $, h, rp, digits, fmt, pct, teksGram, toast, panelPesan } from '../utils.js';
import { state } from '../state.js';
import { muat, kirimData } from '../api.js';
import { barAtas, tabel, skeletonList } from '../components.js';

export function loadEmas(target) {
  return muat(state.EM, { action: 'emas' }, () => renderEmas(target));
}

function simpanHargaEmas() {
  const EH = state.EH;
  if (EH.sending) return;
  const hg = Number(digits(EH.harga));
  if (!EH.tanggal) {
    EH.msg = 'Isi tanggal.';
    EH.ok = false;
    renderEmas();
    return;
  }
  if (!(hg > 0)) {
    EH.msg = 'Isi harga per gram.';
    EH.ok = false;
    renderEmas();
    return;
  }
  EH.sending = true;
  EH.msg = '';
  renderEmas();
  kirimData(
    { action: 'hargaEmas', tanggal: EH.tanggal, harga: hg },
    (r) => {
      EH.sending = false;
      EH.msg = r.pesan;
      EH.ok = true;
      EH.harga = '';
      toast('Harga emas tersimpan');
      loadEmas();
    },
    (m) => {
      EH.sending = false;
      EH.msg = m;
      EH.ok = false;
      renderEmas();
      toast(m, true);
    }
  );
}

export function renderEmas(target) {
  const EM = state.EM;
  const EH = state.EH;
  const root = target || (state.page === 'Investasi' && $('#inv-body')) || $('#view-data');
  root.textContent = '';
  if (root.id === 'view-data') root.append(barAtas('Emas'));
  if (EM.err) root.append(h('div', { class: 'err', text: EM.err }));
  if (EM.loading && !EM.res) {
    root.append(...skeletonList(3));
    return;
  }
  if (!EM.res) return;

  const r = EM.res;
  const s = r.ringkasan;
  function kartu(j, v, ket, cls) {
    return h(
      'div',
      { class: 'card kartu ' + (cls === 'pos' ? 'tint-g' : cls === 'neg' ? 'tint-r' : '') },
      h('div', { class: 'note', text: j }),
      h('div', { class: 'v ' + (cls || ''), text: v }),
      ket ? h('div', { class: 'note', text: ket }) : null
    );
  }
  const urTeks =
    typeof s.ur === 'number' ? (s.ur >= 0 ? '+' : '') + rp(s.ur) + (typeof s.urPct === 'number' ? ` (${pct(s.urPct)})` : '') : '\u2013';

  root.append(
    h(
      'div',
      { style: 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px' },
      kartu('Emas dimiliki', teksGram(s.gram), 'Modal ' + rp(s.modal) + (s.gram > 0 ? ' \u00b7 rata-rata ' + rp(s.rata) + '/gr' : '')),
      kartu(
        'Nilai (harga jual)',
        typeof s.nilaiPasar === 'number' ? rp(s.nilaiPasar) : '\u2013',
        s.hargaTerakhir ? `${rp(s.hargaTerakhir)}/gr per ${s.hargaTanggal}` : 'Belum ada harga jual'
      ),
      kartu(
        'Untung/rugi belum terealisasi',
        urTeks,
        s.realisasi ? 'Terealisasi ' + (s.realisasi >= 0 ? '+' : '') + rp(s.realisasi) : '',
        typeof s.ur === 'number' ? (s.ur >= 0 ? 'pos' : 'neg') : ''
      )
    )
  );

  const hf = h(
    'div',
    { class: 'card stack', style: 'gap:10px' },
    h('div', { style: 'font-weight:700;font-size:15px', text: 'Harga jual (buyback) bulanan' }),
    h('div', {
      class: 'note',
      text:
        'Isi harga buyback per gram pada tanggal snapshot. Nilainya (total gram \u00d7 harga) otomatis ditulis ke sheet Aset sebagai "Emas' +
        (r.tujuanEmas ? '", tujuan ' + r.tujuanEmas : '"') +
        '. Input ulang di bulan yang sama memperbarui, bukan menggandakan.',
    }),
    h(
      'div',
      { class: 'row2' },
      h(
        'div',
        {},
        h('label', { class: 'lbl', for: 'ehTgl', text: 'Tanggal' }),
        h('input', {
          class: 'field',
          id: 'ehTgl',
          type: 'date',
          value: EH.tanggal,
          oninput: (e) => {
            EH.tanggal = e.target.value;
          },
        })
      ),
      h(
        'div',
        {},
        h('label', { class: 'lbl', for: 'ehHar', text: 'Harga/gram' }),
        h('input', {
          class: 'field',
          id: 'ehHar',
          type: 'text',
          inputmode: 'numeric',
          placeholder: '0',
          value: EH.harga,
          autocomplete: 'off',
          oninput: (e) => {
            EH.harga = fmt(e.target.value);
            e.target.value = EH.harga;
          },
        })
      )
    ),
    h('button', {
      class: 'primary',
      type: 'button',
      style: 'padding:11px;font-size:14px',
      disabled: EH.sending,
      text: EH.sending ? 'Memproses...' : 'Simpan harga & perbarui Aset',
      onclick: simpanHargaEmas,
    }),
    panelPesan(EH.msg, EH.ok)
  );

  const hargaRows = (r.hargaBulanan || []).slice().reverse();
  root.append(
    h(
      'div',
      { class: 'split' },
      hargaRows.length
        ? tabel(
            [
              { t: 'Tanggal', f: (x) => x.tanggal },
              { t: 'Harga/gram', r: true, f: (x) => rp(x.harga) },
              { t: 'Gram', r: true, f: (x) => teksGram(x.gram) },
              { t: 'Nilai ke Aset', r: true, f: (x) => rp(x.nilai) },
            ],
            hargaRows
          )
        : h('div', { class: 'card note', text: 'Belum ada harga bulanan. Isi di form sebelah kanan.' }),
      hf
    )
  );

  const rows = (r.baris || []).slice().reverse();
  if (rows.length) {
    root.append(
      tabel(
        [
          { t: 'Tanggal', f: (x) => x.tanggal },
          { t: 'Jenis', f: (x) => x.jenis },
          { t: 'Gram', r: true, f: (x) => teksGram(x.gram) },
          { t: 'Harga/gram', r: true, f: (x) => rp(x.harga) },
          { t: 'Biaya', r: true, f: (x) => (x.biaya ? rp(x.biaya) : '\u2013') },
          { t: 'Gram berjalan', r: true, f: (x) => teksGram(x.gramBerjalan) },
          { t: 'Modal', r: true, f: (x) => rp(x.modal) },
          { t: 'Rata-rata', r: true, f: (x) => (x.rata ? rp(x.rata) : '\u2013') },
          {
            t: 'Terealisasi',
            r: true,
            kelas: (x) => (x.realisasi ? (x.realisasi >= 0 ? 'pos' : 'neg') : ''),
            f: (x) => (x.realisasi ? (x.realisasi >= 0 ? '+' : '') + rp(x.realisasi) : '\u2013'),
          },
        ],
        rows
      ),
      h('div', {
        class: 'note',
        text: 'Beli dan Jual otomatis tercatat di Transaksi (setoran kategori Emas / pemasukan Hasil Investasi). Saldo awal hanya ada di sheet Emas. Untuk koreksi, ubah langsung di sheet.',
      })
    );
  }
}
