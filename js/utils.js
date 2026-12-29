export const $ = (s) => document.querySelector(s);

export function h(tag, props, ...children) {
  const e = document.createElement(tag);
  const p = props || {};
  Object.keys(p).forEach((k) => {
    const v = p[k];
    if (v === false || v == null) return;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'value') e.value = v;
    else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else e.setAttribute(k, v);
  });
  children.flat(Infinity).forEach((c) => {
    if (c == null || c === false) return;
    e.append(c && c.nodeType ? c : document.createTextNode(String(c)));
  });
  return e;
}

export function svgEl(tag, attrs, ...children) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
  children.forEach((c) => {
    if (c) e.append(c);
  });
  return e;
}

export const rp = (n) => (n < 0 ? '-Rp' : 'Rp') + Math.abs(Math.round(n)).toLocaleString('id-ID');
export const digits = (s) => String(s || '').replace(/\D/g, '');
export const fmt = (s) => {
  const d = digits(s);
  return d ? Number(d).toLocaleString('id-ID') : '';
};

export function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

let toastTimer;
export function toast(msg, bad) {
  const t = $('#toast');
  if (!t) return;
  t.textContent = msg;
  t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.className = '';
  }, bad ? 5000 : 2500);
}

export function angkaOr(x, fmtFn) {
  return typeof x === 'number' && x !== 0 ? (fmtFn || rp)(x) : (typeof x === 'string' && x ? x : '–');
}

export function pct(x) {
  return typeof x === 'number' ? (x >= 0 ? '+' : '') + (x * 100).toFixed(1).replace('.', ',') + '%' : '';
}

export function persenTeks(x) {
  return (x * 100).toFixed(1).replace('.', ',') + '%';
}

export function teksDiAtas(hex) {
  const v = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  const lum = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  return 1.05 / (lum + 0.05) >= 3 ? '#fff' : '#1d1d1f';
}

export function hexRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

export function rgbaHex(hex, a) {
  return `rgba(${hexRgb(hex).join(',')},${a})`;
}

export function gelapkan(hex, f) {
  return `rgb(${hexRgb(hex).map((v) => Math.round(v * f)).join(',')})`;
}

export function labelHari(t) {
  const p = t.split('-').map(Number);
  const d = new Date(p[0], p[1] - 1, p[2]);
  return d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function ketikGram(s) {
  const t = String(s || '').replace(/[^0-9.,]/g, '');
  const i = t.search(/[.,]/);
  return i < 0 ? t : t.slice(0, i + 1) + t.slice(i + 1).replace(/[.,]/g, '').slice(0, 4);
}

export function parseGram(s) {
  const n = Number(String(s || '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export function teksGram(x) {
  return (typeof x === 'number' ? x : 0).toLocaleString('id-ID', { maximumFractionDigits: 4 }) + ' gr';
}

export function panelPesan(t, ok) {
  return t ? h('div', { class: ok ? 'note pos' : 'err', text: t }) : null;
}
