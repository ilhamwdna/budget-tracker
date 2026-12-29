import { $, h, svgEl, rp, angkaOr, persenTeks, rgbaHex, gelapkan } from '../utils.js';
import { state, warnaJenisAset, warnaTujuan } from '../state.js';
import { apiGet, muat, cacheGet, cacheSet, cacheKey } from '../api.js';
import { barAtas, tabel, skeletonList } from '../components.js';

let onRenderSetelan = () => {};
export function setKekayaanHandlers(handlers) {
  if (handlers.renderSetelan) onRenderSetelan = handlers.renderSetelan;
}

export function loadTujuan() {
  const TJ = state.TJ;
  const key = cacheKey({ action: 'tujuan' });
  if (!TJ.res) {
    const cached = cacheGet(key);
    if (cached && cached.ok) TJ.res = cached;
  }
  return apiGet({ action: 'tujuan' })
    .then((r) => {
      if (r && r.ok) {
        TJ.res = r;
        TJ.err = '';
        cacheSet(key, r);
      } else {
        TJ.res = null;
        TJ.err = (r && r.error) || 'Gagal memuat tujuan.';
      }
    })
    .catch(() => {
      if (!TJ.res) TJ.err = 'Tidak bisa terhubung.';
    })
    .then(() => {
      if (state.page === 'Kekayaan') renderKekayaan();
      if (state.page === 'Setelan') onRenderSetelan();
    });
}

export function loadKekayaan() {
  loadTujuan();
  const asetKey = cacheKey({ action: 'aset' });
  if (!state.AS_TJ) {
    const cachedAset = cacheGet(asetKey);
    if (cachedAset && cachedAset.ok) state.AS_TJ = cachedAset.baris;
  }
  apiGet({ action: 'aset' })
    .then((r) => {
      if (r && r.ok) {
        state.AS_TJ = r.baris;
        cacheSet(asetKey, r);
      } else {
        state.AS_TJ = null;
      }
      if (state.page === 'Kekayaan') renderKekayaan();
    })
    .catch(() => {});

  return muat(state.KK, { action: 'kekayaan' }, renderKekayaan);
}

function blokKomposisi(hd, iB) {
  const KK = state.KK;
  const data = state.data;
  const box = h('div', { class: 'card', id: 'blokKomposisi' }, h('div', { style: 'font-weight:700;font-size:15px', text: 'Komposisi aset' }));
  const nama = (data.jenisAset || []).filter((j) => j !== 'Utang');
  const idx = nama.map((j) => hd.indexOf(j));
  let baris = null;
  for (let i = KK.res.baris.length - 1; i >= 0 && !baris; i--) {
    const r = KK.res.baris[i];
    let tot = 0;
    idx.forEach((k) => {
      if (k >= 0 && typeof r[k] === 'number') tot += r[k];
    });
    if (tot > 0) baris = r;
  }
  if (!baris) {
    box.append(h('div', { class: 'note', style: 'margin-top:6px', text: 'Belum ada rincian aset per jenis.' }));
    return box;
  }
  const item = [];
  let total = 0;
  nama.forEach((n, j) => {
    const v = idx[j] >= 0 && typeof baris[idx[j]] === 'number' ? baris[idx[j]] : 0;
    if (v > 0) {
      total += v;
      item.push({ nama: n, v, warna: warnaJenisAset(n) });
    }
  });
  box.append(
    h('div', { class: 'note', text: String(baris[iB]).replace(' (posisi awal)', '') }),
    h(
      'div',
      { class: 'komposisi', role: 'img', 'aria-label': 'Komposisi aset per jenis' },
      item.map((it) => h('i', { style: `width:${(it.v / total) * 100}%;background:${it.warna}`, title: it.nama }))
    )
  );
  item.forEach((it) => {
    box.append(
      h(
        'div',
        { class: 'lgd' },
        h('span', {}, h('i', { class: 'dot', style: 'background:' + it.warna }), it.nama),
        h('span', {}, h('b', { style: 'font-weight:600', text: rp(it.v) }), h('em', { text: persenTeks(it.v / total) }))
      )
    );
  });
  return box;
}

