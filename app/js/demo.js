/* MODE DEMO – tiruan backend di dalam browser, aktif selama CONFIG.API_URL kosong.
 * Berguna untuk mencoba alur di HP tanpa server. Data contoh, tersimpan di HP ini saja.
 * "Simulasikan offline" di menu Lainnya membuat semua kiriman gagal seperti saat tidak ada sinyal. */
import { statusFor, kepatuhan, DEFAULT_CFG } from './calc.js';
import { ymd, nowIso, addDays, isoWeek, sleep, uid } from './util.js';

const KEY = 'gemba_demo_db';
const USER = { email: 'demo@gemba.local', nama: 'Rina Kartika (Demo)', peran: 'ADMIN', aktif: true };
const DEPTS = [['D01','Security Area A','A'],['D02','Quality A','A'],['D03','Produksi A','A'],['D04','MT Fac. A','A'],['D05','MF A','A'],['D06','HRD Factory A','A'],['D07','Logistic Export','-'],['D08','Finance','-'],['D09','Social Compliance','-'],['D10','Data Center','-'],['D11','IT','-'],['D12','Security Area F','F'],['D13','Quality F','F'],['D14','Produksi F','F'],['D15','MT Fac. F','F'],['D16','MF F','F'],['D17','HRD Factory F','F'],['D18','Gud. Incoming F','F'],['D19','Logistic Import','-'],['D20','Purchasing','-'],['D21','Inventory Control','-'],['D22','Development Technical','-'],['D23','Development Sample','-'],['D24','Pre-Prod','-'],['D25','Warehouse','-'],['D26','Waste Management','-'],['D27','IHP','F'],['D28','Security Area K','K'],['D29','Quality K','K'],['D30','Produksi K','K'],['D31','MT Fac. K','K'],['D32','Gud. Incoming K','K'],['D33','MF Factory K','K'],['D34','HRD Factory K','K'],['D35','Merchandiser','-'],['D36','Development (Lab)','-'],['D37','Sourcing','-'],['D38','Accounting','-'],['D39','Production Planning','-']];
const SEC = 'FORM/ASI/SECR/2025/001|Formulir Catatan Tamu;FORM/ASI/SECR/2025/002|Formulir Catatan Pengiriman Surat atau Paket;FORM/ASI/SECR/2025/003|Formulir Catatan Penerimaan Surat atau Paket;FORM/ASI/SECR/2025/004|Formulir Catatan Export;FORM/ASI/SECR/2025/005|Formulir Lembar Laporan;FORM/ASI/SECR/2025/006|Formulir Catatan Laporan Pemeriksaan Keamanan atau Security Patrol;FORM/ASI/SECR/2026/001|Formulir Pengiriman dan Penerimaan Barang;FORM/ASI/SECR/2026/002|Formulir Tukar Jaga Security;FORM/ASI/SECR/2026/003|Formulir Tanda Terima Security;FORM/ASI/SECR/2026/004|Formulir Kegiatan Khusus;KRT/ASI/SECR/2026/001|Kartu Rekap Surat Jalan Pengiriman Barang;KRT/ASI/SECR/2026/002|Kartu Rekap Surat Jalan Penerimaan Barang;BLP/ASI/SECR/2026/001|Buku Laporan Keluar Masuk Antar Factory;BLP/ASI/SECR/2026/002|Buku Laporan Catatan Pelanggaran;BLP/ASI/SECR/2026/003|Buku Laporan Pencatatan Pengambilan Limbah;BLP/ASI/SECR/2026/004|Buku Laporan Paklaring;BLP/ASI/SECR/2026/005|Buku Pengumpulan ID Card;BLP/ASI/SECR/2026/006|Buku Laporan Berita Acara;BLP/ASI/SECR/2026/007|Buku Catatan Pengeluaran Bulanan';
const QC = 'Formulir Cheklist Pengecekan Suhu Aktual Plat Setrika|1;Formulir Cheklist First Output|0;Formulir Cheklist Sebelum Memulai Pekerjaan|0;Formulir Fitting|0;Formulir Hasil QC Pola|0;Formulir Identitas Repair|0;Formulir Pengukuran Harian|0;Formulir Menunggu Hasil Repair Reject|0;Formulir Pengecekan QC Keliling|0;Formulir Penghasilan Operator QC|0;Formulir Pengukuran Glove|0;Formulir QC Cutting Report|0;Formulir QC-Repair Report|0;Formulir Status Card Ironing Proses|0;Formulir Validasi Checker|0;Formulir Validasi Thickness Sebelum Ke Gudang Jadi|0;Formulir WIP Quality Area|1;Formulir Kelolosan QC Line|0;Formulir AQL Callaway|0;Formulir AQL Nobbel|0;Formulir Hasil QC Incoming|0;Formulir Hasil Sizing Check Ironing|0;Formulir Metal Detection Contamination Report|0;Formulir QC Logo Report|0;Formulir Pengantar Perbaikan|0;Formulir Uraian Repair Reject QC Makloon|1;Formulir weekly Energy Record|0;Formulir Pengecekan 100 %|1;Formulir Pengecekan QC 1|0;Formulir Pengecekan QC 2|0;Formulir Inspection Report|0;Formulir Reject Glove Line|0;Kartu Proses Pengukuran|0;Kartu Kontrol AQL|0;Berita Acara Glove Reject yang Ditemukan di Sewing|0;Formulir Incoming Check|0;Formulir Data Quarantine Box Quality Area|0;Formulir Pengukuran OMS Callaway|0;Formulir Lembar Jawaban|1;Formulir Pemeriksaan Lampu|0;Formulir Measurement Sheet Final Inspection|0;Formulir Pengetesan Logo|0;Formulir Kedatangan Material|0';
const JENIS = ['Form', 'Form', 'Form', 'Kartu', 'Laporan', 'Berita Acara'];

