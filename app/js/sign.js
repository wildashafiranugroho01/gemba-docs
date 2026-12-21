/* Tanda tangan layar penuh. Bekerja di HP (tegak/miring), tablet, dan mouse.
 * Goresan disimpan sebagai titik relatif sehingga tidak hilang saat HP diputar.
 * Hasil: gambar PNG (latar putih, dipotong rapi) untuk diunggah ke Google Drive. */
import { esc } from './util.js';

export function openSignature({ title = 'Tanda tangan', subtitle = '' } = {}) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'signfs';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', title);
    el.innerHTML = `<div class="sig-head">
        <div class="sig-t"><div style="font-weight:700">${esc(title)}</div><div class="xs muted">${esc(subtitle)}${window.innerHeight > window.innerWidth ? ' · Miringkan HP agar area lebih lebar' : ''}</div></div>
        <div class="sig-b"><button class="btn" data-a="batal">Batal</button><span class="grow"></span><button class="btn" data-a="ulang">Ulangi</button><button class="btn primary" data-a="simpan">Simpan</button></div>
      </div>
      <div class="pad"><canvas aria-label="Area tanda tangan"></canvas><div class="line"></div><div class="hint">Tanda tangan di atas garis</div></div>`;
    document.body.appendChild(el);
    document.body.classList.add('signing');
    const cv = el.querySelector('canvas'), ctx = cv.getContext('2d');
    const strokes = []; let cur = null;
    const size = () => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3);
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); redraw();
    };
    const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    function drawStroke(s) {
      const r = cv.getBoundingClientRect(), W = r.width, H = r.height, m = Math.min(W, H);
      ctx.lineWidth = Math.max(2, m / 140); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0F172A';
      ctx.beginPath();
      s.forEach(([x, y], i) => {
        if (i === 0) { ctx.moveTo(x * W, y * H); return; }
        const [px, py] = s[i - 1];
        ctx.quadraticCurveTo(px * W, py * H, ((px + x) / 2) * W, ((py + y) / 2) * H);
      });
      if (s.length === 1) ctx.lineTo(s[0][0] * W + 0.1, s[0][1] * H);
      ctx.stroke();
    }
    function redraw() { const r = cv.getBoundingClientRect(); ctx.clearRect(0, 0, r.width, r.height); strokes.forEach(drawStroke); }
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); cur = [pt(e)]; strokes.push(cur); redraw(); });
    cv.addEventListener('pointermove', (e) => { if (!cur) return; e.preventDefault(); cur.push(pt(e)); redraw(); });
    const end = () => { cur = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    const ro = new ResizeObserver(size); ro.observe(cv);
    const finish = (val) => { ro.disconnect(); el.remove(); document.body.classList.remove('signing'); resolve(val); };
    el.querySelector('[data-a=batal]').onclick = () => finish(null);
    el.querySelector('[data-a=ulang]').onclick = () => { strokes.length = 0; redraw(); };
    el.querySelector('[data-a=simpan]').onclick = async () => {
      if (!strokes.some((s) => s.length > 2)) { el.querySelector('.hint').textContent = 'Tanda tangan masih kosong'; return; }
      finish(await exportPng(strokes, cv.getBoundingClientRect()));
    };
  });
}

/** Gambar ulang goresan di kanvas putih, potong ke area tanda tangan, lebar maks 900 px. */
function exportPng(strokes, rect) {
  const W = rect.width, H = rect.height;
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  strokes.flat().forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
  const pad = 16, bw = (x1 - x0) * W + pad * 2, bh = (y1 - y0) * H + pad * 2, k = Math.min(1, 900 / bw) * 2;
  const c = document.createElement('canvas'); c.width = Math.max(60, Math.round(bw * k)); c.height = Math.max(40, Math.round(bh * k));
  const g = c.getContext('2d');
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, c.width, c.height);
  g.setTransform(k, 0, 0, k, (pad - x0 * W) * k, (pad - y0 * H) * k);
  g.lineWidth = Math.max(2, Math.min(W, H) / 140); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0F172A';
  strokes.forEach((s) => {
    g.beginPath();
    s.forEach(([x, y], i) => { if (i === 0) g.moveTo(x * W, y * H); else { const [px, py] = s[i - 1]; g.quadraticCurveTo(px * W, py * H, ((px + x) / 2) * W, ((py + y) / 2) * H); } });
    g.stroke();
  });
  return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
}
