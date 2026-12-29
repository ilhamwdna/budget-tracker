import { $, h, rp, digits, fmt, toast, labelHari } from '../utils.js';
import { state, JENIS, bulanAktif, warnaRekening } from '../state.js';
import { apiGet, muat, kirimData, cacheGet, cacheSet, cacheKey } from '../api.js';
import { chipGroup, barAtas, tabel, badge, skeletonList } from '../components.js';
import { loadSisa } from './sisa.js';

let onSetBulan = () => {};
export function setTransaksiHandlers(handlers) {
  if (handlers.setBulan) onSetBulan = handlers.setBulan;
}

export function loadTransaksi() {
  const TR = state.TR;
  if (TR.bulan === 'all') {
    const key = cacheKey({ action: 'transaksi', bulan: 'all' });
    if (!TR.res || TR.res.bulan !== 'all') {
      const cached = cacheGet(key);
      if (cached && cached.ok) TR.res = cached;
    }
    TR.loading = true;
    TR.err = '';
    renderTransaksi();

    const months = (state.data && state.data.bulan) || [];
    return Promise.all(months.map((b) => apiGet({ action: 'transaksi', bulan: b.no })))
      .then((results) => {
        TR.loading = false;
        const combined = [];
        const seen = new Set();
        results.forEach((r) => {
          if (r && r.ok && Array.isArray(r.baris)) {
            r.baris.forEach((row) => {
              const uid = `${row.baris}|${row.tanggal}|${row.nilai}`;
              if (!seen.has(uid)) {
                seen.add(uid);
                combined.push(row);
              }
            });
          }
        });
        combined.sort((a, b) => (a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : a.baris - b.baris));
        const res = { ok: true, bulan: 'all', label: 'Semua bulan', baris: combined };
        TR.res = res;
        cacheSet(key, res);
        renderTransaksi();
      })
      .catch(() => {
        TR.loading = false;
        if (!TR.res) TR.err = 'Tidak bisa terhubung.';
        renderTransaksi();
      });
  }
  return muat(TR, { action: 'transaksi', bulan: bulanAktif() }, renderTransaksi);
}

function bulanDari(t) {
  let no = null;
  state.data.bulan.forEach((b, i) => {
    const akhir = state.data.bulan[i + 1] ? state.data.bulan[i + 1].mulai : null;
    if (t >= b.mulai && (!akhir || t < akhir)) no = b.no;
  });
  return no;
}

function jenisDari(kat) {
  let j = null;
  JENIS.forEach((jn) => {
    (state.data.kategoriSemua[jn] || []).forEach((k) => {
      if (k.nama === kat) j = jn;
    });
    (state.data.kategori[jn] || []).forEach((k) => {
      if (k === kat) j = jn;
    });
  });
  return j;
}

function escEdit(e) {
  if (e.key === 'Escape' && state.TR.edit && !state.TR.edit.sending) tutupEdit();
}

function tutupEdit() {
  state.TR.edit = null;
  const s = $('#sheet');
  if (s) s.remove();
  document.removeEventListener('keydown', escEdit);
  if (state.page === 'Transaksi') renderTransaksi();
}

function simpanEdit() {
  const e = state.TR.edit;
  const x = e.x;
  const nilai = Number(digits(e.nominal));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.tanggal || '')) {
    e.msg = 'Tanggal belum diisi.';
    renderEdit();
    return;
  }
  if (!(nilai > 0)) {
    e.msg = 'Nominal harus lebih dari 0.';
    renderEdit();
    return;
  }
  if (!e.rekening) {
    e.msg = 'Pilih rekening.';
    renderEdit();
    return;
  }
  if (e.tanggal === x.tanggal && e.kategori === x.kategori && nilai === x.nilai && e.deskripsi.trim() === x.deskripsi && e.rekening === x.rekening) {
    tutupEdit();
    return;
  }
  e.sending = true;
  e.msg = '';
  renderEdit();
  kirimData(
    {
      action: 'transaksiUbah',
      baris: x.baris,
      lama: { tanggal: x.tanggal, kategori: x.kategori, deskripsi: x.deskripsi, nilai: x.nilai, rekening: x.rekening },
      tanggal: e.tanggal,
      kategori: e.kategori,
      deskripsi: e.deskripsi,
      nilai,
      rekening: e.rekening,
    },
    (r) => {
      const bBaru = bulanDari(r.tanggal || e.tanggal);
      tutupEdit();
      toast(
        bBaru !== bulanAktif()
          ? 'Tersimpan. Transaksi pindah ke ' + (bBaru ? state.data.bulan[bBaru - 1].label : 'luar periode anggaran') + '.'
          : 'Transaksi diperbarui.'
      );
      loadTransaksi();
      loadSisa();
    },
    (m) => {
      e.sending = false;
      e.msg = m;
      renderEdit();
    }
  );
}

