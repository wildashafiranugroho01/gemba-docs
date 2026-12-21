/* Utilitas umum: DOM, teks, tanggal, ID. Tidak bergantung pada modul lain. */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** ID unik 32 karakter heksa, dibuat di perangkat (aman offline, tidak bentrok antar-HP). */
export function uid() {
  if (crypto.randomUUID) return crypto.randomUUID().replace(/-/g, '');
  const b = crypto.getRandomValues(new Uint8Array(16));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

const P = (n) => String(n).padStart(2, '0');
export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
/** Tanggal lokal yyyy-mm-dd (bukan UTC, agar Gemba jam 06.00 WIB tidak tercatat hari sebelumnya). */
export const ymd = (d = new Date()) => d.getFullYear() + '-' + P(d.getMonth() + 1) + '-' + P(d.getDate());
export function nowIso(d = new Date()) {
  const o = -d.getTimezoneOffset(), a = Math.abs(o);
  return ymd(d) + 'T' + P(d.getHours()) + ':' + P(d.getMinutes()) + ':' + P(d.getSeconds()) + (o >= 0 ? '+' : '-') + P(Math.floor(a / 60)) + ':' + P(a % 60);
}
export const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
export const daysBetween = (a, b) => Math.round((Date.parse(String(b).slice(0, 10)) - Date.parse(String(a).slice(0, 10))) / 864e5);
export function fmtTgl(s, panjang) {
  if (!s) return '–';
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return d + ' ' + (panjang ? BULAN[m - 1] : BULAN[m - 1].slice(0, 3)) + ' ' + y;
}
export const fmtHari = (d = new Date()) => HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear();
export const fmtJam = (iso) => (iso ? String(iso).slice(11, 16) : '–');
export const pct = (n, dec = 1) => (n == null || n === '' || isNaN(n) ? '–' : Number(n).toFixed(dec).replace('.', ',') + '%');
export function isoWeek(s) {
  const [y, m, d] = s.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d)), day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return t.getUTCFullYear() + '-W' + P(Math.ceil(((t - y0) / 864e5 + 1) / 7));
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
export const blobToB64 = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const perangkat = () => (isIOS() ? 'iPhone/iPad' : /Android/i.test(navigator.userAgent) ? 'Android' : 'Komputer') + (isStandalone() ? ' (aplikasi)' : ' (browser)');
export const initial = (nama) => String(nama || '?').trim().slice(-1).toUpperCase();
