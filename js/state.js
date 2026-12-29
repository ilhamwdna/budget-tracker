import { today } from './utils.js';

export const JENIS = ['Pengeluaran', 'Pemasukan', 'Tabungan & Investasi'];
export const JUDUL_JENIS = {
  Pengeluaran: 'Pengeluaran',
  Pemasukan: 'Pemasukan',
  'Tabungan & Investasi': 'Tabungan',
};

export const PALET = {
  'Bank Mandiri': '#0071e3',
  'Bank BCA': '#00b5ad',
  Saham: '#af52de',
  'Bibit Pernikahan': '#ff6fb1',
  'Bibit Pribadi': '#5856d6',
  Emas: '#d4af37',
  Lainnya: '#8e8e93',
  Obligasi: '#8b5e3c',
  Utang: '#ff9f0a',
};
export const CADANGAN = ['#9bcf27', '#64d2ff', '#bf5af2', '#ff453a', '#30d158'];

export const PALET_TUJUAN = {
  'Tabungan Pernikahan': '#ff6fb1',
  'Investasi Masa Depan': '#af52de',
  'Investasi Menengah': '#00b5ad',
  'Dana Darurat': '#5856d6',
  'Cash on Hand': '#d4af37',
  Pernikahan: '#ff6fb1',
  'Dana Masa Depan': '#af52de',
};
export const CAD_TUJUAN = ['#00b5ad', '#8b5e3c', '#0071e3', '#8e8e93', '#9bcf27', '#64d2ff'];

export function warnaJenisAset(nama) {
  if (PALET[nama]) return PALET[nama];
  let hash = 0;
  String(nama)
    .split('')
    .forEach((c) => {
      hash = (hash * 31 + c.charCodeAt(0)) % 9973;
    });
  return CADANGAN[hash % CADANGAN.length];
}

export function warnaRekening(nama) {
  return PALET['Bank ' + nama] || PALET[nama] || warnaJenisAset(nama);
}

export function warnaTujuan(nama) {
  if (PALET_TUJUAN[nama]) return PALET_TUJUAN[nama];
  let hash = 0;
  String(nama)
    .split('')
    .forEach((c) => {
      hash = (hash * 31 + c.charCodeAt(0)) % 9973;
    });
  return CAD_TUJUAN[hash % CAD_TUJUAN.length];
}

export const state = {
  cfg: null,
  data: null,
  view: 'catat',
  page: 'Ringkasan',
  bulan: null,
  f: {
    jenis: 'Pengeluaran',
    kategori: null,
    rekening: null,
    nominal: '',
    deskripsi: '',
    tanggal: today(),
    sJenis: 'Beli',
    kode: null,
    lembar: '',
    harga: '',
    biaya: '',
    saham: false,
    emas: false,
    eJenis: 'Beli',
    gram: '',
    eHarga: '',
    eBiaya: '',
    sending: false,
  },
  S: { bulan: null, res: null, loading: false, error: '' },
  TR: { res: null, loading: false, err: '', jenis: '', kategori: '', bulan: null, edit: null },
  BG: { res: null, loading: false, err: '', edit: null, draft: '', msg: '', ok: true },
  AS: { res: null, loading: false, err: '', jenis: '', tujuan: '', msg: '', ok: true, sending: false, form: { tanggal: today(), nama: '', jenis: '', tujuan: '', nilai: '' } },
  KK: { res: null, loading: false, err: '' },
  TJ: { res: null, err: '' },
  AS_TJ: null,
  SH: { res: null, loading: false, err: '' },
  SN: { tanggal: today(), sending: false, msg: '', ok: true },
  EM: { res: null, loading: false, err: '' },
  EH: { tanggal: today(), harga: '', sending: false, msg: '', ok: true },
  ST: { tab: 'Rekening', nama: '', ket: '', msg: '', ok: true, sending: false },
  INV_TAB: 'Saham',
  EM_INBOX: { items: [], loading: false, err: '', checked: false, activeId: null },
};

export function bulanAktif() {
  return state.bulan || (state.data && state.data.bulanIni) || 1;
}
