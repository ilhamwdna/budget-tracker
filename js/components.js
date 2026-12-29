import { h, teksDiAtas } from './utils.js';
import { state, bulanAktif, JUDUL_JENIS } from './state.js';

export function chipGroup(items, aktif, onPick, extra, warnaFn) {
  return h(
    'div',
    { class: 'chips' },
    items.map((it) => {
      const w = warnaFn && it === aktif ? warnaFn(it) : null;
      return h('button', {
        type: 'button',
        class: 'chip ' + (extra || ''),
        'aria-pressed': String(it === aktif),
        text: it,
        style: w ? `background:${w};color:${teksDiAtas(w)}` : null,
        onclick: () => onPick(it),
      });
    })
  );
}

export function segmen(items, aktif, onPick) {
  return h(
    'div',
    { class: 'seg', role: 'group', 'aria-label': 'Jenis transaksi' },
    items.map((it) =>
      h('button', {
        type: 'button',
        class: 'seg-btn',
        'aria-pressed': String(it === aktif),
        'aria-label': it,
        text: JUDUL_JENIS[it] || it,
        onclick: () => onPick(it),
      })
    )
  );
}

export function monthSelect(onChangeBulan) {
  return h(
    'select',
    {
      class: 'sm',
      'aria-label': 'Pilih bulan',
      onchange: (e) => onChangeBulan(Number(e.target.value)),
    },
    state.data.bulan.map((b) =>
      h('option', { value: b.no, text: b.label, selected: b.no === bulanAktif() })
    )
  );
}

export function barAtas(judul, ctl) {
  if (!ctl || !ctl.length) return document.createDocumentFragment();
  return h('div', { class: 'bar-atas', style: 'justify-content:flex-end' }, h('div', { class: 'ctl' }, ctl));
}

export function tabel(kolom, baris, opsi) {
  const opt = opsi || {};
  return h(
    'div',
    { class: 'card tbl ' + (opt.kelasTabel || '') },
    h(
      'table',
      {},
      h(
        'thead',
        {},
        h(
          'tr',
          {},
          kolom.map((c) =>
            h('th', { class: c.r ? 'r' : '' }, c.dot ? h('i', { class: 'dot', style: 'background:' + c.dot }) : null, c.t)
          )
        )
      ),
      h(
        'tbody',
        {},
        baris.map((row) => {
          const klik = opt.klik ? () => opt.klik(row) : null;
          return h(
            'tr',
            {
              class: (opt.kelas ? opt.kelas(row) : '') + (klik ? ' klik' : ''),
              tabindex: klik ? '0' : null,
              onclick: klik,
              onkeydown: klik
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      klik();
                    }
                  }
                : null,
            },
            kolom.map((c) => h('td', { class: (c.r ? 'r ' : '') + (c.kelas ? c.kelas(row) : '') }, c.f(row)))
          );
        })
      )
    )
  );
}

export function badge(j) {
  return h('span', { class: 'badge ' + (j === 'Pengeluaran' ? 'out' : j === 'Pemasukan' ? 'in' : 'tab'), text: j });
}

export function skeletonList(count = 2) {
  return Array.from({ length: count }, () => h('div', { class: 'skeleton' }));
}
