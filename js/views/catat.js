import { $, h, rp, digits, fmt, toast, ketikGram, parseGram } from '../utils.js';
import { state, JENIS, warnaRekening } from '../state.js';
import { apiGet, apiPost } from '../api.js';
import { enqueue, getQueueCount, isSyncingQueue, syncQueue } from '../offline.js';
import { chipGroup, segmen } from '../components.js';
import { loadSisa } from './sisa.js';

let onAfterEmas = () => {};
export function setCatatHandlers(handlers) {
  if (handlers.onAfterEmas) onAfterEmas = handlers.onAfterEmas;
}

function rekEfektif() {
  const { f, data } = state;
  return f.rekening || (data.rekeningDefault && data.rekeningDefault[f.jenis]) || null;
}

function adalahSaham() {
  return state.f.jenis === 'Tabungan & Investasi' && state.f.saham;
}

function adalahEmas() {
  return state.f.jenis === 'Tabungan & Investasi' && state.f.emas;
}

export function emasKategoriAda() {
  return (state.data.kategoriSemua['Tabungan & Investasi'] || []).some((k) => k.nama === 'Emas');
}

function setMsg(t) {
  const m = $('#catatMsg');
  if (m) m.textContent = t || '';
}

function kirim(body, sukses, label) {
  const f = state.f;
  if (!navigator.onLine) {
    enqueue(body, label);
    sukses({ ok: true, offline: true });
    toast('Offline: masuk antrean sinkronisasi');
    return Promise.resolve();
  }
  f.sending = true;
  renderCatat();
  return apiPost(body)
    .then((r) => {
      f.sending = false;
      if (r && r.ok) {
        sukses(r);
      } else {
        renderCatat();
        setMsg((r && r.error) || 'Gagal menyimpan.');
        toast((r && r.error) || 'Gagal menyimpan.', true);
      }
    })
    .catch(() => {
      f.sending = false;
      renderCatat();
      const m = 'Tidak bisa memastikan apakah tersimpan. Cek sheet dulu sebelum mengulang, supaya tidak tercatat dua kali.';
      setMsg(m);
      toast(m, true);
    });
}

function cekEmailInbox() {
  const box = state.EM_INBOX;
  if (box.loading || !navigator.onLine) return;
  box.loading = true;
  box.err = '';
  renderCatat();
  apiGet({ action: 'emailInbox' })
    .then((r) => {
      box.loading = false;
      box.checked = true;
      if (r && r.ok) {
        box.items = r.items || [];
      } else {
        box.err = (r && r.error) || 'Fitur email belum aktif di Jembatan.gs.';
      }
      renderCatat();
    })
    .catch(() => {
      box.loading = false;
      box.err = 'Gagal memeriksa email.';
      renderCatat();
    });
}

function tandaiEmailTerpakai(id) {
  const box = state.EM_INBOX;
  box.items = box.items.filter((x) => x.id !== id);
  if (box.activeId === id) box.activeId = null;
  renderCatat();
  if (navigator.onLine) {
    apiPost({ action: 'emailSelesai', ids: [id] }).catch(() => {});
  }
}

function pilihDariEmail(item) {
  const f = state.f;
  f.jenis = item.jenis || 'Pengeluaran';
  f.saham = false;
  f.emas = false;
  f.nominal = fmt(String(item.nilai));
  f.deskripsi = item.deskripsi || '';
  f.tanggal = item.tanggal || f.tanggal;
  f.rekening = item.rekening || null;
  state.EM_INBOX.activeId = item.id;
  renderCatat();
  toast('Data email diisi — pilih kategori lalu Simpan');
}

function submitUmum() {
  const f = state.f;
  if (f.sending) return;
  const nilai = Number(digits(f.nominal));
  const rek = rekEfektif();
  if (!(nilai > 0)) return setMsg('Isi nominal dulu.');
  if (!f.kategori) return setMsg('Pilih kategori.');
  if (!rek) return setMsg('Pilih rekening.');
  if (!f.tanggal) return setMsg('Isi tanggal.');
  const activeEmailId = state.EM_INBOX.activeId;
  kirim(
    { action: 'catat', tanggal: f.tanggal, jenis: f.jenis, kategori: f.kategori, deskripsi: f.deskripsi, nilai, rekening: rek },
    (r) => {
      f.nominal = '';
      f.deskripsi = '';
      if (activeEmailId) tandaiEmailTerpakai(activeEmailId);
      else renderCatat();
      if (!r.offline) {
        toast('Tersimpan');
        loadSisa();
      }
    },
    `${f.kategori} (${rp(nilai)})`
  );
}

