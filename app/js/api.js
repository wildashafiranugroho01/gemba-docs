/* Komunikasi dengan backend Apps Script. Satu pintu: call(action, data).
 * Kesalahan selalu berbentuk Error dengan .code (NET, AUTH, BUSY, VALIDATION, …) dan .retry (boleh dicoba ulang). */
import { CONFIG } from './config.js';

const KEY = 'gemba_login';
export const isDemo = () => !CONFIG.API_URL;
export function getLogin() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
export function setLogin(v) { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch (e) { /* mode privat */ } }

function fail(msg, code, retry) { const e = new Error(msg); e.code = code; e.retry = !!retry; return e; }

export async function call(action, data = {}, { timeout = 45000 } = {}) {
  const body = Object.assign({ action }, data);
  const lg = getLogin();
  if (lg && lg.sessionToken && !body.sessionToken && !body.idToken && !body.devToken) body.sessionToken = lg.sessionToken;
  if (isDemo()) { const demo = await import('./demo.js'); return demo.handle(body); }
  if (navigator.onLine === false) throw fail('Tidak ada sinyal internet', 'NET', true);
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), timeout);
  let res;
  try {
    // text/plain menghindari "preflight" CORS yang tidak didukung Apps Script.
    res = await fetch(CONFIG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal, redirect: 'follow' });
  } catch (e) {
    throw fail(e.name === 'AbortError' ? 'Waktu habis: sinyal lemah atau server lambat' : 'Tidak dapat menghubungi server', 'NET', true);
  } finally { clearTimeout(t); }
  if (!res.ok) throw fail('Server merespons HTTP ' + res.status, 'NET', true);
  let j;
  try { j = await res.json(); } catch (e) { throw fail('Respons server tidak terbaca (periksa URL /exec dan akses "Anyone")', 'NET', true); }
  if (!j.ok) throw fail(j.error || 'Permintaan ditolak server', j.code || 'ERROR', j.retry);
  return j;
}