function rincianJenis(namaTujuan, nilaiGoal) {
  const TJ = state.TJ;
  const awal = TJ.res && TJ.res.awalAcuan;
  const akhir = TJ.res && TJ.res.akhirAcuan;
  const item = {};
  let adaBibitPernikahan = false;

  (state.AS_TJ || []).forEach((a) => {
    if (a.tujuan !== namaTujuan || a.jenis === 'Utang') return;
    if (a.jenis === 'Bibit Pernikahan') {
      adaBibitPernikahan = true;
      return;
    }
    if (awal && akhir && !(a.tanggal >= awal && a.tanggal < akhir)) return;
    item[a.jenis] = (item[a.jenis] || 0) + a.nilai;
  });

  if (adaBibitPernikahan) {
    let lain = 0;
    Object.keys(item).forEach((k) => {
      lain += item[k];
    });
    const sisa = nilaiGoal - lain;
    if (sisa > 0) item['Bibit Pernikahan'] = sisa;
  }

  let total = 0;
  Object.keys(item).forEach((k) => {
    total += item[k];
  });
  const list = Object.keys(item)
    .filter((k) => item[k] > 0)
    .map((k) => ({ nama: k, v: item[k], warna: warnaJenisAset(k) }));
  return { list, total };
}

function donutJenis(rinc) {
  const R = 15.5;
  const K = 2 * Math.PI * R;
  let off = 0;
  const svg = svgEl('svg', { viewBox: '0 0 40 40', width: '52', height: '52', role: 'img', 'aria-label': 'Rincian jenis aset' });
  if (!rinc.list.length) {
    svg.append(
      svgEl('circle', {
        cx: '20',
        cy: '20',
        r: String(R),
        fill: 'none',
        stroke: 'var(--faint)',
        'stroke-width': '7',
        'stroke-dasharray': '3 4',
        'stroke-linecap': 'round',
      })
    );
    return h('div', { class: 'tujuan-rinc' }, svg, h('div', { class: 'note', style: 'margin-top:6px;font-size:10px', text: 'Belum ada data' }));
  }
  rinc.list.forEach((it) => {
    const frac = it.v / rinc.total;
    const len = rinc.list.length === 1 ? K : frac * K;
    svg.append(
      svgEl('circle', {
        cx: '20',
        cy: '20',
        r: String(R),
        fill: 'none',
        stroke: it.warna,
        'stroke-width': '7',
        'stroke-dasharray': `${len.toFixed(1)} ${(K - len).toFixed(1)}`,
        'stroke-dashoffset': (-off).toFixed(1),
        transform: 'rotate(-90 20 20)',
      })
    );
    off += len;
  });
  return h(
    'div',
    { class: 'tujuan-rinc' },
    svg,
    h(
      'div',
      { class: 'ket' },
      rinc.list.slice(0, 3).map((it) => {
        const persen = Math.round((it.v / rinc.total) * 100);
        return h(
          'span',
          { title: `${it.nama} \u00b7 ${persen}%` },
          h('i', { class: 'dot', style: 'background:' + it.warna }),
          h('b', { style: 'font-weight:400;overflow:hidden;text-overflow:ellipsis', text: it.nama })
        );
      }),
      rinc.list.length > 3 ? h('span', { style: 'color:var(--faint)', text: `+${rinc.list.length - 3} lagi` }) : null
    )
  );
}