function submitSaham() {
  const { f, data } = state;
  if (f.sending) return;
  const l = Number(digits(f.lembar));
  const hg = Number(digits(f.harga));
  const b = Number(digits(f.biaya));
  const rek = rekEfektif();
  if (!f.kode) return setMsg('Belum ada kode saham di Portofolio.');
  if (f.sJenis === 'Beli' && !(data.tujuanSaham || '').trim()) return setMsg('Pilih dulu tujuan untuk saham di Setelan, tab Tujuan aset.');
  if (!(l > 0)) return setMsg('Isi jumlah lembar.');
  if (!(hg > 0)) return setMsg('Isi harga per lembar.');
  if (!rek) return setMsg('Pilih rekening asal.');
  if (!f.tanggal) return setMsg('Isi tanggal.');
  kirim(
    { action: 'catatSaham', tanggal: f.tanggal, kode: f.kode, jenis: f.sJenis, lembar: l, harga: hg, biaya: b, rekening: rek },
    (r) => {
      f.lembar = '';
      f.harga = '';
      f.biaya = '';
      renderCatat();
      if (!r.offline) {
        toast('Tersimpan: ' + rp(r.nilaiTransaksi));
        loadSisa();
      }
    },
    `Saham ${f.sJenis} ${f.kode}`
  );
}

function submitEmas() {
  const f = state.f;
  if (f.sending) return;
  const g = parseGram(f.gram);
  const hg = Number(digits(f.eHarga));
  const b = Number(digits(f.eBiaya));
  const rek = rekEfektif();
  const perluRek = f.eJenis !== 'Saldo awal';
  if (f.eJenis === 'Beli' && !emasKategoriAda()) return setMsg('Kategori setoran "Emas" belum ada di Master.');
  if (!(g > 0)) return setMsg('Isi jumlah gram.');
  if (!(hg > 0)) return setMsg('Isi harga per gram.');
  if (perluRek && !rek) return setMsg('Pilih rekening.');
  if (!f.tanggal) return setMsg('Isi tanggal.');
  kirim(
    { action: 'catatEmas', tanggal: f.tanggal, jenis: f.eJenis, gram: g, harga: hg, biaya: b, rekening: perluRek ? rek : '' },
    (r) => {
      f.gram = '';
      f.eHarga = '';
      f.eBiaya = '';
      renderCatat();
      if (!r.offline) {
        toast(r.asetPesan ? 'Tersimpan. ' + r.asetPesan : 'Tersimpan');
        loadSisa();
        if (state.page === 'Emas' || (state.page === 'Investasi' && state.INV_TAB === 'Emas')) onAfterEmas();
      }
    },
    `Emas ${f.eJenis} (${g} gr)`
  );
}

function resetFormEmail() {
  const f = state.f;
  f.nominal = '';
  f.deskripsi = '';
  f.kategori = null;
  f.rekening = null;
}

function batalDariEmail() {
  resetFormEmail();
  state.EM_INBOX.activeId = null;
  renderCatat();
}

function tolakDariEmail() {
  const id = state.EM_INBOX.activeId;
  resetFormEmail();
  if (id) tandaiEmailTerpakai(id);
  else renderCatat();
  toast('Transaksi email ditolak');
}

function renderUmum(root, rekBlok, tgl) {
  const f = state.f;
  const btn = h('button', { class: 'primary', type: 'button', text: 'Simpan transaksi', disabled: f.sending, onclick: submitUmum });
  const activeEmail = state.EM_INBOX.activeId;
  const emailAksi = activeEmail
    ? h(
        'div',
        { class: 'row2' },
        h('button', { class: 'secondary', type: 'button', disabled: f.sending, text: 'Batal', onclick: batalDariEmail }),
        h('button', {
          class: 'secondary',
          type: 'button',
          style: 'color:var(--red-text)',
          disabled: f.sending,
          text: 'Tolak email ini',
          onclick: tolakDariEmail,
        })
      )
    : null;

  root.append(
    ...[
      activeEmail
        ? h('div', {
            class: 'info',
            text: 'Diisi dari email. Nominal, deskripsi, tanggal, dan rekening bisa diubah sebelum disimpan.',
          })
        : null,
      h(
        'div',
        {},
        h('label', { class: 'lbl', for: 'inNom', text: 'Nominal' }),
        h(
          'div',
          { class: 'amount' },
          h('span', { text: 'Rp' }),
          h('input', {
            id: 'inNom',
            type: 'text',
            inputmode: 'numeric',
            placeholder: '0',
            value: f.nominal,
            autocomplete: 'off',
            oninput: (e) => {
              f.nominal = fmt(e.target.value);
              e.target.value = f.nominal;
            },
          })
        )
      ),
      h(
        'div',
        {},
        h('label', { class: 'lbl', for: 'inDes', text: 'Deskripsi' }),
        h('input', {
          class: 'field',
          id: 'inDes',
          type: 'text',
          value: f.deskripsi,
          maxlength: '200',
          oninput: (e) => {
            f.deskripsi = e.target.value;
          },
        })
      ),
      h('div', { class: 'row2 row-tr' }, tgl, rekBlok),
      h('div', { class: 'err', id: 'catatMsg' }),
      btn,
      emailAksi,
    ].filter(Boolean)
  );
}

