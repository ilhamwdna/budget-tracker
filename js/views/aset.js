import { $, h, rp, digits, fmt, toast, panelPesan } from '../utils.js';
import { state, warnaJenisAset } from '../state.js';
import { muat, kirimData } from '../api.js';
import { barAtas, tabel, skeletonList } from '../components.js';

export function loadAset() {
  return muat(state.AS, { action: 'aset' }, renderAset);
}

function simpanAset() {
  const AS = state.AS;
  const F = AS.form;
  if (AS.sending) return;
  if (!F.tanggal || !F.nama.trim() || !F.jenis || F.nilai === '') {
    AS.msg = 'Isi tanggal, nama, jenis, dan nilai.';
    AS.ok = false;
    renderAset();
    return;
  }
  AS.sending = true;
  renderAset();
  kirimData(
    {
      action: 'asetTambah',
      tanggal: F.tanggal,
      nama: F.nama.trim(),
      jenis: F.jenis,
      tujuan: F.tujuan,
      nilai: Number(digits(F.nilai)),
    },
    (r) => {
      AS.sending = false;
      AS.msg = r.diperbarui ? 'Snapshot diperbarui.' : 'Snapshot ditambahkan.';
      AS.ok = true;
      F.nama = '';
      F.nilai = '';
      toast(AS.msg);
      loadAset();
    },
    (m) => {
      AS.sending = false;
      AS.msg = m;
      AS.ok = false;
      renderAset();
      toast(m, true);
    }
  );
}