let rnd = 7;
const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
const pick = (w) => { let x = rand(), a = 0; for (let k = 0; k < w.length; k++) { a += w[k]; if (x < a) return k + 1; } return 1; };
function fail(msg, code, retry) { const e = new Error(msg); e.code = code; e.retry = !!retry; return e; }

function seed() {
  rnd = 7;
  const t = ymd(), db = { cfg: { ...DEFAULT_CFG, APP_URL: '', MASA_LINK_PIC_HARI: '7' }, versi: nowIso(), departemen: [], dokumen: [], putaran: [], sesi: [], monitoring: [], foto: [], aktivitas: [] };
  DEPTS.forEach(([id, nama, f], i) => db.departemen.push({ dept_id: id, nama, factory: f, grup: '', pic_nama: 'PIC ' + nama, pic_wa: '', aktif: 'YA', urutan: i + 1 }));
  const add = (id, no, judul, jenis, rev) => db.dokumen.push({ doc_key: id + '|' + no, dept_id: id, no_dokumen: no, judul, jenis, revisi: String(rev || 0), status: 'AKTIF', bagian: '', link: '' });
  ['D01', 'D12', 'D28'].forEach((id) => SEC.split(';').forEach((r) => { const [no, j] = r.split('|'); add(id, no, j, no.startsWith('FORM') ? 'Form' : no.startsWith('KRT') ? 'Kartu' : 'Buku Laporan'); }));
  ['D02', 'D13', 'D29'].forEach((id) => QC.split(';').forEach((r, i) => { const [j, rev] = r.split('|'); add(id, 'FORM/ASI/QC/' + (i < 32 ? 2025 : 2026) + '/' + String(i + 1).padStart(3, '0'), j, j.startsWith('Kartu') ? 'Kartu' : j.startsWith('Berita') ? 'Berita Acara' : 'Form', rev); }));
  db.departemen.forEach((d, i) => {
    if (['D01', 'D12', 'D28', 'D02', 'D13', 'D29'].includes(d.dept_id)) return;
    const n = 6 + ((i * 5) % 11), kode = d.nama.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase();
    for (let k = 1; k <= n; k++) add(d.dept_id, 'FORM/ASI/' + kode + '/2026/' + String(k).padStart(3, '0'), 'Formulir contoh ' + d.nama + ' ' + k, JENIS[k % 6], k % 4 === 0 ? 1 : 0);
  });
  db.putaran.push({ putaran_id: 'P006', nomor: 6, mulai: addDays(t, -50), selesai: addDays(t, -19), status: 'SELESAI' });
  db.putaran.push({ putaran_id: 'P007', nomor: 7, mulai: addDays(t, -18), selesai: '', status: 'BERJALAN' });
  const belum = ['D02', 'D14', 'D29', 'D06', 'D10', 'D13', 'D16', 'D19', 'D23', 'D26', 'D27', 'D31', 'D34', 'D37', 'D39'];
  const gen = (put, dStart, span, w, skip) => {
    const ids = db.departemen.map((d) => d.dept_id).filter((id) => !skip.includes(id));
    ids.forEach((id, i) => {
      const tgl = addDays(dStart, Math.floor((i / ids.length) * span)), sid = uid();
      const rows = db.dokumen.filter((x) => x.dept_id === id).map((x) => {
        const k = pick(w);
        return { mon_id: uid(), no_dokumen: x.no_dokumen, kategori: k, tindak_lanjut: statusFor(k) === 'TEMUAN' ? 'Tarik dokumen lama, ganti format terbaru dari DC' : '', target_selesai: statusFor(k) === 'TEMUAN' ? addDays(tgl, 7) : '' };
      });
      saveSesi(db, { sesi_id: sid, tanggal: tgl, dept_id: id, pic_mode: 'DI_HP', pic_nama: 'PIC ' + id }, rows, USER, tgl + 'T10:00:00+07:00', put);
      const s = db.sesi.find((x) => x.sesi_id === sid);
      Object.assign(s, { ttd_dc_file_id: 'demo', approval_status: i % 9 === 4 && put === 'P007' ? 'MENUNGGU' : 'DISETUJUI', ttd_pic_file_id: 'demo' });
    });
  };
  gen('P006', addDays(t, -50), 31, [0.86, 0.04, 0.06, 0.025, 0.005, 0.01], []);
  gen('P007', addDays(t, -18), 17, [0.9, 0.03, 0.04, 0.015, 0.005, 0.01], belum);
  return db;
}
function load() {
  try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s); } catch (e) { /* data rusak: buat ulang */ }
  const db = seed(); store(db); return db;
}
function store(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* penuh */ } }
export function resetDemo() { localStorage.removeItem(KEY); }
export const demoOffline = () => localStorage.getItem('gemba_demo_offline') === '1';

