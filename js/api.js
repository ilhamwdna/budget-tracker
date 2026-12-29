import { state } from './state.js';

const KEY = 'bt_cfg_v1';
const CACHE_PREFIX = 'bt_cache_v1_';

export function loadCfg() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
}

export function saveCfg(c) {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {}
}

export function cacheKey(params) {
  const keys = Object.keys(params || {}).sort();
  return CACHE_PREFIX + keys.map((k) => `${k}=${params[k]}`).join('&');
}

export function cacheGet(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function cacheSet(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

export function clearCache() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(CACHE_PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  } catch {}
}

export function apiGet(params) {
  const u = new URL(state.cfg.url);
  Object.keys(params).forEach((k) => u.searchParams.set(k, params[k]));
  u.searchParams.set('token', state.cfg.token);
  return fetch(u.toString()).then((r) => r.json());
}

export function apiPost(body) {
  const payload = { ...body, token: state.cfg.token };
  return fetch(state.cfg.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  }).then((r) => r.json());
}

export function muat(targetState, param, render) {
  const key = cacheKey(param);
  if (!targetState.res) {
    const cached = cacheGet(key);
    if (cached && cached.ok) {
      targetState.res = cached;
    }
  }
  targetState.loading = true;
  targetState.err = '';
  render();
  return apiGet(param)
    .then((r) => {
      targetState.loading = false;
      if (r && r.ok) {
        targetState.res = r;
        cacheSet(key, r);
      } else {
        targetState.err = (r && r.error) || 'Gagal memuat.';
      }
      render();
    })
    .catch(() => {
      targetState.loading = false;
      if (!targetState.res) {
        targetState.err = 'Tidak bisa terhubung.';
      }
      render();
    });
}

export function kirimData(body, sukses, gagal) {
  return apiPost(body)
    .then((r) => {
      if (r && r.ok) sukses(r);
      else gagal((r && r.error) || 'Gagal menyimpan.');
    })
    .catch(() => {
      gagal('Tidak bisa memastikan apakah tersimpan. Cek sheet dulu sebelum mengulang.');
    });
}