export function renderAset() {
  const AS = state.AS;
  const data = state.data;
  const root = $('#view-data');
  root.textContent = '';
  const allRows = (AS.res && AS.res.baris) || [];
  const jenisSet = [];
  const tujuanSet = [];
  allRows.forEach((x) => {
    if (x.jenis && jenisSet.indexOf(x.jenis) < 0) jenisSet.push(x.jenis);
    if (x.tujuan && tujuanSet.indexOf(x.tujuan) < 0) tujuanSet.push(x.tujuan);
  });
  jenisSet.sort();
  tujuanSet.sort();

  const filterJenis = h(
    'select',
    {
      class: 'sm',
      'aria-label': 'Filter jenis aset',
      onchange: (e) => {
        AS.jenis = e.target.value;
        renderAset();
      },
    },
    [h('option', { value: '', text: 'Semua jenis' })].concat(
      jenisSet.map((j) => h('option', { value: j, text: j, selected: j === AS.jenis }))
    )
  );

  const filterTujuan = h(
    'select',
    {
      class: 'sm',
      'aria-label': 'Filter tujuan aset',
      onchange: (e) => {
        AS.tujuan = e.target.value;
        renderAset();
      },
    },
    [h('option', { value: '', text: 'Semua tujuan' }), h('option', { value: '__none__', text: 'Tanpa tujuan', selected: AS.tujuan === '__none__' })].concat(
      tujuanSet.map((t) => h('option', { value: t, text: t, selected: t === AS.tujuan }))
    )
  );

  root.append(barAtas('Aset', [filterJenis, filterTujuan]));
  if (AS.err) root.append(h('div', { class: 'err', text: AS.err }));

  const rows = allRows.filter(
    (x) =>
      (!AS.jenis || x.jenis === AS.jenis) &&
      (!AS.tujuan || (AS.tujuan === '__none__' ? !x.tujuan : x.tujuan === AS.tujuan))
  );
  const daftar =
    AS.loading && !AS.res
      ? h('div', { class: 'stack' }, ...skeletonList(3))
      : !rows.length
      ? h('div', { class: 'card note', text: allRows.length ? 'Tidak ada snapshot aset untuk filter ini.' : 'Belum ada snapshot aset.' })
      : tabel(
          [
            { t: 'Tanggal', f: (x) => x.tanggal },
            { t: 'Nama akun/aset', f: (x) => x.nama },
            {
              t: 'Jenis',
              f: (x) => h('span', { class: 'badge' }, h('i', { class: 'dot', style: 'background:' + warnaJenisAset(x.jenis) }), x.jenis),
            },
            { t: 'Tujuan', f: (x) => x.tujuan || '–' },
            { t: 'Nilai', r: true, f: (x) => rp(x.nilai) },
          ],
          rows
        );

  const F = AS.form;
  const namaLama = [];
  allRows.forEach((x) => {
    if (namaLama.indexOf(x.nama) < 0) namaLama.push(x.nama);
  });

  const form = h(
    'div',
    { class: 'card stack', style: 'gap:12px' },
    h('div', { style: 'font-weight:700', text: 'Tambah snapshot' }),
    h(
      'div',
      {},
      h('label', { class: 'lbl', for: 'asTgl', text: 'Tanggal snapshot' }),
      h('input', {
        class: 'field',
        id: 'asTgl',
        type: 'date',
        value: F.tanggal,
        oninput: (e) => {
          F.tanggal = e.target.value;
        },
      })
    ),
    h(
      'div',
      {},
      h('label', { class: 'lbl', for: 'asNama', text: 'Nama akun/aset' }),
      h('input', {
        class: 'field',
        id: 'asNama',
        type: 'text',
        list: 'dlNama',
        value: F.nama,
        placeholder: 'Contoh: Tabungan Mandiri',
        autocomplete: 'off',
        oninput: (e) => {
          F.nama = e.target.value;
        },
        onchange: (e) => {
          F.nama = e.target.value;
          const nm = F.nama.trim().toLowerCase();
          const m = rows.filter((x) => x.nama.toLowerCase() === nm)[0];
          if (m) {
            F.jenis = m.jenis;
            F.tujuan = m.tujuan || '';
            renderAset();
          }
        },
      }),
      h('datalist', { id: 'dlNama' }, namaLama.map((n) => h('option', { value: n })))
    ),
    h(
      'div',
      {},
      h('label', { class: 'lbl', for: 'asJenis', text: 'Jenis' }),
      h(
        'select',
        {
          class: 'field',
          id: 'asJenis',
          onchange: (e) => {
            F.jenis = e.target.value;
          },
        },
        [h('option', { value: '', text: 'Pilih jenis' })].concat(
          data.jenisAset.map((j) => h('option', { value: j, text: j, selected: j === F.jenis }))
        )
      )
    ),
    h(
      'div',
      {},
      h('label', { class: 'lbl', for: 'asTuj', text: 'Tujuan (opsional)' }),
      h(
        'select',
        {
          class: 'field',
          id: 'asTuj',
          onchange: (e) => {
            F.tujuan = e.target.value;
          },
        },
        [h('option', { value: '', text: 'Tanpa tujuan' })].concat(
          data.tujuan.map((j) => h('option', { value: j, text: j, selected: j === F.tujuan }))
        )
      )
    ),
    h(
      'div',
      {},
      h('label', { class: 'lbl', for: 'asNilai', text: 'Nilai' }),
      h('input', {
        class: 'field',
        id: 'asNilai',
        type: 'text',
        inputmode: 'numeric',
        value: F.nilai,
        placeholder: '0',
        autocomplete: 'off',
        oninput: (e) => {
          F.nilai = fmt(e.target.value);
          e.target.value = F.nilai;
        },
      })
    ),
    h('div', {
      class: 'note',
      text: 'Satu snapshot per akun per bulan. Jika nama dan bulannya sama dengan yang sudah ada, barisnya diperbarui, bukan digandakan, dan Tujuan yang dikosongkan tetap memakai tujuan lama. Utang ditulis positif dengan jenis Utang.',
    }),
    h('button', {
      class: 'primary',
      type: 'button',
      style: 'padding:11px;font-size:14px',
      disabled: AS.sending,
      text: 'Simpan snapshot',
      onclick: simpanAset,
    }),
    panelPesan(AS.msg, AS.ok)
  );

  root.append(h('div', { class: 'split' }, daftar, form));
}
