/* Halaman login DC. Google Sign-In → server memberi "kunci sesi" 30 hari (tidak perlu login tiap jam). */
import { CONFIG } from '../config.js';
import { call, setLogin, isDemo } from '../api.js';
import * as db from '../db.js';
import { S, pull } from '../store.js';
import { kick, Q } from '../sync.js';
import { logo, toast } from '../ui.js';
import { esc, perangkat } from '../util.js';

export async function render(el, { app }) {
  el.innerHTML = `<div class="page" style="max-width:440px;min-height:100dvh;display:flex;flex-direction:column;justify-content:center;gap:18px">
    <div class="brand">${logo(48)}<div><b style="font-size:20px">GEMBA DOCS</b><small>Document Control · PT. Adira Semesta Industry</small></div></div>
    <div class="card stack">
      <div><h1 style="margin:0;font-size:20px">Masuk</h1><div class="small muted">Khusus tim Document Control. PIC departemen tidak perlu login.</div></div>
      <div id="lg-main"></div>
      <div id="lg-msg" class="small" role="alert"></div>
    </div>
    <div class="xs muted" style="text-align:center">Data tersimpan di HP selama offline, lalu dikirim ke Google Sheets perusahaan.</div>
  </div>`;
  const main = el.querySelector('#lg-main'), msg = el.querySelector('#lg-msg');
  const go = async (cred) => {
    msg.innerHTML = '<span class="row"><span class="spin"></span> Memeriksa akun…</span>';
    try {
      const j = await call('auth.login', { ...cred, perangkat: perangkat() });
      const prev = await db.kvGet('lastEmail');
      if (prev && prev !== j.user.email) await db.clearServerCopy();
      await db.kvSet('lastEmail', j.user.email);
      setLogin({ sessionToken: j.sessionToken, user: j.user, exp: j.kedaluwarsa });
      S.user = j.user;
      Q.authNeeded = false; Q.lastError = '';
      app.startSync();
      msg.innerHTML = '<span class="row"><span class="spin"></span> Mengambil data dokumen…</span>';
      try { await pull({ full: true }); } catch (e) { toast('Data belum bisa diambil: ' + e.message + '. Akan dicoba lagi otomatis.'); }
      kick(true);
      app.go('beranda');
    } catch (e) {
      msg.innerHTML = `<div class="note">${esc(e.message)}</div>`;
    }
  };
  if (isDemo()) {
    main.innerHTML = `<div class="note info" style="margin-bottom:12px">Mode demo: aplikasi belum dihubungkan ke server. Semua data adalah contoh dan hanya tersimpan di HP ini.</div>
      <button class="btn primary big" id="lg-demo">Masuk mode demo</button>`;
    main.querySelector('#lg-demo').onclick = () => go({});
    return;
  }
  main.innerHTML = (CONFIG.OAUTH_CLIENT_ID ? '<div id="gbtn" style="min-height:44px;display:flex;justify-content:center"></div>' : '<div class="note">Login Google belum diatur (OAUTH_CLIENT_ID di js/config.js masih kosong).</div>') +
    `<details style="margin-top:12px"><summary class="small muted" style="cursor:pointer;min-height:32px">Masuk dengan token uji</summary>
      <label class="lb" for="lg-tk">Token uji (CONFIG › TOKEN_UJI)</label><input class="in" id="lg-tk" type="password" autocomplete="off">
      <button class="btn" style="margin-top:8px;width:100%" id="lg-tkb">Masuk</button></details>`;
  main.querySelector('#lg-tkb').onclick = () => { const v = main.querySelector('#lg-tk').value.trim(); if (v) go({ devToken: v }); };
  if (CONFIG.OAUTH_CLIENT_ID) {
    try {
      await loadGis();
      const box = main.querySelector('#gbtn');
      google.accounts.id.initialize({ client_id: CONFIG.OAUTH_CLIENT_ID, callback: (r) => go({ idToken: r.credential }), ux_mode: 'popup', auto_select: false, itp_support: true });
      google.accounts.id.renderButton(box, { theme: document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'id', width: Math.min(360, box.clientWidth || 320) });
    } catch (e) { msg.innerHTML = `<div class="note">${esc(e.message)}</div>`; }
  }
}
function loadGis() {
  return new Promise((res, rej) => {
    if (window.google && google.accounts && google.accounts.id) return res();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error('Login Google tidak bisa dimuat. Periksa sinyal lalu coba lagi.'));
    document.head.appendChild(s);
  });
}
/** Dipanggil saat kunci sesi berakhir: data & antrean tetap di HP, cukup login lagi. */
export function relogin() {
  setLogin(null); S.user = null;
  if (location.hash === '#/login') window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/login';
}