function renderEdit() {
  const e = state.TR.edit;
  if (!e) return;
  const lama = $('#sheet');
  if (lama) lama.remove();
  const x = e.x;
  const data = state.data;
  const jenisBaru = jenisDari(e.kategori) || x.jenis;

  const sel = h(
    'select',
    {
      class: 'field',
      id: 'edKat',
      onchange: (ev) => {
        e.kategori = ev.target.value;
        renderEdit();
      },
    },
    JENIS.map((j) => {
      const opsi = (data.kategori[j] || []).slice();
      if (j === x.jenis && opsi.indexOf(x.kategori) < 0) opsi.push(x.kategori);
      return h(
        'optgroup',
        { label: j },
        opsi.map((k) => h('option', { value: k, text: k, selected: k === e.kategori }))
      );
    })
  );

  const rekNama = data.rekening.map((r) => r.nama);
  if (rekNama.indexOf(x.rekening) < 0 && x.rekening) rekNama.push(x.rekening);
  const dariSaham = /^(Beli|Jual) (Emas|[A-Z]{2,6})$/.test(x.deskripsi);
  const btn = h('button', {
    class: 'primary',
    type: 'button',
    text: e.sending ? 'Menyimpan...' : 'Simpan perubahan',
    disabled: e.sending,
    onclick: simpanEdit,
  });

  const panel = h(
    'div',
    { class: 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'edJudul' },
    h(
      'div',
      {},
      h('h2', { id: 'edJudul', text: 'Ubah transaksi' }),
      h('div', { class: 'note', style: 'margin-top:4px', text: `Tercatat: ${x.tanggal} \u00b7 ${x.kategori} \u00b7 ${rp(x.nilai)}` })
    ),
    h(
      'div',
      { class: 'row2' },
      h(
        'div',
        {},
        h('label', { class: 'lbl', for: 'edTgl', text: 'Tanggal' }),
        h('input', {
          class: 'field',
          id: 'edTgl',
          type: 'date',
          value: e.tanggal,
          oninput: (ev) => {
            e.tanggal = ev.target.value;
          },
        })
      ),
      h(
        'div',
        {},
        h('label', { class: 'lbl', for: 'edNom', text: 'Nominal (Rp)' }),
        h('input', {
          class: 'field',
          id: 'edNom',
          type: 'text',
          inputmode: 'numeric',
          value: e.nominal,
          autocomplete: 'off',
          oninput: (ev) => {
            e.nominal = fmt(ev.target.value);
            ev.target.value = e.nominal;
          },
        })
      )
    ),
    h('div', {}, h('label', { class: 'lbl', for: 'edKat', text: 'Kategori' }), sel),
    jenisBaru !== x.jenis ? h('div', { class: 'info', text: `Jenis ikut berubah: ${x.jenis} \u2192 ${jenisBaru}.` }) : null,
    h(
      'div',
      {},
      h('label', { class: 'lbl', for: 'edDes', text: 'Deskripsi' }),
      h('input', {
        class: 'field',
        id: 'edDes',
        type: 'text',
        maxlength: '200',
        value: e.deskripsi,
        oninput: (ev) => {
          e.deskripsi = ev.target.value;
        },
      })
    ),
    h(
      'div',
      {},
      h('div', { class: 'lbl', text: 'Rekening' }),
      chipGroup(
        rekNama,
        e.rekening,
        (r) => {
          e.rekening = r;
          renderEdit();
        },
        'rek',
        warnaRekening
      )
    ),
    dariSaham
      ? h('div', { class: 'note', text: 'Transaksi ini hasil sinkron dari sheet Saham/Emas. Perubahan di sini tidak mengubah baris di sheet Saham/Emas.' })
      : null,
    e.msg ? h('div', { class: 'err', role: 'alert', text: e.msg }) : null,
    h('div', { class: 'aksi' }, h('button', { class: 'secondary', type: 'button', text: 'Batal', disabled: e.sending, onclick: tutupEdit }), btn)
  );

  const bg = h(
    'div',
    {
      id: 'sheet',
      onclick: (ev) => {
        if (ev.target === bg && !e.sending) tutupEdit();
      },
    },
    panel
  );
  document.body.append(bg);
  document.removeEventListener('keydown', escEdit);
  document.addEventListener('keydown', escEdit);
}

function bukaEdit(x) {
  state.TR.edit = {
    x,
    tanggal: x.tanggal,
    kategori: x.kategori,
    nominal: fmt(String(x.nilai)),
    deskripsi: x.deskripsi,
    rekening: x.rekening,
    sending: false,
    msg: '',
  };
  renderEdit();
  if (state.page === 'Transaksi') renderTransaksi();
  const el = $('#edTgl');
  if (el) el.focus();
}