function blokTujuan() {
  const TJ = state.TJ;
  const box = h('div', { class: 'stack', style: 'gap:12px', id: 'blokTujuan' }, h('div', { style: 'font-weight:700;font-size:15px', text: 'Progres tujuan' }));
  if (TJ.err) {
    box.append(h('div', { class: 'note', text: TJ.err }));
    return box;
  }
  if (!TJ.res) {
    box.append(h('div', { class: 'note', text: 'Memuat...' }));
    return box;
  }
  const r = TJ.res;
  const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px' });
  r.baris.forEach((x) => {
    const ada = typeof x.target === 'number' && x.target > 0;
    const pct = ada && typeof x.progres === 'number' ? Math.min(100, Math.max(0, Math.round(x.progres * 1000) / 10)) : 0;
    const rinc = rincianJenis(x.nama, x.nilai);
    const w = warnaTujuan(x.nama);
    const kartu = h(
      'div',
      {
        class: 'card tujuan-kartu',
        style: `padding:16px 18px;--tc:${w};--tt:${rgbaHex(w, 0.12)};--tt2:${rgbaHex(w, 0.24)};--td:${gelapkan(w, 0.62)}`,
      },
      h(
        'div',
        { class: 'tujuan-body' },
        h(
          'div',
          { class: 'tujuan-info' },
          h('div', { style: 'display:flex;justify-content:space-between;gap:8px' }, h('span', { style: 'font-weight:600', text: x.nama })),
          h('div', {
            style: 'font-size:20px;font-weight:600;letter-spacing:-.02em;margin-top:6px;font-variant-numeric:tabular-nums',
            text: rp(x.nilai),
          }),
          ada
            ? h('div', { class: 'note', text: 'dari ' + rp(x.target) + (x.tanggalTarget ? ' \u00b7 target ' + x.tanggalTarget : '') })
            : h('div', { class: 'note', text: 'Target belum diisi' }),
          ada ? h('div', { class: 'bar' }, h('i', { style: 'width:' + pct + '%' })) : null,
          ada
            ? h(
                'div',
                { class: 'note', style: 'margin-top:6px' },
                typeof x.progres === 'number' ? h('b', { class: 'pct', text: persenTeks(x.progres) }) : null,
                (typeof x.progres === 'number' ? ' \u00b7 ' : '') +
                  'sisa ' +
                  rp(x.sisa || 0) +
                  (x.perlu === 'lewat'
                    ? ' \u00b7 tanggal target sudah lewat'
                    : typeof x.perlu === 'number'
                    ? ' \u00b7 perlu ' + rp(x.perlu) + ' per bulan'
                    : '')
              )
            : null
        ),
        donutJenis(rinc)
      )
    );
    grid.append(kartu);
  });
  box.append(
    grid,
    h('div', {
      class: 'note',
      text: `Bulan acuan: ${r.bulanAcuan}. Tanpa tujuan: ${rp(r.tanpaTujuan)}. Target diatur di Setelan, tab Tujuan aset. Rincian jenis aset memakai snapshot bulan acuan yang sama.`,
    })
  );
  return box;
}

