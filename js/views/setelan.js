import { $, h, digits, fmt, toast, panelPesan } from '../utils.js';
import { state, JENIS } from '../state.js';
import { apiGet, kirimData, cacheSet, cacheKey } from '../api.js';
import { barAtas } from '../components.js';
import { renderCatat } from './catat.js';
import { loadTujuan } from './kekayaan.js';

const SLOT = { rekening: 9, tujuan: 7, emiten: 8 };

function refreshInit() {
  return apiGet({ action: 'init' }).then((r) => {
    if (r && r.ok) {
      state.data = r;
      cacheSet(cacheKey({ action: 'init' }), r);
      renderCatat();
      renderSetelan();
      loadTujuan();
    }
  });
}

function tambahMaster(tipe) {
  const ST = state.ST;
  if (ST.sending) return;
  if (!ST.nama.trim()) {
    ST.msg = 'Isi nama dulu.';
    ST.ok = false;
    renderSetelan();
    return;
  }
  ST.sending = true;
  renderSetelan();
  kirimData(
    { action: 'masterTambah', tipe, nama: ST.nama.trim(), ket: ST.ket.trim() },
    () => {
      ST.sending = false;
      ST.msg = ST.nama.trim() + ' ditambahkan.';
      ST.ok = true;
      ST.nama = '';
      ST.ket = '';
      refreshInit();
    },
    (m) => {
      ST.sending = false;
      ST.msg = m;
      ST.ok = false;
      renderSetelan();
      toast(m, true);
    }
  );
}

function sembunyi(k) {
  const ST = state.ST;
  kirimData(
    { action: 'kategoriSembunyi', nama: k.nama, sembunyi: !k.hidden },
    () => {
      ST.msg = k.hidden ? k.nama + ' ditampilkan kembali.' : k.nama + ' disembunyikan dari pilihan.';
      ST.ok = true;
      refreshInit();
    },
    (m) => {
      ST.msg = m;
      ST.ok = false;
      renderSetelan();
      toast(m, true);
    }
  );
}

