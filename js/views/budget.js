import { $, h, rp, digits, fmt, toast, angkaOr, panelPesan } from '../utils.js';
import { state, bulanAktif } from '../state.js';
import { muat, kirimData } from '../api.js';
import { monthSelect, barAtas, tabel, skeletonList } from '../components.js';
import { loadSisa } from './sisa.js';

let onSetBulan = () => {};
export function setBudgetHandlers(handlers) {
  if (handlers.setBulan) onSetBulan = handlers.setBulan;
}

export function loadBudget() {
  return muat(state.BG, { action: 'budget', bulan: bulanAktif() }, renderBudget);
}

function mulaiEdit(x, mode) {
  const BG = state.BG;
  BG.edit = { row: x.row, jenis: x.jenis, kategori: x.kategori, mode, override: x.override, def: x.default, nilai: x.nilai };
  BG.draft = fmt(String(mode === 'default' ? x.default : x.nilai));
  BG.msg = '';
  renderBudget();
}

function blokBelumDianggarkan(rows, label) {
  const subDef = {};
  const subBul = {};
  let lastJenis = '';
  rows.forEach((x) => {
    if (!x.isSub) {
      lastJenis = x.jenis;
      return;
    }
    subDef[lastJenis] = x.default;
    subBul[lastJenis] = x.nilai;
  });
  const ambil = (o) => (o['Pemasukan'] || 0) - (o['Pengeluaran'] || 0) - (o['Tabungan & Investasi'] || 0);
  const uDef = ambil(subDef);
  const uBul = ambil(subBul);

  function baris(judul, nilai) {
    let teks, kelas;
    if (nilai > 0) {
      teks = 'Belum dianggarkan ke pengeluaran atau tabungan. Kalau tidak dibelanjakan, ini jadi tabungan yang tidak tercatat; kalau dibelanjakan tanpa dicatat, jadi pengeluaran yang tidak tercatat.';
      kelas = 'oranye';
    } else if (nilai < 0) {
      teks = 'Anggaran pengeluaran dan tabungan melebihi pemasukan.';
      kelas = 'neg';
    } else {
      teks = 'Semua pemasukan sudah dianggarkan.';
      kelas = 'pos';
    }
    return h(
      'div',
      {},
      h('div', { class: 'note', text: judul }),
      h('div', {
        style: 'font-size:22px;font-weight:600;letter-spacing:-.01em;margin-top:2px;font-variant-numeric:tabular-nums',
        class: kelas,
        text: (nilai < 0 ? '-' : '') + rp(Math.abs(nilai)),
      }),
      h('div', { class: 'note', style: 'margin-top:4px', text: teks })
    );
  }

  return h(
    'div',
    { class: 'card', id: 'blokBelumDianggarkan', style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px' },
    baris('Belum dianggarkan \u00b7 Default bulanan', uDef),
    baris('Belum dianggarkan \u00b7 ' + label, uBul)
  );
}

function panelBudget(label) {
  const BG = state.BG;
  const e = BG.edit;
  const box = h('div', { class: 'card stack', style: 'gap:12px' });
  if (!e) {
    box.append(
      h('div', { style: 'font-weight:700', text: 'Ubah budget' }),
      h('div', {
        class: 'note',
        text: 'Ketuk angka di kolom Default untuk mengubah default kategori (memengaruhi semua bulan yang belum diubah), atau angka di kolom bulan untuk mengubah bulan ini saja.',
      }),
      panelPesan(BG.msg, BG.ok)
    );
    return box;
  }

  const lama = e.mode === 'default' ? e.def : e.nilai;
  const diff = h('div', { class: 'total' });
  function hitung() {
    diff.textContent = rp(lama) + '  →  ' + rp(Number(digits(BG.draft)));
  }
  const inp = h('input', {
    class: 'field',
    type: 'text',
    inputmode: 'numeric',
    'aria-label': 'Nominal budget',
    value: BG.draft,
    autocomplete: 'off',
    oninput: (ev) => {
      BG.draft = fmt(ev.target.value);
      ev.target.value = BG.draft;
      hitung();
    },
  });
  hitung();

  function simpan(mode, nilai) {
    kirimData(
      { action: 'budgetSet', mode, jenis: e.jenis, kategori: e.kategori, bulan: bulanAktif(), nilai },
      () => {
        BG.edit = null;
        BG.msg = 'Tersimpan.';
        BG.ok = true;
        loadBudget();
        loadSisa();
        toast('Budget tersimpan');
      },
      (m) => {
        BG.msg = m;
        BG.ok = false;
        renderBudget();
        toast(m, true);
      }
    );
  }

  box.append(
    h('div', { style: 'font-weight:700', text: e.mode === 'default' ? 'Ubah default bulanan' : 'Ubah budget ' + label }),
    h('div', { class: 'note', text: 'Kategori: ' + e.kategori }),
    inp,
    diff,
    h('div', {
      class: 'note',
      text: e.mode === 'default' ? 'Berlaku untuk semua bulan yang belum diubah manual.' : 'Hanya bulan ini. Sisa di Ringkasan ikut berubah.',
    }),
    h('button', {
      class: 'primary',
      type: 'button',
      style: 'padding:11px;font-size:14px',
      text: 'Simpan ke sheet Budget',
      onclick: () => simpan(e.mode, Number(digits(BG.draft))),
    }),
    e.mode === 'bulan' && e.override
      ? h('button', {
          class: 'secondary',
          type: 'button',
          text: 'Kembalikan ke default (' + rp(e.def) + ')',
          onclick: () => simpan('reset'),
        })
      : null,
    h('button', {
      class: 'link',
      type: 'button',
      text: 'Batal',
      onclick: () => {
        BG.edit = null;
        renderBudget();
      },
    }),
    panelPesan(BG.msg, BG.ok)
  );
  return box;
}

export function renderBudget() {
  const BG = state.BG;
  const root = $('#view-data');
  root.textContent = '';
  root.append(barAtas('Budget', [monthSelect(onSetBulan)]));
  if (BG.err) root.append(h('div', { class: 'err', text: BG.err }));
  if (BG.loading && !BG.res) {
    root.append(...skeletonList(3));
    return;
  }
  if (!BG.res) return;

  const rows = BG.res.baris;
  const label = BG.res.label;
  const tbl = tabel(
    [
      { t: 'Jenis', f: (x) => x.jenis },
      { t: 'Kategori', f: (x) => x.kategori },
      {
        t: 'Default bulanan',
        r: true,
        f: (x) =>
          x.isSub
            ? rp(x.default)
            : h('button', { type: 'button', class: 'editbtn', text: angkaOr(x.default), onclick: () => mulaiEdit(x, 'default') }),
      },
      {
        t: label,
        r: true,
        kelas: (x) => (x.override ? 'ov' : ''),
        f: (x) =>
          x.isSub
            ? rp(x.nilai)
            : [
                x.override ? h('span', { class: 'oranye', style: 'font-size:11px;margin-right:4px', text: '●' }) : null,
                h('button', { type: 'button', class: 'editbtn', text: angkaOr(x.nilai), onclick: () => mulaiEdit(x, 'bulan') }),
              ],
      },
    ],
    rows,
    { kelas: (x) => (x.isSub ? 'sub' : BG.edit && BG.edit.row === x.row ? 'sel' : '') }
  );

  root.append(
    blokBelumDianggarkan(rows, label),
    h('div', { class: 'note', text: 'Ketuk angka untuk mengubahnya. Titik ● = bulan ini berbeda dari default.' }),
    h('div', { class: 'split' }, tbl, panelBudget(label))
  );
}