export function renderKekayaan() {
  const KK = state.KK;
  const data = state.data;
  const root = $('#view-data');
  root.textContent = '';
  root.append(barAtas('Kekayaan'));
  if (KK.err) root.append(h('div', { class: 'err', text: KK.err }));
  if (KK.loading && !KK.res) {
    root.append(...skeletonList(3));
    return;
  }
  if (!KK.res) return;

  const hd = KK.res.header;
  const ci = (n) => hd.indexOf(n);
  const iB = ci('Bulan');
  const iU = ci('Total Utang');
  const iN = ci('Kekayaan Bersih');
  const iP = ci('Perubahan kekayaan bersih vs bulan sebelumnya');
  const rows = KK.res.baris.filter((r) => typeof r[iN] === 'number' && r[iN] !== 0);
  const akhir = rows.length ? rows[rows.length - 1] : null;

  function kartu(j, v, k, cls, tint) {
    return h(
      'div',
      { class: 'card kartu ' + (tint || '') },
      h('div', { class: 'note', text: j }),
      h('div', { class: 'v ' + (cls || ''), text: v }),
      h('div', { class: 'note', text: k || '' })
    );
  }

  root.append(
    h(
      'div',
      { style: 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px' },
      kartu('Kekayaan bersih terakhir', akhir ? rp(akhir[iN]) : '–', akhir ? String(akhir[iB]) : 'Belum ada snapshot aset'),
      kartu(
        'Perubahan dari bulan sebelumnya',
        akhir && typeof akhir[iP] === 'number' ? (akhir[iP] >= 0 ? '+' : '') + rp(akhir[iP]) : '–',
        'Muncul setelah dua bulan punya snapshot',
        akhir && typeof akhir[iP] === 'number' ? (akhir[iP] >= 0 ? 'pos' : 'neg') : '',
        akhir && typeof akhir[iP] === 'number' ? (akhir[iP] >= 0 ? 'tint-g' : 'tint-r') : ''
      ),
      kartu(
        'Total utang',
        akhir ? angkaOr(akhir[iU]) : '–',
        akhir ? String(akhir[iB]) : '',
        '',
        akhir && typeof akhir[iU] === 'number' && akhir[iU] > 0 ? 'tint-o' : ''
      )
    )
  );
  root.append(blokKomposisi(hd, iB));
  root.append(blokTujuan());

  const grafik = h('div', { class: 'card' }, h('div', { style: 'font-weight:700;margin-bottom:10px', text: 'Tren kekayaan bersih' }));
  if (rows.length < 2) {
    grafik.append(h('div', { class: 'note', text: 'Grafik muncul setelah ada minimal dua bulan snapshot.' }));
  } else {
    const W = 1000;
    const H = 180;
    const PAD = 50;
    const TOP = 26;
    const BOT = 40;
    const nilai = rows.map((r) => r[iN]);
    const mn = Math.min(...nilai);
    const mx = Math.max(...nilai);
    const rg = mx - mn || 1;
    const pts = rows.map((r, i) => [PAD + i * ((W - 2 * PAD) / (rows.length - 1)), H - BOT - ((r[iN] - mn) / rg) * (H - TOP - BOT)]);
    const baseY = H - BOT;
    const areaPts = [[pts[0][0], baseY], ...pts, [pts[pts.length - 1][0], baseY]].map((p) => p.join(',')).join(' ');

    const svg = svgEl(
      'svg',
      { viewBox: `0 0 ${W} ${H}`, style: 'width:100%;height:170px', role: 'img', 'aria-label': 'Grafik tren kekayaan bersih' },
      svgEl('polygon', { points: areaPts, fill: 'var(--blue)', 'fill-opacity': '0.1' }),
      svgEl('polyline', {
        points: pts.map((p) => p.join(',')).join(' '),
        fill: 'none',
        stroke: 'var(--blue)',
        'stroke-width': '4',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      })
    );
    pts.forEach((p, i) => {
      svg.append(svgEl('circle', { cx: p[0], cy: p[1], r: '5', fill: 'var(--blue)' }));
      if (rows.length <= 6 || i === 0 || i === pts.length - 1) {
        const vTxt = svgEl('text', { x: p[0], y: p[1] - 11, 'font-size': '12', 'font-weight': '600', fill: 'var(--ink)', 'text-anchor': 'middle' });
        vTxt.textContent = rp(rows[i][iN]);
        svg.append(vTxt);
      }
      const t = svgEl('text', { x: p[0], y: H - 10, 'font-size': '13', fill: 'var(--faint)', 'text-anchor': 'middle' });
      t.textContent = String(rows[i][iB]).replace(' (posisi awal)', '');
      svg.append(t);
    });
    grafik.append(svg);
  }
  root.append(grafik);

  const LEWAT = ['No', 'Awal', 'Akhir'];
  const JUDUL = {
    'Perubahan kekayaan bersih vs bulan sebelumnya': 'Perubahan',
    'Nilai pasar Pernikahan': 'Dana Pernikahan (nilai pasar)',
    Selisih: 'Selisih vs setoran',
  };
  const kol = [];
  hd.forEach((nama, i) => {
    if (!nama || LEWAT.indexOf(nama) >= 0) return;
    const t = JUDUL[nama] || nama;
    if (i === iB) kol.push({ t, f: (r) => r[i] });
    else if (i === iN) kol.push({ t, r: true, f: (r) => h('strong', { text: angkaOr(r[i]) }) });
    else if (i === iP) {
      kol.push({
        t,
        r: true,
        kelas: (r) => (typeof r[i] === 'number' ? (r[i] >= 0 ? 'pos' : 'neg') : ''),
        f: (r) => (typeof r[i] === 'number' ? (r[i] >= 0 ? '+' : '') + rp(r[i]) : '–'),
      });
    } else {
      kol.push({ t, r: true, dot: (data.jenisAset || []).indexOf(nama) >= 0 ? warnaJenisAset(nama) : null, f: (r) => angkaOr(r[i]) });
    }
  });
  root.append(
    tabel(kol, KK.res.baris, { kelasTabel: 'lebar' }),
    h('div', { class: 'note', text: 'Dibaca dari sheet Kekayaan. Angka bulan yang belum punya snapshot Aset tampil "–".' })
  );
}