function renderSaham(root, rekBlok, tgl) {
  const { f, data } = state;
  if (!f.kode || data.emiten.indexOf(f.kode) < 0) f.kode = data.emiten[0] || null;
  const total = h('div', { class: 'total', id: 'sahamTotal' });
  function hitung() {
    const l = Number(digits(f.lembar));
    const hg = Number(digits(f.harga));
    const b = Number(digits(f.biaya));
    const n = f.sJenis === 'Beli' ? l * hg + b : l * hg - b;
    total.textContent = '';
    total.append('Nilai transaksi: ', h('strong', { text: rp(n || 0) }), ' — otomatis tercatat di Transaksi & Saham');
  }
  function angka(id, label, key, ph) {
    return h(
      'div',
      {},
      h('label', { class: 'lbl', for: id, text: label }),
      h('input', {
        class: 'field',
        id,
        type: 'text',
        inputmode: 'numeric',
        placeholder: ph || '',
        value: f[key],
        autocomplete: 'off',
        oninput: (e) => {
          f[key] = fmt(e.target.value);
          e.target.value = f[key];
          hitung();
        },
      })
    );
  }
  const kodeSel = h(
    'select',
    {
      class: 'field',
      id: 'selKode',
      onchange: (e) => {
        f.kode = e.target.value;
      },
    },
    data.emiten.map((k) => h('option', { value: k, text: k, selected: k === f.kode }))
  );
  const btn = h('button', { class: 'primary', type: 'button', text: 'Simpan transaksi saham', disabled: f.sending, onclick: submitSaham });
  root.append(
    h('div', {}, h('label', { class: 'lbl', for: 'selKode', text: 'Kode saham' }), kodeSel),
    h(
      'div',
      {},
      h('div', { class: 'lbl', text: 'Jenis transaksi saham' }),
      chipGroup(['Beli', 'Jual'], f.sJenis, (j) => {
        f.sJenis = j;
        renderCatat();
      })
    ),
    h('div', { class: 'row2' }, angka('inLem', 'Lembar', 'lembar'), angka('inHar', 'Harga/lembar', 'harga')),
    angka('inBia', 'Biaya (opsional)', 'biaya', '0'),
    h('div', { class: 'row2 row-tr' }, tgl, rekBlok),
    total,
    h('div', { class: 'err', id: 'catatMsg' }),
    btn
  );
  hitung();
}

