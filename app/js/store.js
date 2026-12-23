/* Keadaan aplikasi + penarikan data dari server ke HP (data.pull bertahap). */
import * as db from './db.js';
import { call, getLogin, setLogin } from './api.js';
import { DEFAULT_CFG } from './calc.js';

const listeners = new Set();
export const S = { user: null, cfg: { ...DEFAULT_CFG }, lastPull: null, pulling: false, pullError: '' };
export const on = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const emit = (what, data) => listeners.forEach((f) => { try { f(what, data); } catch (e) { console.error(e); } });

export async function init() {
  const lg = getLogin();
  S.user = lg ? lg.user : null;
  const c = await db.kvGet('config');
  if (c) S.cfg = { ...DEFAULT_CFG, ...c };
  S.lastPull = (await db.kvGet('lastPull')) || null;
}

/** Ambil perubahan sejak penarikan terakhir. full=true mengambil ulang semuanya. */
export async function pull({ full = false } = {}) {
  if (S.pulling || !getLogin()) return false;
  S.pulling = true; emit('pull');
  try {
    const since = full ? '' : (await db.kvGet('since')) || '';
    const j = await call('data.pull', { since, dokumen_versi: since ? (await db.kvGet('dokumen_versi')) || '' : '' });
    if (j.config) { S.cfg = { ...DEFAULT_CFG, ...j.config }; await db.kvSet('config', S.cfg); }
    if (j.user) { S.user = j.user; const lg = getLogin(); if (lg) setLogin({ ...lg, user: j.user }); }
    await db.putMany('departemen', j.departemen || [], true);
    if (j.dokumen) await db.putMany('dokumen', j.dokumen, true);
    await db.putMany('putaran', j.putaran || [], true);
    await db.putMany('sesi', j.sesi || []);
    await db.putMany('monitoring', j.monitoring || []);
    await db.putMany('foto', j.foto || []);
    await db.putMany('aktivitas', j.aktivitas || []);
    await db.putMany('laporan', j.laporan_catatan || []);
    await db.kvSet('since', j.server_time);
    await db.kvSet('dokumen_versi', j.dokumen_versi || '');
    S.lastPull = new Date().toISOString(); S.pullError = '';
    await db.kvSet('lastPull', S.lastPull);
    return true;
  } catch (e) {
    S.pullError = e.message;
    throw e;
  } finally { S.pulling = false; emit('data'); }
}

/* ---------- pembacaan data untuk tampilan ---------- */
export async function deptMap() { const m = {}; (await db.all('departemen')).forEach((d) => { m[d.dept_id] = d; }); return m; }
export async function putaranAktif() {
  const ps = (await db.all('putaran')).sort((a, b) => (a.nomor || 0) - (b.nomor || 0));
  return ps.find((p) => p.status === 'BERJALAN') || ps[ps.length - 1] || null;
}
export async function putaranSebelum(p) {
  if (!p) return null;
  return (await db.all('putaran')).filter((x) => (x.nomor || 0) < (p.nomor || 0)).sort((a, b) => b.nomor - a.nomor)[0] || null;
}
export const aktifDept = (d) => String(d.aktif || 'YA').toUpperCase() !== 'TIDAK';
export const aktifDoc = (d) => d.status === 'AKTIF';