function saveSesi(db, s, rows, u, now, putId) {
  const docs = {};
  db.dokumen.filter((d) => d.dept_id === s.dept_id).forEach((d) => { docs[d.no_dokumen] = d; });
  const clean = rows.map((r) => {
    const k = Number(r.kategori), st = statusFor(k, db.cfg), d = docs[r.no_dokumen] || {};
    if (!(k >= 1 && k <= 6)) throw fail('Kategori harus 1–6', 'VALIDATION');
    if (st === 'TEMUAN' && !String(r.tindak_lanjut || '').trim()) throw fail('Tindak lanjut wajib diisi untuk temuan ' + r.no_dokumen, 'VALIDATION');
    return { mon_id: r.mon_id, no_dokumen: r.no_dokumen, doc_key: s.dept_id + '|' + r.no_dokumen, judul: d.judul || r.judul || '', revisi: d.revisi ?? r.revisi ?? '', jenis: d.jenis || r.jenis || '',
      kategori: k, status: st, keterangan: r.keterangan || '', tindak_lanjut: st === 'TEMUAN' ? r.tindak_lanjut : '', target_selesai: r.target_selesai || '', pic_tindak_lanjut: r.pic_tindak_lanjut || '' };
  });
  const old = db.sesi.find((x) => x.sesi_id === s.sesi_id);
  const put = old ? old.putaran_id : putId || db.putaran.find((p) => p.status === 'BERJALAN').putaran_id;
  const base = { sesi_id: s.sesi_id, putaran_id: put, tanggal: s.tanggal, minggu_iso: isoWeek(s.tanggal), dept_id: s.dept_id, diubah_oleh: u.email, diubah_pada: now };
  clean.forEach((c) => {
    const o = db.monitoring.find((m) => m.mon_id === c.mon_id);
    if (o) Object.assign(o, c, base, { versi: (o.versi || 1) + 1 });
    else db.monitoring.push(Object.assign({}, c, base, { ditutup_pada: '', ditutup_oleh_mon_id: '', jumlah_foto: 0, dibuat_oleh: u.email, dibuat_pada: now, dihapus_pada: '', versi: 1 }));
  });
  let closed = 0;
  clean.filter((c) => c.status === 'OK').forEach((ok) => db.monitoring.forEach((m) => {
    if (m.doc_key === ok.doc_key && m.status === 'TEMUAN' && !m.ditutup_pada && !m.dihapus_pada && m.mon_id !== ok.mon_id && m.tanggal <= s.tanggal) {
      Object.assign(m, { ditutup_pada: s.tanggal, ditutup_oleh_mon_id: ok.mon_id, diubah_pada: now }); closed++;
    }
  }));
  const ses = old || { sesi_id: s.sesi_id, dibuat_pada: now, approval_status: 'MENUNGGU', inspektor_email: u.email, inspektor_nama: u.nama };
  const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }; let n = 0, tm = 0;
  db.monitoring.filter((m) => m.sesi_id === s.sesi_id && !m.dihapus_pada).forEach((m) => { n++; c[m.kategori]++; if (m.status === 'TEMUAN') tm++; });
  const kp = kepatuhan(c, db.cfg);
  Object.assign(ses, base, { pic_mode: s.pic_mode || ses.pic_mode || 'DI_HP', pic_nama: s.pic_nama || ses.pic_nama || '', pic_jabatan: s.pic_jabatan || ses.pic_jabatan || '', pic_wa: s.pic_wa || ses.pic_wa || '',
    jumlah_dicek: n, k1: c[1], k2: c[2], k3: c[3], k4: c[4], k5: c[5], k6: c[6], jumlah_temuan: tm, kepatuhan: kp == null ? '' : Math.round(kp * 100) / 100, dihapus_pada: '' });
  if (!old) db.sesi.push(ses);
  return { sesi: ses, baru: clean.length, temuan_ditutup: closed };
}

