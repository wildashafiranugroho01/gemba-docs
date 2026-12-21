/* Modul yang dibangun di langkah berikutnya Tahap 3. Menjelaskan isi yang akan datang. */
import { IC } from '../ui.js';
const INFO = {
  data: ['Data Monitoring', IC.list, ['Filter tanggal, departemen, status, kategori', 'Edit & hapus (dengan konfirmasi dan jejak audit)', 'Unduh CSV/Excel', 'Foto & tanda tangan tiap sesi']],
  dashboard: ['Dashboard', IC.chart, ['KPI: indeks kepatuhan, cakupan, temuan terbuka, closed rate', 'Tren per putaran / minggu / kuartal / tahun', 'Perbandingan Factory A/F/K', 'Peringkat 39 departemen yang bisa diurutkan']],
  rekap: ['Rekap & Laporan', IC.report, ['Laporan Mingguan format Week 51', 'Laporan Kuartal & Tahunan', 'Unduh Excel / PDF, salin untuk email', 'Log aktivitas DC otomatis dari sinkron master']],
  kuartal: ['Analisis Kuartal', IC.cal, ['QoQ dan YTD', 'Perbandingan periode setara untuk kuartal berjalan', 'Closed rate temuan per kuartal']],
  approval: ['Approval', IC.sign, ['Sesi menunggu persetujuan PIC & keberatan', 'Kirim ulang / buat link baru', 'Tutup Putaran Gemba']],
  history: ['History', IC.clock, ['Jejak audit semua perubahan', 'Filter per pengguna, aksi, departemen']],
};
export async function render(el, { route, app }) {
  const [t, ic, pts] = INFO[route] || ['Modul', IC.doc, []];
  el.innerHTML = `<div class="page"><div class="topbar"><h1 class="grow">${t}</h1><span data-sync-slot></span></div>
    <div class="card empty" style="margin-top:12px"><div style="color:var(--primary);margin-bottom:8px">${ic(36)}</div><b>Dibangun di langkah berikutnya</b>Modul ini menyusul setelah modul Sesi Gemba disetujui. Isinya:
    <ul style="text-align:left;max-width:360px;margin:12px auto 0;color:var(--text-2)">${pts.map((p) => `<li>${p}</li>`).join('')}</ul>
    <a class="btn primary" style="margin-top:16px" href="#/gemba">Mulai Sesi Gemba</a></div></div>`;
  app.paint();
}