export function renderSetelan() {
  const ST = state.ST;
  const TJ = state.TJ;
  const data = state.data;
  const root = $('#view-data');
  root.textContent = '';
  root.append(barAtas('Setelan'));
  root.append(
    h(
      'div',
      { class: 'chips' },
      ['Rekening', 'Tujuan aset', 'Kode saham', 'Kategori'].map((t) =>
        h('button', {
          type: 'button',
          class: 'chip',
          'aria-pressed': String(t === ST.tab),
          text: t,
          onclick: () => {
            ST.tab = t;
            ST.nama = '';
            ST.ket = '';
            ST.msg = '';
            renderSetelan();
          },
        })
      )
    )
  );

  const tab = ST.tab;
  const isKat = tab === 'Kategori';
  const semua = data.kategoriSemua || {};
  JENIS.forEach((j) => {
    if (!semua[j]) semua[j] = (data.kategori[j] || []).map((n) => ({ nama: n, hidden: false }));
  });

  let daftar;
  let slotInfo = '';
  let tipe = null;
  let labelNama = '';
  let ph = '';
  let labelKet = '';
  let phKet = '';
  let catat = '';

  if (tab === 'Rekening') {
    tipe = 'rekening';
    daftar = data.rekening.map((r) => ({ nama: r.nama, ket: r.peran }));
    slotInfo = `${daftar.length} dari ${SLOT.rekening} slot terpakai`;
    labelNama = 'Nama rekening';
    ph = 'Contoh: GoPay';
    labelKet = 'Peran (opsional)';
    phKet = 'Contoh: e-wallet';
    catat = 'Rekening baru langsung muncul di pilihan saat mencatat transaksi.';
  } else if (tab === 'Tujuan aset') {
    tipe = 'tujuan';
    daftar = data.tujuan.map((n) => ({ nama: n, ket: '' }));
    slotInfo = `${daftar.length} dari ${SLOT.tujuan} slot terpakai`;
    labelNama = 'Nama tujuan';
    ph = 'Contoh: Dana liburan';
    catat = 'Dipakai di kolom Tujuan pada snapshot aset.';
  } else if (tab === 'Kode saham') {
    tipe = 'emiten';
    daftar = data.emiten.map((n) => ({ nama: n, ket: '' }));
    slotInfo = `${daftar.length} dari ${SLOT.emiten} slot terpakai`;
    labelNama = 'Kode emiten';
    ph = 'Contoh: BBCA';
    catat = 'Tanpa awalan IDX. Kode yang tidak dikenali GOOGLEFINANCE tampil "tidak tersedia" di Portofolio.';
  }

  const kiri = h('div', { class: 'card stack', style: 'gap:8px' }, h('div', { style: 'font-weight:700', text: tab }));
  if (isKat) {
    JENIS.forEach((j) => {
      kiri.append(h('div', { class: 'note', style: 'margin-top:8px;font-weight:700;text-transform:uppercase;letter-spacing:.04em', text: j }));
      (semua[j] || []).forEach((k) => {
        kiri.append(
          h(
            'div',
            { style: 'display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--soft)' },
            h('span', { style: k.hidden ? 'color:var(--faint);text-decoration:line-through' : 'font-weight:600', text: k.nama }),
            k.hidden ? h('span', { class: 'note', style: 'font-size:12px', text: 'Disembunyikan' }) : null,
            h('button', {
              type: 'button',
              class: 'secondary',
              style: 'margin-left:auto;padding:6px 12px;font-size:12px',
              text: k.hidden ? 'Tampilkan' : 'Sembunyikan',
              onclick: () => sembunyi(k),
            })
          )
        );
      });
    });
    kiri.append(
      h('div', {
        class: 'note',
        style: 'margin-top:8px',
        text: 'Kategori yang disembunyikan tidak muncul di pilihan saat mencatat, tapi riwayat dan budgetnya tetap ada. Menambah kategori baru belum tersedia dari aplikasi karena butuh slot cadangan di sheet.',
      })
    );
  } else if (tab === 'Tujuan aset') {
    kiri.append(h('div', { class: 'note', text: slotInfo }));
    if (!TJ.res) {
      daftar.forEach((d) => {
        kiri.append(h('div', { style: 'padding:8px 0;border-bottom:1px solid var(--soft);font-weight:600', text: d.nama }));
      });
      kiri.append(h('div', { class: 'note', style: 'margin-top:8px', text: TJ.err ? TJ.err : 'Memuat target...' }));
    } else {
      TJ.res.baris.forEach((x) => {
        const inT = h('input', {
          class: 'sm',
          type: 'text',
          inputmode: 'numeric',
          placeholder: 'Target (Rp)',
          'aria-label': 'Target ' + x.nama,
          value: typeof x.target === 'number' ? fmt(String(x.target)) : '',
          autocomplete: 'off',
          style: 'width:150px',
          oninput: (e) => {
            e.target.value = fmt(e.target.value);
          },
        });
        const inD = h('input', {
          class: 'sm',
          type: 'date',
          'aria-label': 'Tanggal target ' + x.nama,
          value: x.tanggalTarget || '',
        });
        kiri.append(
          h(
            'div',
            { style: 'display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:8px 0;border-bottom:1px solid var(--soft)' },
            h('span', { style: 'font-weight:600;min-width:130px', text: x.nama }),
            inT,
            inD,
            h('button', {
              type: 'button',
              class: 'secondary',
              style: 'padding:8px 12px;font-size:12px',
              text: 'Simpan',
              onclick: () => {
                kirimData(
                  { action: 'tujuanSet', nama: x.nama, target: inT.value === '' ? '' : Number(digits(inT.value)), tanggal: inD.value },
                  () => {
                    ST.msg = `Target ${x.nama} tersimpan.`;
                    ST.ok = true;
                    loadTujuan();
                    toast('Target tersimpan');
                  },
                  (m) => {
                    ST.msg = m;
                    ST.ok = false;
                    renderSetelan();
                    toast(m, true);
                  }
                );
              },
            })
          )
        );
      });

      const katSetoran = (data.kategoriSemua['Tabungan & Investasi'] || []).map((k) => k.nama);
      const selSaham = h(
        'select',
        {
          class: 'sm',
          'aria-label': 'Tujuan untuk saham',
          onchange: (e) => {
            const pilih = e.target.value;
            kirimData(
              { action: 'tujuanSet', tujuanSaham: pilih },
              () => {
                data.tujuanSaham = pilih;
                ST.msg = pilih ? `Saham dihitung ke ${pilih}.` : 'Saham tidak dialokasikan.';
                ST.ok = true;
                renderCatat();
                loadTujuan();
              },
              (m) => {
                ST.msg = m;
                ST.ok = false;
                renderSetelan();
                toast(m, true);
              }
            );
          },
        },
        [h('option', { value: '', text: 'Tidak dialokasikan' })].concat(
          TJ.res.baris
            .filter((x) => katSetoran.indexOf(x.nama) >= 0)
            .map((x) => h('option', { value: x.nama, text: x.nama, selected: x.nama === TJ.res.tujuanSaham }))
        )
      );
      kiri.append(
        h(
          'div',
          { style: 'margin-top:12px' },
          h('div', { class: 'lbl', text: 'Tujuan untuk saham' }),
          selSaham,
          h('div', {
            class: 'note',
            style: 'margin-top:6px',
            text: 'Baris Aset berjenis Saham yang Tujuannya kosong dihitung ke tujuan ini, dan pembelian saham dicatat sebagai setoran ke tujuan ini. Hanya tujuan yang juga menjadi kategori Tabungan & Investasi yang bisa dipilih (Cash on Hand diisi manual di Aset).',
          })
        )
      );
    }
  } else {
    kiri.append(h('div', { class: 'note', text: slotInfo }));
    daftar.forEach((d) => {
      kiri.append(
        h(
          'div',
          { style: 'display:flex;gap:10px;padding:8px 0;border-bottom:1px solid var(--soft)' },
          h('span', { style: 'font-weight:600', text: d.nama }),
          h('span', { class: 'note', text: d.ket })
        )
      );
    });
  }

  let kanan = null;
  if (!isKat) {
    kanan = h(
      'div',
      { class: 'card stack', style: 'gap:12px' },
      h('div', { style: 'font-weight:700', text: 'Tambah ' + tab.toLowerCase() }),
      h(
        'div',
        {},
        h('label', { class: 'lbl', for: 'stNama', text: labelNama }),
        h('input', {
          class: 'field',
          id: 'stNama',
          type: 'text',
          value: ST.nama,
          placeholder: ph,
          autocomplete: 'off',
          oninput: (e) => {
            ST.nama = e.target.value;
          },
        })
      ),
      labelKet
        ? h(
            'div',
            {},
            h('label', { class: 'lbl', for: 'stKet', text: labelKet }),
            h('input', {
              class: 'field',
              id: 'stKet',
              type: 'text',
              value: ST.ket,
              placeholder: phKet,
              autocomplete: 'off',
              oninput: (e) => {
                ST.ket = e.target.value;
              },
            })
          )
        : null,
      h('div', { class: 'note', text: catat }),
      h('button', {
        class: 'primary',
        type: 'button',
        style: 'padding:11px;font-size:14px',
        disabled: ST.sending,
        text: 'Tambah ke sheet',
        onclick: () => tambahMaster(tipe),
      })
    );
  }
  const pesan = panelPesan(ST.msg, ST.ok);
  if (pesan) (kanan || kiri).append(pesan);
  root.append(kanan ? h('div', { class: 'split' }, kiri, kanan) : kiri);
}
