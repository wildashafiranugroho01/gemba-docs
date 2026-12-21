/* Menu Lainnya: modul lain, antrean kirim, tampilan, pasang aplikasi, versi & pembaruan, mode demo, keluar. */
import * as db from '../db.js';
import { S, pull } from '../store.js';
import { Q, retry, discard, kick } from '../sync.js';
import { call, setLogin, isDemo } from '../api.js';
import { checkNow, swVersion, tryApply, updateWaiting } from '../update.js';
import { IC, sheet, toast, confirmBox } from '../ui.js';
import { esc, isIOS, isStandalone } from '../util.js';

export async function render(el, { app }) {
  const draw = async () => {
    const box = (await db.all('outbox')).sort((a, b) => a.id - b.id), ver = (await swVersion()) || '3.0.0 (belum terpasang)';
    const tema = localStorage.getItem('gemba_tema') || 'auto';
    const mods = [['data', 'Data Monitoring', IC.list], ['dashboard', 'Dashboard', IC.chart], ['rekap', 'Rekap & Laporan', IC.report], ['kuartal', 'Analisis Kuartal', IC.cal], ['approval', 'Approval', IC.sign], ['history', 'History', IC.clock]];
    el.innerHTML = `<div class="page">
      <div class="topbar"><h1 class="grow">Lainnya</h1><span data-sync-slot></span></div>
      <div class="card row" style="margin-top:8px"><span class="li av" style="padding:0;width:44px;height:44px;border-radius:99px">${esc(((S.user || {}).nama || '?').slice(0, 1))}</span><div class="grow"><div style="font-weight:700">${esc((S.user || {}).nama || '')}</div><div class="xs muted">${esc((S.user || {}).email || '')} · ${esc((S.user || {}).peran || '')}</div></div></div>
      <div class="sec-h m-only"><h2>Menu</h2></div>
      <div class="card tight list m-only">${mods.map(([k, t, ic]) => `<a class="li" href="#/${k}">${ic(20)}<span class="grow">${t}</span>${k === 'approval' && app.approvalCount ? `<span class="badge">${app.approvalCount}</span>` : ''}<span class="muted">${IC.chev(18)}</span></a>`).join('')}</div>
      <div class="sec-h"><h2>Antrean kirim</h2><span class="small muted">${box.length ? box.length + ' item' : 'kosong'}</span></div>
      ${box.length ? `<div class="card tight list">${box.map((i) => `<div class="li"><div class="grow"><div class="small" style="font-weight:600">${esc(i.label || i.action || i.kind)}</div><div class="xs ${i.status === 'gagal' ? '' : 'muted'}" style="${i.status === 'gagal' ? 'color:var(--bad)' : ''}">${i.status === 'gagal' ? 'Ditolak: ' + esc(i.error) : i.tries ? 'Dicoba ' + i.tries + '× · ' + esc(i.error) : 'Menunggu dikirim'}</div></div>
        ${i.status === 'gagal' ? `<button class="btn sm" data-retry="${i.id}">Coba lagi</button><button class="iconbtn" data-del="${i.id}" aria-label="Hapus dari antrean" style="color:var(--bad)">${IC.x(18)}</button>` : ''}</div>`).join('')}
        <div class="li"><button class="btn sm grow" data-kick>Kirim sekarang</button></div></div>`
        : '<div class="card empty" style="padding:16px"><b>Semua data sudah terkirim</b>Sesi, foto, dan tanda tangan yang menunggu sinyal akan tampil di sini.</div>'}
      <div class="sec-h"><h2>Tampilan</h2></div>
      <div class="card"><div class="seg" role="radiogroup" aria-label="Tema">${[['auto', 'Ikuti HP'], ['light', 'Terang'], ['dark', 'Gelap']].map(([k, t]) => `<button data-tema="${k}" class="${tema === k ? 'on' : ''}" role="radio" aria-checked="${tema === k}">${t}</button>`).join('')}</div></div>
      <div class="sec-h"><h2>Aplikasi</h2></div>
      <div class="card tight list">
        <div class="li"><div class="grow"><div style="font-weight:600">Pasang di HP</div><div class="xs muted">${isStandalone() ? 'Sudah terpasang sebagai aplikasi' : 'Ikon di layar utama, layar penuh, bisa offline'}</div></div>${isStandalone() ? '<span class="chip hijau">Terpasang</span>' : '<button class="btn sm" data-install>Pasang</button>'}</div>
        <div class="li"><div class="grow"><div style="font-weight:600">Versi ${esc(ver)}</div><div class="xs muted">${updateWaiting() ? 'Versi baru siap dipasang' : 'Pembaruan diperiksa otomatis setiap aplikasi dibuka'}</div></div><button class="btn sm" data-upd>${updateWaiting() ? 'Perbarui' : 'Periksa'}</button></div>
        <div class="li"><div class="grow"><div style="font-weight:600">Ambil ulang semua data</div><div class="xs muted">Bila data di HP terasa tidak sesuai dengan Sheet</div></div><button class="btn sm" data-full>Ambil</button></div>
      </div>
      ${isDemo() ? `<div class="sec-h"><h2>Mode demo</h2></div><div class="card tight list">
        <label class="li" style="cursor:pointer"><div class="grow"><div style="font-weight:600">Simulasikan tanpa sinyal</div><div class="xs muted">Uji antrean: kiriman ditahan sampai dimatikan lagi</div></div><input type="checkbox" data-off ${localStorage.getItem('gemba_demo_offline') === '1' ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--primary)"></label>
        <div class="li"><div class="grow"><div style="font-weight:600">Reset data demo</div><div class="xs muted">Mengembalikan data contoh ke awal</div></div><button class="btn sm danger" data-reset>Reset</button></div></div>` : ''}
      <div style="margin:20px 0"><button class="btn danger" style="width:100%" data-logout>Keluar</button></div>
    </div>`;
    el.querySelectorAll('[data-retry]').forEach((b) => { b.onclick = async () => { await retry(+b.dataset.retry); draw(); }; });
    el.querySelectorAll('[data-del]').forEach((b) => { b.onclick = async () => { if (await confirmBox('Hapus dari antrean?', 'Data ini tidak akan dikirim ke server dan akan hilang dari HP.', { ok: 'Hapus', danger: true })) { await discard(+b.dataset.del); draw(); } }; });
    el.querySelector('[data-kick]')?.addEventListener('click', () => { kick(true); toast('Mengirim antrean…'); setTimeout(draw, 1500); });
    el.querySelectorAll('[data-tema]').forEach((b) => { b.onclick = () => { localStorage.setItem('gemba_tema', b.dataset.tema); const dark = b.dataset.tema === 'dark' || (b.dataset.tema === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.dataset.theme = dark ? 'dark' : 'light'; draw(); }; });
    el.querySelector('[data-install]')?.addEventListener('click', async () => { if (app.installPrompt) { app.installPrompt.prompt(); app.installPrompt = null; } else showInstallGuide(); });
    el.querySelector('[data-upd]').onclick = async () => { if (updateWaiting()) { tryApply(true); return; } toast('Memeriksa pembaruan…'); const w = await checkNow(); setTimeout(() => { toast(updateWaiting() || w ? 'Versi baru ditemukan, sedang dipasang' : 'Sudah versi terbaru'); draw(); }, 2500); };
    el.querySelector('[data-full]').onclick = async (e) => { e.target.disabled = true; try { await pull({ full: true }); toast('Data diperbarui'); } catch (er) { toast(er.message, { bad: true }); } e.target.disabled = false; };
    el.querySelector('[data-off]')?.addEventListener('change', (e) => { localStorage.setItem('gemba_demo_offline', e.target.checked ? '1' : '0'); Q.online = !e.target.checked; if (!e.target.checked) kick(true); app.paint(); });
    el.querySelector('[data-reset]')?.addEventListener('click', async () => {
      if (!(await confirmBox('Reset data demo?', 'Data contoh, draf, dan antrean di HP ini dikembalikan ke awal.', { ok: 'Reset', danger: true }))) return;
      (await import('../demo.js')).resetDemo();
      for (const n of ['outbox', 'draft', 'blob']) await db.putMany(n, [], true);
      await db.clearServerCopy(); await db.kvSet('picLinks', []);
      await pull({ full: true }); location.hash = '#/beranda';
    });
    el.querySelector('[data-logout]').onclick = async () => {
      const n = (await db.all('outbox')).length;
      if (!(await confirmBox('Keluar dari GEMBA DOCS?', n ? 'Masih ada ' + n + ' data belum terkirim. Data tetap tersimpan di HP dan dikirim setelah Anda login lagi.' : 'Anda perlu login lagi untuk memakai aplikasi.', { ok: 'Keluar', danger: true }))) return;
      try { await call('auth.logout', {}); } catch (e) { /* offline: kunci sesi tetap dicabut saat berakhir */ }
      setLogin(null); S.user = null; location.hash = '#/login';
    };
    app.paint();
  };
  await draw();
}

/** Panduan pasang di iPhone (iOS tidak punya tombol instal otomatis). */
export function showInstallGuide() {
  const ios = isIOS();
  const step = (n, t, s) => `<li class="row" style="align-items:flex-start;gap:14px;padding:14px;border:1px solid var(--border);border-radius:14px"><span class="chip biru" style="width:28px;height:28px;justify-content:center;padding:0">${n}</span><div><div style="font-weight:600">${t}</div><div class="small muted">${s}</div></div></li>`;
  const b = sheet(`<div class="row">${'<span class="logo" style="width:52px;height:52px;border-radius:13px">' + IC.logo(28) + '</span>'}<div><h2 class="h2" style="font-size:20px">Pasang di ${ios ? 'iPhone' : 'HP'}</h2><div class="small muted">Supaya bisa offline dan terbuka layar penuh</div></div></div>
    <ol style="list-style:none;margin:18px 0 0;padding:0;display:flex;flex-direction:column;gap:10px">
    ${ios ? step(1, 'Pastikan dibuka di Safari', 'Bukan dari dalam WhatsApp atau Chrome. Bila perlu, salin alamat lalu tempel di Safari.') + step(2, 'Ketuk tombol Bagikan ' + IC.share(18), 'Ada di bilah bawah Safari (atau di atas, pada iPad).') + step(3, 'Pilih “Tambahkan ke Layar Utama”', 'Geser daftar ke bawah bila belum terlihat, lalu ketuk Tambah.')
      : step(1, 'Buka menu browser (⋮)', 'Di Chrome, ketuk titik tiga di kanan atas.') + step(2, 'Pilih “Instal aplikasi” atau “Tambahkan ke layar utama”', 'Lalu ketuk Instal.')}</ol>
    <div class="note good" style="margin-top:14px">Setelah terpasang, buka dari ikon GEMBA DOCS. Pembaruan terpasang otomatis; draf dan foto yang belum terkirim tidak hilang.</div>
    <button class="btn primary big" style="margin-top:16px">Mengerti</button>`, { label: 'Panduan pasang aplikasi' });
  b.querySelector('button.primary').onclick = () => b.close();
}
