import { $, h } from './utils.js';
import { state } from './state.js';
import { loadCfg, apiGet, cacheGet, cacheSet, cacheKey } from './api.js';
import { syncQueue } from './offline.js';
import { showSetup } from './views/setup.js';
import { renderCatat, setCatatHandlers } from './views/catat.js';
import { loadSisa, setSisaHandlers } from './views/sisa.js';
import { loadTransaksi, setTransaksiHandlers } from './views/transaksi.js';
import { loadBudget, setBudgetHandlers } from './views/budget.js';
import { loadAset } from './views/aset.js';
import { loadKekayaan, loadTujuan, setKekayaanHandlers } from './views/kekayaan.js';
import { loadInvestasi } from './views/investasi.js';
import { loadEmas } from './views/emas.js';
import { renderSetelan } from './views/setelan.js';

const THEME_KEY = 'bt_theme_v1';
const THEME_ORDER = ['auto', 'light', 'dark'];
const THEME_LABEL = { auto: 'Tema: Auto', light: 'Tema: Terang', dark: 'Tema: Gelap' };

function getTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return THEME_ORDER.includes(t) ? t : 'auto';
  } catch {
    return 'auto';
  }
}

function applyTheme(t) {
  const root = document.documentElement;
  if (t === 'auto') delete root.dataset.theme;
  else root.dataset.theme = t;

  const isDark =
    t === 'dark' || (t === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', isDark ? '#000000' : '#ffffff');

  const btn = $('#btnTema');
  if (btn) btn.textContent = THEME_LABEL[t];
}

function cycleTheme() {
  const cur = getTheme();
  const next = THEME_ORDER[(THEME_ORDER.indexOf(cur) + 1) % THEME_ORDER.length];
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {}
  applyTheme(next);
}

const SIDE_GROUPS = [
  { label: 'Harian', items: ['Ringkasan', 'Transaksi', 'Budget'] },
  { label: 'Portofolio', items: ['Kekayaan', 'Aset', 'Investasi'] },
];
const LAINNYA_ITEMS = [
  { page: 'Kekayaan', desc: 'Kekayaan bersih, komposisi aset, progres tujuan' },
  { page: 'Aset', desc: 'Snapshot saldo akun & aset bulanan' },
  { page: 'Investasi', desc: 'Portofolio Saham & Emas' },
  { page: 'Budget', desc: 'Atur budget default & per bulan' },
  { page: 'Setelan', desc: 'Rekening, tujuan aset, emiten, kategori' },
];
const KELAS = {
  Ringkasan: 'pg-ringkasan',
  Transaksi: 'pg-datacatat',
  Investasi: 'pg-datacatat',
  Budget: 'pg-dataonly',
  Aset: 'pg-dataonly',
  Kekayaan: 'pg-dataonly',
  Setelan: 'pg-dataonly',
};
const MUAT = {
  Transaksi: loadTransaksi,
  Budget: loadBudget,
  Aset: loadAset,
  Kekayaan: loadKekayaan,
  Investasi: loadInvestasi,
  Setelan: () => {
    loadTujuan();
    renderSetelan();
  },
};

function renderSide() {
  const side = $('#side');
  side.textContent = '';
  side.append(h('div', { class: 'brand', text: 'Budget Tracker' }));
  SIDE_GROUPS.forEach((g) => {
    side.append(h('div', { class: 'side-lbl', text: g.label }));
    g.items.forEach((m) => {
      side.append(h('button', { type: 'button', 'aria-current': String(m === state.page), text: m, onclick: () => setPage(m) }));
    });
  });
  side.append(
    h('button', {
      type: 'button',
      class: 'push',
      'aria-current': String(state.page === 'Setelan'),
      text: 'Setelan',
      onclick: () => setPage('Setelan'),
    })
  );
}

function renderMobileBar(title, showBack) {
  const bar = $('#mobile-bar');
  if (!bar) return;
  if (!showBack) {
    bar.hidden = true;
    bar.textContent = '';
    return;
  }
  bar.hidden = false;
  bar.textContent = '';
  bar.append(
    h('button', {
      type: 'button',
      class: 'secondary',
      style: 'padding:7px 14px;font-size:13px',
      text: '← Menu',
      onclick: () => renderLainnya(),
    }),
    h('h2', { text: title })
  );
}

function renderLainnya() {
  state.view = 'lainnya';
  $('#view-catat').hidden = true;
  $('#view-sisa').hidden = true;
  document.body.classList.add('m-data');
  renderMobileBar('', false);
  const root = $('#view-data');
  root.textContent = '';
  root.append(
    h('h2', { text: 'Menu lainnya' }),
    h(
      'div',
      { class: 'menu-grid' },
      LAINNYA_ITEMS.map((it) =>
        h(
          'button',
          {
            type: 'button',
            class: 'menu-card',
            onclick: () => {
              setPage(it.page);
              renderMobileBar(it.page, true);
              window.scrollTo(0, 0);
            },
          },
          h('div', {}, h('strong', { text: it.page }), h('span', { text: it.desc }))
        )
      )
    )
  );
  document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-current', String(b.getAttribute('data-v') === 'lainnya')));
  window.scrollTo(0, 0);
}

function setPage(m) {
  state.page = m;
  const b = document.body;
  ['pg-ringkasan', 'pg-datacatat', 'pg-dataonly'].forEach((c) => b.classList.remove(c));
  b.classList.add(KELAS[m]);
  $('#judul').textContent = m === 'Ringkasan' ? 'Ringkasan Bulanan' : m;
  renderSide();
  if (!state.data) return;
  if (m === 'Investasi') {
    state.f.jenis = 'Tabungan & Investasi';
    state.f.kategori = null;
    state.f.saham = state.INV_TAB === 'Saham';
    state.f.emas = state.INV_TAB === 'Emas';
    state.f.rekening = null;
    renderCatat();
  }
  if (MUAT[m]) MUAT[m]();
}

function setBulan(n) {
  state.bulan = n;
  loadSisa();
  if (state.page === 'Transaksi') loadTransaksi();
  if (state.page === 'Budget') loadBudget();
}

function setView(v) {
  const dari = state.view;
  if (v === 'lainnya') {
    renderLainnya();
    return;
  }
  state.view = v;
  $('#view-catat').hidden = v !== 'catat';
  $('#view-sisa').hidden = v !== 'sisa';
  renderMobileBar('', false);
  document.body.classList.toggle('m-data', v === 'transaksi');
  if (state.data && v === 'transaksi' && state.page !== 'Transaksi') setPage('Transaksi');
  else if (state.data && v !== 'transaksi' && (dari === 'transaksi' || dari === 'lainnya')) setPage('Ringkasan');
  window.scrollTo(0, 0);
  document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-current', String(b.getAttribute('data-v') === v)));
}

function boot() {
  if (!state.cfg || !state.cfg.url || !state.cfg.token) {
    showSetup('', boot);
    return;
  }

  const initKey = cacheKey({ action: 'init' });
  const cachedInit = cacheGet(initKey);
  const hadCache = !!(cachedInit && cachedInit.ok);

  if (hadCache) {
    state.data = cachedInit;
    $('#setup').hidden = true;
    $('#main').hidden = false;
    $('#nav').hidden = false;
    renderCatat();
    loadSisa();
    setPage(state.page);
    setView(state.view);
  }

  apiGet({ action: 'init' })
    .then((r) => {
      if (!r || !r.ok) {
        showSetup((r && r.error) || 'Gagal memuat data.', boot);
        return;
      }
      state.data = r;
      cacheSet(initKey, r);
      $('#setup').hidden = true;
      $('#main').hidden = false;
      $('#nav').hidden = false;
      if (!hadCache) {
        renderCatat();
        loadSisa();
        setPage(state.page);
        setView(state.view);
      } else {
        renderCatat();
        loadSisa();
      }
    })
    .catch(() => {
      if (!hadCache) {
        showSetup('Tidak bisa terhubung. Periksa URL dan koneksi internet.', boot);
      }
    });
}

// Wire cross-module callbacks
setSisaHandlers({ setBulan });
setTransaksiHandlers({ setBulan });
setBudgetHandlers({ setBulan });
setCatatHandlers({ onAfterEmas: loadEmas });
setKekayaanHandlers({ renderSetelan });

// Init theme & listeners
applyTheme(getTheme());
if (window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (getTheme() === 'auto') applyTheme('auto');
  });
}

document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => setView(b.getAttribute('data-v'))));
$('#btnKoneksi').addEventListener('click', () => showSetup('', boot));
$('#btnTema').addEventListener('click', cycleTheme);

state.cfg = loadCfg();
renderSide();
boot();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

window.addEventListener('online', () => {
  renderCatat();
  syncQueue((res) => {
    renderCatat();
    if (res && res.synced > 0) loadSisa();
  });
});

window.addEventListener('offline', () => {
  renderCatat();
});
