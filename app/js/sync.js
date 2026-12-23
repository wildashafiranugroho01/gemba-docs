/* ANTREAN KIRIM (outbox) – inti ketahanan sinyal lemah.
 * Semua yang dikirim ke server masuk antrean di HP lebih dulu, lalu dikirim berurutan.
 * - Gagal karena sinyal/server sibuk: dicoba ulang otomatis dengan jeda 5 dtk → 5 mnt.
 * - Ditolak server (data tidak valid): ditandai "gagal", item lain dari sesi yang sama ditahan,
 *   pengguna melihatnya di Lainnya › Antrean kirim.
 * - Server bersifat idempotent (ID dibuat di HP), jadi kiriman ganda tidak membuat data ganda.
 * Catatan iPhone: iOS tidak menjalankan pengiriman di latar belakang; antrean jalan saat aplikasi terbuka. */
import * as db from './db.js';
import { call, getLogin } from './api.js';
import { blobToB64, nowIso } from './util.js';
import { emit, pull } from './store.js';

export const Q = { running: false, pending: 0, failed: 0, lastError: '', online: navigator.onLine !== false, authNeeded: false, lastOk: null };
const BACKOFF = [5, 15, 30, 60, 120, 300];
let timer = null, again = false;

export async function enqueue(items) {
  for (const it of items) await db.put('outbox', { ...it, tries: 0, nextAt: 0, status: 'antre', error: '', created: nowIso() });
  await refresh();
  kick(true);
}
export async function refresh() {
  const all = (await db.all('outbox')).sort((a, b) => a.id - b.id);
  Q.pending = all.length; Q.failed = all.filter((i) => i.status === 'gagal').length;
  emit('sync');
  return all;
}
function schedule(ms) { clearTimeout(timer); timer = setTimeout(() => kick(), Math.max(1500, ms)); }

export async function kick(force = false) {
  if (!getLogin()) { Q.authNeeded = false; return; } // sudah keluar: jangan sinkron sampai login lagi
  if (Q.running) { again = true; return; }
  Q.running = true; emit('sync');
  try {
    let items = await refresh();
    const blocked = new Set(items.filter((i) => i.status === 'gagal').map((i) => i.group));
    for (const it of items) {
      if (it.status === 'gagal' || blocked.has(it.group)) continue;
      if (!force && it.nextAt > Date.now()) { schedule(it.nextAt - Date.now()); break; }
      try {
        const res = await send(it);
        await db.del('outbox', it.id);
        await after(it, res);
        Q.lastError = ''; Q.online = true; Q.lastOk = new Date().toISOString(); Q.authNeeded = false;
        await refresh();
      } catch (e) {
        if (e.code === 'AUTH' || e.code === 'FORBIDDEN') { Q.authNeeded = true; Q.lastError = e.message; emit('auth'); break; }
        if (e.retry || ['NET', 'BUSY', 'NOT_READY', 'ERROR'].includes(e.code)) {
          it.tries = (it.tries || 0) + 1;
          it.nextAt = Date.now() + BACKOFF[Math.min(it.tries - 1, BACKOFF.length - 1)] * 1000;
          it.error = e.message; await db.put('outbox', it);
          Q.lastError = e.message; if (e.code === 'NET') Q.online = false;
          schedule(it.nextAt - Date.now());
          break;
        }
        it.status = 'gagal'; it.error = e.message; await db.put('outbox', it);
        blocked.add(it.group); Q.lastError = e.message;
        emit('gagal', it);
      }
    }
    items = await refresh();
    if (!items.some((i) => i.status !== 'gagal') && !(Q.authNeeded && !force)) {
      try { await pull(); Q.online = true; Q.authNeeded = false; Q.lastError = ''; } catch (e) { if (e.code === 'NET') Q.online = false; if (e.code === 'AUTH') { Q.authNeeded = true; emit('auth'); } }
    }
  } finally {
    Q.running = false; emit('sync');
    if (again) { again = false; setTimeout(() => kick(), 200); }
  }
}

async function send(it) {
  if (it.kind === 'file') {
    const b = await db.get('blob', it.blobId);
    if (!b) return { dilewati: true };            // file sudah dihapus pengguna sebelum terkirim
    const data = await blobToB64(b.blob);
    return call('file.upload', { ...it.payload, mime: b.blob.type || 'image/jpeg', data }, { timeout: 120000 });
  }
  return call(it.action, it.payload);
}

async function after(it, res) {
  if (it.kind === 'file') { await db.del('blob', it.blobId); if (res && res.foto) await db.put('foto', res.foto); }
  if (it.action === 'sesi.save' && res && res.sesi) await db.put('sesi', res.sesi);
  if (it.action === 'pic.link' && res && res.url) {
    const links = (await db.kvGet('picLinks')) || [];
    links.unshift({ sesi_id: it.group, dept: (it.meta || {}).dept || '', pic: it.payload.pic_nama, url: res.url, wa_url: res.wa_url, pesan: res.pesan, exp: res.kedaluwarsa, dibagikan: false });
    await db.kvSet('picLinks', links.slice(0, 30));
    emit('picLink', links[0]);
  }
}

export async function retry(id) { const it = await db.get('outbox', id); if (it) { Object.assign(it, { status: 'antre', nextAt: 0, error: '' }); await db.put('outbox', it); } await refresh(); kick(true); }
export async function discard(id) { const it = await db.get('outbox', id); if (it && it.blobId) await db.del('blob', it.blobId); await db.del('outbox', id); await refresh(); }

export function startSync() {
  window.addEventListener('online', () => { Q.online = true; kick(true); });
  window.addEventListener('offline', () => { Q.online = false; emit('sync'); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') kick(true); });
  setInterval(() => { if (Q.pending) kick(); }, 60000);
  setInterval(() => { if (!Q.pending && document.visibilityState === 'visible') pull().catch(() => {}); }, 5 * 60000);
  refresh().then(() => kick(true));
}
