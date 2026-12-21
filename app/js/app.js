/* GEMBA DOCS – titik masuk aplikasi: kerangka layar, navigasi, router, status sinkron & pembaruan. */
import { $, $$, esc, isIOS, isStandalone } from './util.js';
import * as db from './db.js';
import { S, init, on } from './store.js';
import { Q, startSync, kick, refresh } from './sync.js';
import { initUpdate, setBusy, tryApply } from './update.js';
import { IC, logo, syncChip, toast, sheet } from './ui.js';
import { isDemo } from './api.js';

const NAV = [
  ['beranda', 'Beranda', IC.home], ['gemba', 'Input Monitoring', IC.plus], ['data', 'Data Monitoring', IC.list],
  ['dashboard', 'Dashboard', IC.chart], ['rekap', 'Rekap & Laporan', IC.report], ['kuartal', 'Analisis Kuartal', IC.cal],
  ['approval', 'Approval', IC.sign], ['history', 'History', IC.clock],
];
const VIEWS = {
  login: './views/login.js', beranda: './views/beranda.js', gemba: './views/gemba.js', lainnya: './views/lainnya.js', pic: './views/pic.js',
  data: './views/segera.js', dashboard: './views/segera.js', rekap: './views/segera.js', kuartal: './views/segera.js', approval: './views/segera.js', history: './views/segera.js',
};
export const app = { route: '', parts: [], approvalCount: 0, installPrompt: null, go: (p) => { location.hash = '#/' + p; } };
let cleanup = null, seq = 0, syncStarted = false, shellBuilt = false;

const parse = () => { const p = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent); return p.length ? p : ['beranda']; };

function buildShell() {
  if (shellBuilt) return;
  shellBuilt = true;
  $('#app').innerHTML = `<div class="shell">
    <nav class="side" aria-label="Menu utama">
      <div class="brand" style="padding:0 8px 18px">${logo(32)}<div><b>GEMBA DOCS</b><small>Document Control</small></div></div>
      ${NAV.map(([k, t, ic]) => `<a href="#/${k}" data-nav="${k}">${ic(20)}<span>${t}</span>${k === 'approval' ? '<span class="badge hidden" data-badge="appr"></span>' : ''}</a>`).join('')}
      <a href="#/lainnya" data-nav="lainnya">${IC.dots(20)}<span>Lainnya</span></a>
      <div style="margin-top:auto;padding:12px 8px 0" data-sync-slot></div>
    </nav>
    <main class="main"><div id="view"></div></main>
  </div>
  <nav class="bnav" aria-label="Menu bawah">
    <a href="#/beranda" data-bnav="beranda">${IC.home()}<span>Beranda</span></a>
    <a href="#/data" data-bnav="data">${IC.list()}<span>Data</span></a>
    <a href="#/gemba" data-bnav="gemba" class="fab" aria-label="Mulai Sesi Gemba"><span class="ic">${IC.plus(24)}</span><span>Gemba</span></a>
    <a href="#/dashboard" data-bnav="dashboard">${IC.chart()}<span>Dashboard</span></a>
    <a href="#/lainnya" data-bnav="lainnya">${IC.dots()}<span>Lainnya</span><span class="dot hidden" data-badge="more"></span></a>
  </nav>`;
}
function updateNav() {
  const r = app.route, more = ['rekap', 'kuartal', 'approval', 'history', 'lainnya'].includes(r);
  $$('[data-nav]').forEach((a) => { a.classList.toggle('on', a.dataset.nav === r); a.toggleAttribute('aria-current', a.dataset.nav === r); });
  $$('[data-bnav]').forEach((a) => a.classList.toggle('on', a.dataset.bnav === r || (more && a.dataset.bnav === 'lainnya')));
  const n = app.approvalCount + Q.failed;
  $$('[data-badge="appr"]').forEach((b) => { b.textContent = app.approvalCount; b.classList.toggle('hidden', !app.approvalCount); });
  $$('[data-badge="more"]').forEach((b) => { b.textContent = n; b.classList.toggle('hidden', !n); });
}
export function paintSync() {
  $$('[data-sync-slot]').forEach((s) => { s.innerHTML = syncChip(Q, S.lastPull); });
  updateNav();
}

