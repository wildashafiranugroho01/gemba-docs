/* PEMBARUAN OTOMATIS aplikasi yang sudah terpasang.
 * 1) Saat dibuka & setiap 30 menit, browser memeriksa sw.js di server.
 * 2) Versi baru diunduh diam-diam. 3) Dipasang otomatis bila aman (tidak sedang mengetik/menandatangani);
 *    bila tidak aman, tampil banner "Versi baru siap" dan dipasang saat pengguna selesai.
 * Draf, foto, dan antrean ada di IndexedDB sehingga tidak hilang saat aplikasi dimuat ulang. */
let reg = null, waiting = false, busyFn = () => false, notify = () => {};
export const setBusy = (fn) => { busyFn = fn; };
export const updateWaiting = () => waiting;

export async function initUpdate(onAvailable) {
  notify = onAvailable || notify;
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  try { reg = await navigator.serviceWorker.register('./sw.js'); } catch (e) { return; }
  const check = () => reg.update().catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  setInterval(check, 30 * 60 * 1000);
  const ready = () => { waiting = true; if (!tryApply()) notify(); };
  const track = (w) => w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ready(); });
  if (reg.waiting && navigator.serviceWorker.controller) ready();
  reg.addEventListener('updatefound', () => track(reg.installing));
  // Muat ulang hanya bila ini pergantian versi (bukan pemasangan pertama kali).
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
}
/** Pasang versi yang menunggu. force=true dari tombol "Perbarui sekarang". */
export function tryApply(force = false) {
  if (!waiting || !reg || !reg.waiting) return false;
  if (!force && busyFn()) return false;
  reg.waiting.postMessage('SKIP_WAITING');
  return true;
}
export async function checkNow() { if (reg) { try { await reg.update(); } catch (e) { /* offline */ } } return waiting; }
export function swVersion() {
  const c = navigator.serviceWorker && navigator.serviceWorker.controller;
  if (!c) return Promise.resolve(null);
  return new Promise((res) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = (e) => res(e.data);
    c.postMessage({ type: 'VERSION' }, [ch.port2]);
    setTimeout(() => res(null), 1500);
  });
}
