# GEMBA DOCS – Aplikasi (PWA) v3.0.0

Aplikasi monitoring penggunaan dokumen terkendali untuk tim Document Control PT. Adira Semesta Industry.
Bisa dipasang di HP (Android & iPhone) seperti aplikasi biasa, tetap berjalan saat sinyal hilang, dan
memperbarui dirinya sendiri setiap ada rilis baru.

Modul yang sudah jadi di versi ini: **Login, Beranda, Input Monitoring (Sesi Gemba), Persetujuan PIC via link,
Lainnya (antrean kirim, tema, pasang, versi)**. Modul Data Monitoring, Dashboard, Rekap & Laporan,
Analisis Kuartal, Approval, dan History menyusul (halamannya sudah ada sebagai penanda).

---

## 1. Coba dulu dalam mode demo (±5 menit, tanpa backend)

Selama `API_URL` di `js/config.js` kosong, aplikasi berjalan dengan data contoh yang tersimpan di HP itu saja.

1. Buat akun GitHub (gratis) bila belum ada, lalu buat repository baru, mis. `gemba-docs` (Public).
2. Unggah **seluruh isi folder `app/`** (bukan foldernya) ke repository: *Add file › Upload files*.
3. *Settings › Pages › Build and deployment*: Source **Deploy from a branch**, Branch **main** / **(root)** › Save.
4. Tunggu 1–2 menit. Alamat aplikasi: `https://NAMA-AKUN.github.io/gemba-docs/`.
5. Buka di HP → *Masuk mode demo*. Untuk menguji sinyal hilang: *Lainnya › Simulasikan tanpa sinyal*.

## 2. Menghubungkan ke Google Sheets (data nyata)

Lakukan setelah backend (Code.gs + spreadsheet) terpasang sesuai tab PANDUAN di file database.

1. **Login Google (gratis):** console.cloud.google.com › project baru › *APIs & Services › OAuth consent screen*
   (External) › *Credentials › Create credentials › OAuth client ID › Web application*.
   *Authorized JavaScript origins*: `https://NAMA-AKUN.github.io` (tanpa garis miring di akhir).
2. Isi `js/config.js`:
   - `API_URL`: URL Web App Apps Script yang berakhiran `/exec`
   - `OAUTH_CLIENT_ID`: Client ID dari langkah 1
3. Di spreadsheet, tab CONFIG: isi `OAUTH_CLIENT_ID` (sama) dan `APP_URL` = alamat aplikasi.
4. Naikkan `VERSION` di `sw.js` (lihat bagian 3), unggah ulang file yang berubah.

Sebelum langkah 1 selesai, DC bisa masuk memakai **token uji** (CONFIG › TOKEN_UJI) dari halaman login.
Kosongkan TOKEN_UJI sebelum dipakai nyata.

## 3. Merilis perubahan (update otomatis ke semua HP)

1. Ubah file yang perlu.
2. **Naikkan `VERSION` di `sw.js`** (mis. `3.0.0` → `3.0.1`). Ini wajib; tanpa ini HP tidak tahu ada versi baru.
3. Unggah file yang berubah ke GitHub.

Setiap HP memeriksa versi baru saat aplikasi dibuka dan tiap 30 menit. Versi baru dipasang otomatis bila
pengguna tidak sedang mengetik/menandatangani; bila sedang, muncul banner "Versi baru siap" dan pengguna
memilih kapan. Draf, foto, dan antrean ada di penyimpanan HP sehingga tidak hilang saat pembaruan.
Perubahan backend (Code.gs) tidak perlu rilis aplikasi: cukup *Manage deployments › Edit › New version*.

## 4. Catatan iPhone

- Pasang dari **Safari** (*Bagikan › Tambahkan ke Layar Utama*). Aplikasi menampilkan panduan ini otomatis.
- iOS tidak mengirim data di latar belakang: antrean terkirim saat aplikasi terbuka dan ada sinyal.
  Jumlah antrean selalu terlihat di chip status kanan atas.
- Link persetujuan PIC dibuka PIC di Safari biasa, tanpa login dan tanpa perlu memasang aplikasi.

## 5. Untuk tim IT – arsitektur singkat

| Lapisan | File | Keterangan |
|---|---|---|
| Kerangka & router | `js/app.js` | Hash router (`#/beranda`, `#/gemba/D02`, `#/pic/<token>`), navigasi, status sinkron |
| Tampilan | `js/views/*.js` | Satu file per modul; masing-masing `export render(el, ctx)` |
| Data lokal | `js/db.js` | IndexedDB: salinan data server, draf, blob foto/TTD, antrean (outbox) |
| Sinkron | `js/sync.js` | Outbox berurutan, coba ulang bertahap 5 dtk–5 mnt, item ditolak ditandai "gagal" |
| Server | `js/api.js` | Satu pintu `call(action, data)` → POST text/plain ke Apps Script |
| Aturan bisnis | `js/calc.js` | Status temuan, rumus kepatuhan, warna; sama dengan Code.gs |
| Offline & update | `sw.js`, `js/update.js` | Cache file aplikasi berversi; pemasangan versi baru di saat aman |
| Demo | `js/demo.js` | Tiruan backend di browser (aktif bila `API_URL` kosong) |

Prinsip yang sebaiknya dipertahankan di sistem permanen:
- **ID dibuat di perangkat** (`sesi_id`, `mon_id`, `foto_id`) → simpan ulang aman, tidak ada data ganda.
- **Server menghitung ulang** status & kepatuhan; nilai dari HP tidak dipercaya begitu saja.
- **Satu dokumen dihitung sekali** per periode: pengecekan terakhirnya.
- **Hapus = tandai** (`dihapus_pada`), file bukti dipindah ke sampah Drive; jejak audit di HISTORY.
- Login: Google ID token diverifikasi server → kunci sesi 30 hari (hash di tab SESI_LOGIN, bisa dicabut).

Tanpa build step dan tanpa framework: cukup editor teks dan browser.
