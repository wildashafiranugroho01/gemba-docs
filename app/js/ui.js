/* Komponen tampilan bersama: ikon, toast, bottom sheet, konfirmasi, chip status sinkron. */
import { esc } from './util.js';

const sv = (d, w = 22) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const IC = {
  home: (w) => sv('<path d="M3 11 12 4l9 7v9H3z"/><path d="M9 20v-6h6v6"/>', w),
  list: (w) => sv('<path d="M4 6h16M4 12h16M4 18h10"/>', w),
  plus: (w) => sv('<path d="M12 5v14M5 12h14"/>', w),
  chart: (w) => sv('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', w),
  dots: (w) => sv('<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>', w),
  back: (w) => sv('<path d="m15 5-7 7 7 7"/>', w),
  search: (w) => sv('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', w),
  cam: (w) => sv('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', w),
  x: (w) => sv('<path d="M6 6l12 12M18 6 6 18"/>', w),
  check: (w) => sv('<path d="m5 12 5 5 9-10"/>', w),
  share: (w) => sv('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/>', w),
  doc: (w) => sv('<path d="M9 3h6v3H9z"/><path d="M7 5H5v16h14V5h-2"/><path d="m9 14 2 2 4-4"/>', w),
  report: (w) => sv('<path d="M6 3h9l4 4v14H6z"/><path d="M9 13h6M9 17h6M9 9h3"/>', w),
  cal: (w) => sv('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', w),
  sign: (w) => sv('<path d="M3 17c3-6 5-8 6-6s-3 7 0 7 4-7 7-7 1 5 4 5"/><path d="M3 21h18"/>', w),
  clock: (w) => sv('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>', w),
  chev: (w) => sv('<path d="m9 6 6 6-6 6"/>', w),
  logo: (w) => sv('<path d="M9 3h6v3H9z"/><path d="M7 5H5v16h14V5h-2"/><path d="m9 14 2 2 4-4"/>', w).replace('stroke="currentColor"', 'stroke="#fff"'),
};
export const logo = (size = 32) => `<span class="logo" style="width:${size}px;height:${size}px">${IC.logo(Math.round(size * 0.56))}</span>`;

let toastEl = null, toastT = null;
export function toast(msg, opts = {}) {
  toastEl?.remove(); clearTimeout(toastT);
  toastEl = document.createElement('div');
  toastEl.className = 'toast' + (opts.bad ? ' bad' : '');
  toastEl.setAttribute('role', 'status');
  toastEl.innerHTML = `<span>${esc(msg)}</span>` + (opts.action ? `<button type="button">${esc(opts.action)}</button>` : '');
  if (opts.action) toastEl.querySelector('button').onclick = () => { toastEl.remove(); opts.onAction && opts.onAction(); };
  document.body.appendChild(toastEl);
  toastT = setTimeout(() => toastEl && toastEl.remove(), opts.ms || (opts.action ? 6000 : 3200));
}

/** Bottom sheet di HP / dialog di layar lebar. Mengembalikan elemen isi; close() menutup. */
export function sheet(html, { onClose, label = 'Dialog' } = {}) {
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="grab"></div>${html}</div>`;
  const close = () => { scrim.remove(); document.removeEventListener('keydown', key); onClose && onClose(); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  scrim.addEventListener('click', (e) => { if (e.target === scrim) close(); });
  document.addEventListener('keydown', key);
  document.body.appendChild(scrim);
  const box = scrim.querySelector('.sheet');
  box.close = close;
  setTimeout(() => (box.querySelector('[autofocus]') || box.querySelector('button, input, a'))?.focus(), 30);
  return box;
}
export function confirmBox(title, body, { ok = 'Ya', danger = false } = {}) {
  return new Promise((res) => {
    const b = sheet(`<h2 class="h2" style="font-size:18px">${esc(title)}</h2><p class="muted" style="margin:8px 0 16px">${esc(body)}</p>
      <div class="row"><button class="btn grow" data-v="0">Batal</button><button class="btn grow ${danger ? 'danger' : 'primary'}" data-v="1">${esc(ok)}</button></div>`, { onClose: () => res(false), label: title });
    b.querySelectorAll('[data-v]').forEach((x) => { x.onclick = () => { const v = x.dataset.v === '1'; b.close(); res(v); }; });
  });
}

/** Chip status sinkron: hijau (semua terkirim), kuning (ada antrean / offline), merah (ada yang gagal). */
export function syncChip(Q, lastPull) {
  let cls = 'ok', txt = 'Tersinkron' + (lastPull ? ' ' + new Date(lastPull).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '');
  if (Q.failed) { cls = 'err'; txt = Q.failed + ' gagal kirim'; }
  else if (Q.authNeeded) { cls = 'err'; txt = 'Perlu login ulang'; }
  else if (!Q.online && Q.pending) { cls = 'wait'; txt = 'Offline · ' + Q.pending + ' antre'; }
  else if (!Q.online) { cls = 'wait'; txt = 'Offline'; }
  else if (Q.pending) { cls = 'wait'; txt = (Q.running ? 'Mengirim… ' : '') + Q.pending + ' antre'; }
  else if (Q.running) { cls = 'wait'; txt = 'Menyinkronkan…'; }
  return `<button type="button" class="sync ${cls}" data-sync aria-label="Status sinkron: ${esc(txt)}"><span class="d"></span>${esc(txt)}</button>`;
}
export const skeleton = (n = 3) => Array.from({ length: n }, () => '<div class="card"><div class="skl" style="width:40%"></div><div class="skl" style="width:85%;height:16px"></div><div class="skl" style="width:60%"></div></div>').join('');