function renderEmasForm(root, rekBlok, tgl) {
  const f = state.f;
  const total = h('div', { class: 'total', id: 'emasTotal' });
  function hitung() {
    const g = parseGram(f.gram);
    const hg = Number(digits(f.eHarga));
    const b = Number(digits(f.eBiaya));
    const n = f.eJenis === 'Jual' ? g * hg - b : g * hg + b;
    total.textContent = '';
    total.append(
      'Nilai: ',
      h('strong', { text: rp(n || 0) }),
      f.eJenis === 'Saldo awal'
        ? ' \u2014 hanya dicatat di sheet Emas (tidak masuk Transaksi)'
        : ' \u2014 otomatis tercatat di Transaksi & sheet Emas'
    );
  }
  function rupiah(id, label, key, ph) {
    return h(
      'div',
      {},
      h('label', { class: 'lbl', for: id, text: label }),
      h('input', {
        class: 'field',
        id,
        type: 'text',
        inputmode: 'numeric',
        placeholder: ph || '',
        value: f[key],
        autocomplete: 'off',
        oninput: (e) => {
          f[key] = fmt(e.target.value);
          e.target.value = f[key];
          hitung();
        },
      })
    );
  }
  const gramIn = h(
    'div',
    {},
    h('label', { class: 'lbl', for: 'inGram', text: 'Gram' }),
    h('input', {
      class: 'field',
      id: 'inGram',
      type: 'text',
      inputmode: 'decimal',
      placeholder: '0',
      value: f.gram,
      autocomplete: 'off',
      oninput: (e) => {
        f.gram = ketikGram(e.target.value);
        e.target.value = f.gram;
        hitung();
      },
    })
  );
  const btn = h('button', { class: 'primary', type: 'button', text: 'Simpan transaksi emas', disabled: f.sending, onclick: submitEmas });
  root.append(
    ...[
      h(
        'div',
        {},
        h('div', { class: 'lbl', text: 'Jenis transaksi emas' }),
        chipGroup(['Beli', 'Jual', 'Saldo awal'], f.eJenis, (j) => {
          f.eJenis = j;
          renderCatat();
        })
      ),
      h('div', { class: 'row2' }, gramIn, rupiah('inEHar', 'Harga/gram', 'eHarga')),
      rupiah('inEBia', 'Biaya (opsional)', 'eBiaya', '0'),
      h('div', { class: 'row2 row-tr' }, tgl, f.eJenis === 'Saldo awal' ? null : rekBlok),
      f.eJenis === 'Saldo awal'
        ? h('div', { class: 'note', text: 'Saldo awal = emas yang sudah kamu miliki. Isi harga dengan harga beli rata-ratamu. Catat berurutan dari yang paling lama.' })
        : null,
      total,
      h('div', { class: 'err', id: 'catatMsg' }),
      btn,
    ].filter(Boolean)
  );
  hitung();
}