export async function handle(b) {
  await sleep(200 + Math.random() * 350);
  if (demoOffline()) throw fail('Tidak ada sinyal (simulasi mode demo)', 'NET', true);
  const db = load(), now = nowIso(), a = b.action, ok = (o) => Object.assign({ ok: true, server_time: now }, o);
  if (a === 'ping') return ok({ app: 'GEMBA DOCS (demo)' });
  if (a === 'auth.login') return ok({ user: USER, sessionToken: 'd'.repeat(64), kedaluwarsa: addDays(ymd(), 30) });
  if (a === 'auth.logout') return ok({ keluar: true });
  if (a.startsWith('pic.') && a !== 'pic.link') return ok(picPublic(db, b, now));
  if (b.sessionToken !== 'd'.repeat(64)) throw fail('Silakan login terlebih dahulu', 'AUTH');
  if (a === 'auth.me') return ok({ user: USER });
  if (a === 'data.pull') {
    const since = b.since || '', ch = (r) => !since || String(r.diubah_pada || r.dibuat_pada || '') > since;
    return ok({ user: USER, config: db.cfg, departemen: db.departemen, dokumen: !since || b.dokumen_versi !== db.versi ? db.dokumen : null, dokumen_versi: db.versi,
      putaran: db.putaran, sesi: db.sesi.filter(ch), monitoring: db.monitoring.filter(ch), foto: db.foto.filter((f) => !since || f.diunggah_pada > since), aktivitas: [], laporan_catatan: [], sumber: [], unmatched: 0 });
  }
  if (a === 'sesi.save') {
    const s = b.sesi || {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.tanggal || '')) throw fail('Tanggal tidak valid', 'VALIDATION');
    const r = saveSesi(db, s, b.rows || [], USER, now); store(db); return ok(r);
  }
  if (a === 'file.upload') {
    const ses = db.sesi.find((x) => x.sesi_id === b.sesi_id);
    if (!ses) throw fail('Sesi belum tersimpan di server', 'NOT_READY', true);
    if (b.jenis === 'FOTO') {
      if (db.foto.some((f) => f.foto_id === b.foto_id)) return ok({ duplikat: true });
      const m = db.monitoring.find((x) => x.mon_id === b.mon_id);
      if (!m) throw fail('Data monitoring belum tersimpan', 'NOT_READY', true);
      const f = { foto_id: b.foto_id, mon_id: b.mon_id, sesi_id: ses.sesi_id, dept_id: ses.dept_id, file_id: 'demo', url: '', ukuran_kb: Math.round((b.data || '').length * 0.75 / 1024), diunggah_oleh: USER.email, diunggah_pada: now, dihapus_pada: '' };
      db.foto.push(f); m.jumlah_foto = (m.jumlah_foto || 0) + 1; m.diubah_pada = now; store(db); return ok({ foto: f });
    }
    if (b.jenis === 'TTD_DC') ses.ttd_dc_file_id = 'demo';
    if (b.jenis === 'TTD_PIC') Object.assign(ses, { ttd_pic_file_id: 'demo', pic_nama: b.pic_nama, pic_jabatan: b.pic_jabatan || '', approval_status: 'DISETUJUI', approval_pada: now });
    ses.diubah_pada = now; store(db); return ok({ sesi: ses });
  }
  if (a === 'pic.link') {
    const ses = db.sesi.find((x) => x.sesi_id === b.sesi_id);
    if (!ses) throw fail('Sesi belum tersimpan di server', 'NOT_READY', true);
    const token = uid() + uid(), exp = addDays(ymd(), 7) + 'T23:59:00+07:00', d = db.departemen.find((x) => x.dept_id === ses.dept_id);
    const url = String(b.app_url || '').replace(/#.*$/, '') + '#/pic/' + token;
    const wa = String(b.pic_wa || '').replace(/\D/g, '').replace(/^0/, '62');
    const pesan = 'Yth. ' + b.pic_nama + ',\nMohon persetujuan hasil Gemba Dokumen ' + d.nama + ' tanggal ' + ses.tanggal + ' (' + ses.jumlah_dicek + ' dokumen dicek, ' + ses.jumlah_temuan + ' temuan).\n' + url + '\nLink berlaku s/d ' + exp.slice(0, 10) + '.\n– Document Control';
    Object.assign(ses, { pic_mode: 'LINK', pic_nama: b.pic_nama, pic_wa: wa, approval_status: 'MENUNGGU', link_kedaluwarsa: exp, diubah_pada: now });
    (db.links = db.links || {})[token] = ses.sesi_id; store(db);
    return ok({ token, url, kedaluwarsa: exp, pesan, wa_url: wa ? 'https://wa.me/' + wa + '?text=' + encodeURIComponent(pesan) : '' });
  }
  throw fail('Fitur ini belum tersedia di mode demo', 'NOT_IMPLEMENTED');
}