async function render() {
  const parts = parse();
  let r = parts[0];
  if (!VIEWS[r]) r = 'beranda';
  if (r !== 'pic' && !S.user) r = 'login';
  if (r === 'login' && S.user) { app.go('beranda'); return; }
  app.route = r; app.parts = parts;
  const my = ++seq;
  if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  buildShell();
  const bare = r === 'login' || r === 'pic', session = r === 'gemba' && parts.length > 1;
  document.body.classList.toggle('bare', bare);
  document.body.classList.toggle('no-bnav', bare || session);
  updateNav();
  const view = $('#view');
  view.innerHTML = '';
  try {
    const mod = await import(VIEWS[r]);
    if (my !== seq) return;
    cleanup = (await mod.render(view, { parts, route: r, app })) || null;
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="page"><div class="card empty"><b>Halaman gagal dimuat</b>${esc(e.message)}<div style="margin-top:12px"><button class="btn" onclick="location.reload()">Muat ulang</button></div></div></div>`;
  }
  paintSync();
  if (!session) window.scrollTo(0, 0);
  tryApply();
  if (r !== 'pic' && r !== 'login') maybeInstallGuide();
}

/* ---------- status sinkron, login ulang, link PIC ---------- */
function syncSheet() {
  const b = sheet(`<h2 class="h2" style="font-size:18px">Status sinkron</h2>
    <div class="stack" style="margin-top:12px">
      <div class="row"><span class="grow">Koneksi</span><b>${Q.online ? 'Online' : 'Offline'}</b></div>
      <div class="row"><span class="grow">Menunggu dikirim</span><b class="num">${Q.pending - Q.failed}</b></div>
      <div class="row"><span class="grow">Gagal (perlu dicek)</span><b class="num" style="color:${Q.failed ? 'var(--bad)' : 'inherit'}">${Q.failed}</b></div>
      <div class="row"><span class="grow">Data terakhir diambil</span><b>${S.lastPull ? new Date(S.lastPull).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '–'}</b></div>
      ${Q.lastError ? `<div class="note">${esc(Q.lastError)}</div>` : ''}
      ${isIOS() ? '<div class="note info">Di iPhone, data hanya terkirim saat aplikasi terbuka. Biarkan aplikasi terbuka sebentar saat ada sinyal.</div>' : ''}
      <div class="row"><a class="btn grow" href="#/lainnya" data-close>Lihat antrean</a><button class="btn primary grow" data-now>Kirim sekarang</button></div>
    </div>`, { label: 'Status sinkron' });
  b.querySelector('[data-now]').onclick = () => { kick(true); b.close(); toast('Mengirim antrean…'); };
  b.querySelector('[data-close]').onclick = () => b.close();
}
async function shareLink(l) {
  try {
    if (navigator.share) await navigator.share({ title: 'Persetujuan Gemba', text: l.pesan });
    else if (l.wa_url) window.open(l.wa_url, '_blank', 'noopener');
    else { await navigator.clipboard.writeText(l.pesan); toast('Pesan & link disalin'); }
    const links = (await db.kvGet('picLinks')) || [];
    const x = links.find((y) => y.url === l.url); if (x) { x.dibagikan = true; await db.kvSet('picLinks', links); }
  } catch (e) { /* dibatalkan pengguna */ }
}
app.shareLink = shareLink;
app.paint = paintSync;
app.syncSheet = syncSheet;
app.startSync = () => { if (!syncStarted) { syncStarted = true; startSync(); } };

function showUpdateBanner() {
  if ($('.banner[data-upd]')) return;
  const b = document.createElement('div');
  b.className = 'banner'; b.dataset.upd = '1'; b.setAttribute('role', 'status');
  b.innerHTML = `<div class="grow small"><b>Versi baru siap dipasang.</b><br><span class="muted">Draf & antrean tetap aman.</span></div><button class="btn sm primary">Perbarui</button><button class="iconbtn" aria-label="Nanti">${IC.x(18)}</button>`;
  b.querySelector('.primary').onclick = () => { if (!tryApply(true)) location.reload(); };
  b.querySelector('.iconbtn').onclick = () => b.remove();
  document.body.appendChild(b);
}
async function maybeInstallGuide() {
  if (!isIOS() || isStandalone()) return;
  try { if (localStorage.getItem('gemba_ios_guide')) return; localStorage.setItem('gemba_ios_guide', '1'); } catch (e) { return; }
  const { showInstallGuide } = await import('./views/lainnya.js');
  showInstallGuide();
}
async function countApprovals() {
  const s = await db.all('sesi');
  app.approvalCount = s.filter((x) => !x.dihapus_pada && (x.approval_status === 'MENUNGGU' || x.approval_status === 'KEBERATAN')).length;
  updateNav();
}

async function boot() {
  await db.open();
  db.persist();
  await init();
  // Bar tombol bawah disembunyikan hanya saat keyboard HP benar-benar terbuka (layar terlihat menyusut).
  if (window.visualViewport) {
    const kb = () => document.body.classList.toggle('focus-input', window.innerHeight - window.visualViewport.height > 150);
    window.visualViewport.addEventListener('resize', kb);
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-sync]')) syncSheet(); });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); app.installPrompt = e; });
  setBusy(() => { const a = document.activeElement; return document.body.classList.contains('signing') || !!(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== 'checkbox'); });
  initUpdate(showUpdateBanner);
  on((what, data) => {
    if (what === 'sync' || what === 'pull') paintSync();
    if (what === 'data') { paintSync(); countApprovals(); }
    if (what === 'auth') { paintSync(); toast('Login berakhir. Data tetap aman di HP.', { action: 'Login', onAction: () => { import('./views/login.js').then((m) => m.relogin()); }, ms: 10000 }); }
    if (what === 'gagal') toast('Ada data yang ditolak server. Cek di Lainnya › Antrean kirim.', { bad: true, action: 'Lihat', onAction: () => app.go('lainnya') });
    if (what === 'picLink' && data) toast('Link persetujuan ' + data.dept + ' siap', { action: 'Bagikan', onAction: () => shareLink(data), ms: 12000 });
  });
  window.addEventListener('hashchange', render);
  if (S.user) app.startSync();
  await countApprovals();
  render();
  if (isDemo()) document.documentElement.dataset.demo = '1';
}
boot().catch((e) => { $('#app').innerHTML = `<div style="padding:24px;font-family:system-ui">GEMBA DOCS gagal dimulai: ${esc(e.message)}. Pastikan browser tidak dalam mode privat, lalu muat ulang.</div>`; });
export { refresh };