export function renderCatat() {
  const { f, data } = state;
  const root = $('#view-catat');
  root.textContent = '';
  const daftarKat = data.kategori[f.jenis] || [];
  if (daftarKat.indexOf(f.kategori) < 0) f.kategori = null;

  const tujuanSaham = (data.tujuanSaham || '').trim();
  const tujuanSahamValid =
    tujuanSaham && (data.kategoriSemua['Tabungan & Investasi'] || []).some((k) => k.nama === tujuanSaham);
  const kategoriBlok = h(
    'div',
    {},
    h('label', { class: 'lbl', for: 'selKat', text: 'Kategori' }),
    h(
      'select',
      {
        class: 'field',
        id: 'selKat',
        onchange: (e) => {
          f.kategori = e.target.value || null;
          renderCatat();
        },
      },
      [h('option', { value: '', text: 'Pilih kategori' })].concat(
        daftarKat.map((k) => h('option', { value: k, text: k, selected: k === f.kategori }))
      )
    )
  );
  const infoSaham = h('div', {
    class: 'note',
    id: 'infoKategoriSaham',
    text: tujuanSahamValid
      ? `Pembelian saham dicatat sebagai setoran ke ${tujuanSaham} (tujuan untuk saham).`
      : 'Tujuan untuk saham belum dipilih. Pilih di Setelan, tab Tujuan aset. Tujuan itu harus juga menjadi kategori Tabungan & Investasi.',
  });

  const qCount = getQueueCount();
  const offline = !navigator.onLine;
  const offlineBanner =
    offline || qCount > 0
      ? h(
          'div',
          { class: 'offline-bar' },
          h('span', {
            text: offline
              ? `Mode offline${qCount ? ` · ${qCount} antrean menunggu` : ' — transaksi akan disimpan ke antrean'}`
              : `${qCount} transaksi offline menunggu sinkronisasi`,
          }),
          qCount > 0
            ? h('button', {
                type: 'button',
                disabled: offline || isSyncingQueue(),
                text: isSyncingQueue() ? 'Menyinkronkan...' : 'Sinkronkan',
                onclick: () =>
                  syncQueue((res) => {
                    renderCatat();
                    if (res && res.synced > 0) loadSisa();
                  }),
              })
            : null
        )
      : null;

  const box = state.EM_INBOX;
  const emailBlock =
    box.err || box.items.length || box.checked
      ? h(
          'div',
          { class: 'email-inbox' },
          h(
            'div',
            { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px' },
            h('span', { class: 'note', style: 'font-weight:600', text: box.items.length ? `Dari Email (${box.items.length} baru)` : 'Inbox Email' }),
            h('button', {
              type: 'button',
              class: 'link',
              style: 'font-size:12px;padding:2px 0',
              text: 'Tutup',
              onclick: () => {
                box.err = '';
                box.checked = false;
                box.items = [];
                box.activeId = null;
                renderCatat();
              },
            })
          ),
          box.err ? h('div', { class: 'err', style: 'font-size:12px', text: box.err }) : null,
          !box.err && box.checked && !box.items.length
            ? h('div', { class: 'note', text: 'Tidak ada email transaksi baru.' })
            : null,
          box.items.map((item) =>
            h(
              'div',
              { class: 'email-row' },
              h(
                'button',
                {
                  type: 'button',
                  class: 'email-pick',
                  'aria-pressed': String(box.activeId === item.id),
                  onclick: () => pilihDariEmail(item),
                },
                h(
                  'div',
                  { style: 'min-width:0' },
                  h('div', { class: 'em-des', text: item.deskripsi }),
                  h('div', { class: 'em-sub', text: `${item.sumber} · ${item.tanggal}` })
                ),
                h('span', { class: 'em-val', text: rp(item.nilai) })
              ),
              h('button', {
                type: 'button',
                class: 'email-skip',
                title: 'Abaikan email ini',
                'aria-label': 'Abaikan ' + item.deskripsi,
                text: '×',
                onclick: () => tandaiEmailTerpakai(item.id),
              })
            )
          )
        )
      : null;

  root.append(
    ...[
      h(
        'div',
        { style: 'display:flex;justify-content:space-between;align-items:center;gap:10px' },
        h('h2', { text: 'Catat transaksi' }),
        h('button', {
          type: 'button',
          class: 'secondary',
          style: 'padding:7px 14px;font-size:13px',
          disabled: box.loading || offline,
          text: box.loading ? 'Memeriksa...' : 'Cek Email',
          onclick: cekEmailInbox,
        })
      ),
      offlineBanner,
      emailBlock,
      segmen(JENIS, f.jenis, (j) => {
        f.jenis = j;
        f.kategori = null;
        f.rekening = null;
        f.saham = false;
        f.emas = false;
        renderCatat();
      }),
      f.jenis === 'Tabungan & Investasi'
        ? h(
            'div',
            { class: 'seg', role: 'group', 'aria-label': 'Jenis pencatatan tabungan' },
            ['Setoran', 'Saham', 'Emas'].map((t) => {
              const aktif = t === 'Saham' ? f.saham : t === 'Emas' ? f.emas : !f.saham && !f.emas;
              return h('button', {
                type: 'button',
                class: 'seg-btn',
                'aria-pressed': String(aktif),
                text: t,
                onclick: () => {
                  f.saham = t === 'Saham';
                  f.emas = t === 'Emas';
                  renderCatat();
                },
              });
            })
          )
        : null,
      adalahSaham()
        ? infoSaham
        : adalahEmas()
        ? h('div', {
            class: 'note',
            id: 'infoKategoriEmas',
            text: emasKategoriAda()
              ? 'Pembelian emas dicatat sebagai setoran ke kategori Emas, penjualan sebagai pemasukan Hasil Investasi. Gram dan harga disimpan di sheet Emas.'
              : 'Kategori setoran "Emas" belum ada di Master (jenis Tabungan & Investasi).',
          })
        : kategoriBlok,
    ].filter(Boolean)
  );

  const rek = rekEfektif();
  const rekNama = data.rekening.map((r) => r.nama);
  const rekBlok = h(
    'div',
    {},
    h('div', { class: 'lbl', text: f.jenis === 'Tabungan & Investasi' ? 'Rekening asal dana' : 'Rekening' }),
    chipGroup(
      rekNama,
      rek,
      (r) => {
        f.rekening = r;
        renderCatat();
      },
      'rek',
      warnaRekening
    ),
    h('div', {
      class: 'note',
      style: 'margin-top:6px',
      text: data.rekeningDefault[f.jenis]
        ? rek === data.rekeningDefault[f.jenis]
          ? 'Default ' + rek + ', ketuk untuk ganti'
          : 'Diganti dari default ' + data.rekeningDefault[f.jenis]
        : 'Pilih rekening',
    })
  );

  const tgl = h(
    'div',
    {},
    h('label', { class: 'lbl', for: 'inTgl', text: 'Tanggal' }),
    h('input', {
      class: 'field',
      id: 'inTgl',
      type: 'date',
      value: f.tanggal,
      oninput: (e) => {
        f.tanggal = e.target.value;
      },
    })
  );

  if (adalahSaham()) renderSaham(root, rekBlok, tgl);
  else if (adalahEmas()) renderEmasForm(root, rekBlok, tgl);
  else renderUmum(root, rekBlok, tgl);
}