/* Halaman PIC di mode demo (tanpa login, memakai token link). */
function picPublic(db, b, now) {
  const sid = (db.links || {})[b.token], s = sid && db.sesi.find((x) => x.sesi_id === sid);
  if (!s) throw fail('Link tidak ditemukan', 'NOT_FOUND');
  if (s.approval_status === 'DISETUJUI') throw fail('Hasil Gemba ini sudah disetujui. Terima kasih.', 'USED');
  if (b.action === 'pic.get') {
    const d = db.departemen.find((x) => x.dept_id === s.dept_id), mons = db.monitoring.filter((m) => m.sesi_id === sid && !m.dihapus_pada);
    return { sesi: { ...s, dept_nama: d.nama, k: [s.k1, s.k2, s.k3, s.k4, s.k5, s.k6] }, kategori: db.cfg.NAMA_KATEGORI.split('|'),
      dokumen: mons.map((m) => ({ ...m, foto: db.foto.filter((f) => f.mon_id === m.mon_id).map((f) => f.foto_id) })) };
  }
  if (b.action === 'pic.thumb') {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" fill="#CBD5E1"/><text x="80" y="86" font-size="14" text-anchor="middle" fill="#334155" font-family="sans-serif">Foto contoh</text></svg>';
    return { mime: 'image/svg+xml', data: btoa(svg) };
  }
  if (b.action === 'pic.approve') {
    if (b.setuju !== true) throw fail('Centang pernyataan persetujuan terlebih dahulu', 'VALIDATION');
    if (!String(b.pic_nama || '').trim()) throw fail('Nama lengkap wajib diisi', 'VALIDATION');
    Object.assign(s, { pic_nama: b.pic_nama, pic_jabatan: b.pic_jabatan || '', ttd_pic_file_id: 'demo', approval_status: 'DISETUJUI', approval_pada: now, diubah_pada: now });
    store(db); return { approval_status: 'DISETUJUI' };
  }
  if (b.action === 'pic.object') {
    if (!String(b.catatan || '').trim()) throw fail('Tuliskan alasan keberatan', 'VALIDATION');
    Object.assign(s, { approval_status: 'KEBERATAN', keberatan_catatan: b.catatan, diubah_pada: now });
    store(db); return { approval_status: 'KEBERATAN' };
  }
  throw fail('Aksi tidak dikenal', 'BAD_REQUEST');
}
