/* Aturan bisnis yang sama dengan backend (Code.gs). Bila aturan berubah, ubah di kedua tempat. */
export const DEFAULT_CFG = {
  TARGET_HIJAU: '95', TARGET_KUNING: '90', KATEGORI_TEMUAN: '4,5', KATEGORI_DIKECUALIKAN: '6', MAKS_FOTO_PER_DOKUMEN: '20',
  NAMA_KATEGORI: 'Penggunaan Format DC|Belum Digunakan|Format Lama, Menghabiskan Stok|Belum Menggunakan Format Baru|Obsolete|Beralih menjadi Digitalisasi',
};
export const KAT_PENDEK = ['Format DC', 'Belum digunakan', 'Format lama (stok)', 'Belum format baru', 'Obsolete', 'Digitalisasi'];
const list = (cfg, k) => String((cfg || {})[k] ?? DEFAULT_CFG[k]).split(',').map((s) => Number(s.trim())).filter((n) => n >= 1 && n <= 6);
export const katNames = (cfg) => String((cfg || {}).NAMA_KATEGORI || DEFAULT_CFG.NAMA_KATEGORI).split('|');
export const isTemuanKat = (k, cfg) => list(cfg, 'KATEGORI_TEMUAN').includes(Number(k));
export const isExcluded = (k, cfg) => list(cfg, 'KATEGORI_DIKECUALIKAN').includes(Number(k));
export const statusFor = (k, cfg) => (isTemuanKat(k, cfg) ? 'TEMUAN' : 'OK');
/** Kepatuhan = Kat.1 ÷ (semua kategori − kategori dikecualikan) × 100. null bila belum ada data. */
export function kepatuhan(c, cfg) {
  let den = 0;
  for (let k = 1; k <= 6; k++) if (!isExcluded(k, cfg)) den += c[k] || 0;
  return den ? ((c[1] || 0) / den) * 100 : null;
}
export function warna(p, cfg) {
  if (p == null) return 'abu';
  const c = cfg || DEFAULT_CFG;
  return p >= Number(c.TARGET_HIJAU || 95) ? 'hijau' : p >= Number(c.TARGET_KUNING || 90) ? 'kuning' : 'merah';
}
export const warnaLabel = { hijau: 'Hijau', kuning: 'Kuning', merah: 'Merah', abu: 'Belum ada data' };
/** Satu dokumen dihitung sekali: pengecekan terakhirnya. */
export function latestPerDoc(rows) {
  const m = {};
  rows.forEach((r) => {
    if (r.dihapus_pada) return;
    const o = m[r.doc_key], kr = r.tanggal + '|' + (r.dibuat_pada || '');
    if (!o || kr > o.tanggal + '|' + (o.dibuat_pada || '')) m[r.doc_key] = r;
  });
  return m;
}
export function hitung(rows, cfg) {
  const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  let temuan = 0;
  rows.forEach((r) => { c[r.kategori] = (c[r.kategori] || 0) + 1; if (r.status === 'TEMUAN') temuan++; });
  return { c, n: rows.length, temuan, kepatuhan: kepatuhan(c, cfg) };
}
export const temuanTerbuka = (rows) => rows.filter((r) => r.status === 'TEMUAN' && !r.ditutup_pada && !r.dihapus_pada);
