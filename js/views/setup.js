import { $, h } from '../utils.js';
import { state } from '../state.js';
import { saveCfg, clearCache } from '../api.js';

export function showSetup(pesan, onBoot) {
  $('#main').hidden = true;
  $('#nav').hidden = true;
  const box = $('#setup');
  box.hidden = false;
  box.textContent = '';

  const url = h('input', {
    class: 'field',
    id: 'inUrl',
    type: 'url',
    placeholder: 'https://script.google.com/macros/s/.../exec',
    value: (state.cfg && state.cfg.url) || '',
    autocomplete: 'off',
  });
  const tok = h('input', {
    class: 'field',
    id: 'inTok',
    type: 'password',
    placeholder: 'Token',
    value: (state.cfg && state.cfg.token) || '',
    autocomplete: 'off',
  });
  const msg = h('div', { class: 'err', id: 'setupMsg', text: pesan || '' });
  const btn = h('button', {
    class: 'primary',
    type: 'button',
    text: 'Simpan & uji koneksi',
    onclick: () => {
      const u = url.value.trim();
      const t = tok.value.trim();
      if (!u || !t) {
        msg.textContent = 'URL dan token wajib diisi.';
        return;
      }
      state.cfg = { url: u, token: t };
      saveCfg(state.cfg);
      clearCache();
      msg.textContent = 'Menguji...';
      onBoot();
    },
  });

  box.append(
    h('h2', { text: 'Koneksi ke sheet' }),
    h('p', {
      class: 'note',
      text: 'Isi URL Web App (berakhiran /exec) dan token. Keduanya hanya disimpan di perangkat ini, tidak ada di file aplikasi. Di iPhone, aplikasi yang ditambahkan ke Layar Utama menyimpan data terpisah dari Safari, jadi isi ulang sekali di sana.',
    }),
    h('div', {}, h('label', { class: 'lbl', for: 'inUrl', text: 'URL Web App' }), url),
    h('div', {}, h('label', { class: 'lbl', for: 'inTok', text: 'Token' }), tok),
    btn,
    msg
  );
}
