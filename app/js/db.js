/* Penyimpanan lokal di HP (IndexedDB). Semua data yang dibutuhkan offline ada di sini:
 * salinan data server, draf sesi, foto & tanda tangan yang belum terkirim, dan antrean kirim. */
const NAME = 'gemba-docs';
const VER = 1;
const STORES = {
  kv: { keyPath: 'k' },                                   // pengaturan & penanda sinkron
  departemen: { keyPath: 'dept_id' },
  dokumen: { keyPath: 'doc_key', idx: ['dept_id'] },
  putaran: { keyPath: 'putaran_id' },
  sesi: { keyPath: 'sesi_id', idx: ['dept_id', 'putaran_id'] },
  monitoring: { keyPath: 'mon_id', idx: ['sesi_id', 'doc_key', 'dept_id'] },
  foto: { keyPath: 'foto_id', idx: ['mon_id'] },
  aktivitas: { keyPath: 'aktivitas_id' },
  laporan: { keyPath: 'periode' },
  draft: { keyPath: 'dept_id' },                          // satu draf sesi per departemen
  blob: { keyPath: 'id' },                                // foto/TTD yang belum terkirim
  outbox: { keyPath: 'id', autoIncrement: true },         // antrean kirim berurutan
};
let dbp = null;
export function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(NAME, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      Object.entries(STORES).forEach(([n, o]) => {
        if (d.objectStoreNames.contains(n)) return;
        const s = d.createObjectStore(n, { keyPath: o.keyPath, autoIncrement: !!o.autoIncrement });
        (o.idx || []).forEach((i) => s.createIndex(i, i));
      });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
const done = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
async function store(name, mode = 'readonly') { return (await open()).transaction(name, mode).objectStore(name); }
export const get = async (n, k) => done((await store(n)).get(k));
export const all = async (n) => done((await store(n)).getAll());
export const byIdx = async (n, i, v) => done((await store(n)).index(i).getAll(v));
export const put = async (n, v) => done((await store(n, 'readwrite')).put(v));
export const del = async (n, k) => done((await store(n, 'readwrite')).delete(k));
export const count = async (n) => done((await store(n)).count());
export async function putMany(n, arr, clearFirst) {
  const d = await open();
  return new Promise((res, rej) => {
    const tx = d.transaction(n, 'readwrite'), s = tx.objectStore(n);
    if (clearFirst) s.clear();
    (arr || []).forEach((v) => s.put(v));
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
export const kvGet = async (k) => (await get('kv', k))?.v;
export const kvSet = (k, v) => put('kv', { k, v });
/** Minta browser tidak menghapus data offline saat memori HP penuh. */
export async function persist() { try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) { /* opsional */ } }
/** Hapus salinan data server (dipakai saat ganti akun). Draf, blob, dan antrean tidak dihapus. */
export async function clearServerCopy() {
  for (const n of ['departemen', 'dokumen', 'putaran', 'sesi', 'monitoring', 'foto', 'aktivitas', 'laporan']) await putMany(n, [], true);
  await del('kv', 'since'); await del('kv', 'dokumen_versi');
}