export function renderTransaksi() {
  const TR = state.TR;
  const root = $('#view-data');
  root.textContent = '';

  const allRows = (TR.res && TR.res.baris) || [];
  const katSet = [];
  allRows.forEach((x) => {
    if ((!TR.jenis || x.jenis === TR.jenis) && x.kategori && katSet.indexOf(x.kategori) < 0) {
      katSet.push(x.kategori);
    }
  });
  katSet.sort();
  if (TR.kategori && katSet.indexOf(TR.kategori) < 0) TR.kategori = '';

  const filter = h(
    'select',
    {
      class: 'sm',
      'aria-label': 'Filter jenis',
      onchange: (e) => {
        TR.jenis = e.target.value;
        TR.kategori = '';
        renderTransaksi();
      },
    },
    [h('option', { value: '', text: 'Semua jenis' })].concat(
      JENIS.map((j) => h('option', { value: j, text: j, selected: j === TR.jenis }))
    )
  );

  const filterKat = h(
    'select',
    {
      class: 'sm',
      'aria-label': 'Filter kategori',
      onchange: (e) => {
        TR.kategori = e.target.value;
        renderTransaksi();
      },
    },
    [h('option', { value: '', text: 'Semua kategori' })].concat(
      katSet.map((k) => h('option', { value: k, text: k, selected: k === TR.kategori }))
    )
  );

  const filterBulan = h(
    'select',
    {
      class: 'sm',
      'aria-label': 'Pilih bulan',
      onchange: (e) => {
        const v = e.target.value;
        if (v === 'all') {
          TR.bulan = 'all';
          loadTransaksi();
        } else {
          TR.bulan = null;
          onSetBulan(Number(v));
        }
      },
    },
    [h('option', { value: 'all', text: 'Semua bulan', selected: TR.bulan === 'all' })].concat(
      state.data.bulan.map((b) => h('option', { value: b.no, text: b.label, selected: TR.bulan !== 'all' && b.no === bulanAktif() }))
    )
  );

  root.append(barAtas('Transaksi', [filterBulan, filter, filterKat]));
  if (TR.err) root.append(h('div', { class: 'err', text: TR.err }));
  if (TR.loading && !TR.res) {
    root.append(...skeletonList(3));
    return;
  }

  const rows = allRows.filter((x) => (!TR.jenis || x.jenis === TR.jenis) && (!TR.kategori || x.kategori === TR.kategori));
  if (!rows.length) {
    root.append(h('div', { class: 'card note', text: 'Belum ada transaksi untuk pilihan ini.' }));
    return;
  }

  const tandaNilai = (x) => (x.jenis === 'Pemasukan' ? '+' : x.jenis === 'Pengeluaran' ? '−' : '') + rp(x.nilai);
  const kelasNilai = (x) => (x.jenis === 'Pemasukan' ? 'pos' : x.jenis === 'Tabungan & Investasi' ? 'biru' : '');

  const list = h('div', { class: 'tr-list' });
  let hariLalu = '';
  rows.forEach((x) => {
    if (x.tanggal !== hariLalu) {
      hariLalu = x.tanggal;
      list.append(h('div', { class: 'tr-hari', text: labelHari(x.tanggal) }));
    }
    list.append(
      h(
        'button',
        {
          type: 'button',
          class: 'tr-item',
          'aria-label': `Ubah transaksi ${x.kategori} ${rp(x.nilai)}`,
          onclick: () => bukaEdit(x),
        },
        h(
          'div',
          { style: 'min-width:0' },
          h('div', { class: 'kat' }, x.kategori, x.jenis !== 'Pengeluaran' ? [' ', badge(x.jenis)] : null),
          h('div', { class: 'ket', text: [x.deskripsi, x.rekening].filter(Boolean).join(' · ') })
        ),
        h('div', { class: 'nil ' + kelasNilai(x), text: tandaNilai(x) })
      )
    );
  });
  list.append(h('div', { class: 'note', style: 'margin-top:12px', text: rows.length + ' transaksi. Ketuk transaksi untuk merevisi. Hapus dilakukan langsung di sheet.' }));
  root.append(list);

  const tbl = tabel(
    [
      { t: 'Tanggal', f: (x) => x.tanggal },
      { t: 'Jenis', f: (x) => badge(x.jenis) },
      { t: 'Kategori', f: (x) => x.kategori },
      { t: 'Deskripsi', f: (x) => x.deskripsi },
      { t: 'Nilai', r: true, kelas: kelasNilai, f: tandaNilai },
      { t: 'Rekening', f: (x) => x.rekening },
    ],
    rows,
    { klik: bukaEdit, kelas: (x) => (TR.edit && TR.edit.x.baris === x.baris ? 'sel' : '') }
  );
  root.append(
    h(
      'div',
      { class: 'tr-tabel' },
      tbl,
      h('div', { class: 'note', style: 'margin-top:12px', text: rows.length + ' transaksi. Klik baris untuk merevisi, form di kanan untuk menambah. Hapus dilakukan langsung di sheet.' })
    )
  );
}
