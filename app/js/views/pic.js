/* Halaman persetujuan PIC (#/pic/<token>). Dibuka dari link WhatsApp, TANPA login.
 * Token sekali pakai & berbatas waktu diperiksa server. Butuh sinyal saat membuka & menyetujui. */
import { call } from '../api.js';
import { IC, logo, sheet, toast } from '../ui.js';
import { openSignature } from '../sign.js';
import { esc, fmtTgl, pct, blobToB64 } from '../util.js';
import { warna } from '../calc.js';

export async function render(el, { parts }) {
  const token = parts[1] || '';
  let sig = null, sigUrl = '';
  const shell = (inner) => `<div class="page" style="max-width:560px">
    <div class="topbar"><div class="brand grow">${logo(30)}<div><b>GEMBA DOCS</b><small>Document Control</small></div></div><span class="xs muted">Tanpa login</span></div>${inner}</div>`;
  const msg = (title, body, ok) => { el.innerHTML = shell(`<div class="card empty" style="margin-top:24px"><div style="color:${ok ? 'var(--ok)' : 'var(--muted)'};margin-bottom:8px">${ok ? IC.check(36) : IC.doc(36)}</div><b>${esc(title)}</b>${esc(body)}</div>`); };
  async function load() {
    el.innerHTML = shell('<div class="card row" style="margin-top:16px"><span class="spin"></span>Memuat hasil Gemba…</div>');
    let j;
    try { j = await call('pic.get', { token }); }
    catch (e) {
      if (e.code === 'USED') return msg('Sudah disetujui', 'Hasil Gemba ini sudah disetujui. Terima kasih.', true);
      if (e.code === 'EXPIRED') return msg('Link kedaluwarsa', 'Minta tim Document Control mengirim link baru.');
      if (e.code === 'NOT_FOUND' || e.code === 'VALIDATION') return msg('Link tidak berlaku', 'Link tidak ditemukan atau sudah diganti. Minta tim DC mengirim link terbaru.');
      el.innerHTML = shell(`<div class="card empty" style="margin-top:24px"><b>Tidak dapat memuat</b>${esc(e.message)}. Pastikan ada sinyal internet.<div style="margin-top:12px"><button class="btn" id="rt">Coba lagi</button></div></div>`);
      el.querySelector('#rt').onclick = load; return;
    }
    draw(j);
  }
  function draw(j) {
    const s = j.sesi, k = j.kategori, tm = j.dokumen.filter((d) => d.status === 'TEMUAN'), lain = j.dokumen.filter((d) => d.status !== 'TEMUAN');
    el.innerHTML = shell(`
      <div style="margin:14px 2px 0"><div class="xs" style="font-weight:700;color:var(--primary);letter-spacing:.04em">PERMINTAAN PERSETUJUAN</div>
        <h1 style="margin:4px 0 0;font-size:22px">Hasil Gemba ${esc(s.dept_nama)}</h1>
        <div class="small muted">${fmtTgl(s.tanggal, true)} · diperiksa oleh ${esc(s.inspektor_nama || 'tim DC')}</div></div>
      ${s.approval_status === 'KEBERATAN' ? `<div class="note" style="margin-top:12px">Anda sudah mengajukan keberatan: “${esc(s.keberatan_catatan)}”. Anda tetap bisa menyetujui bila sudah sepakat.</div>` : ''}
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:14px">
        <div class="card"><div class="num" style="font-size:20px;font-weight:700">${s.jumlah_dicek}</div><div class="xs muted">Dokumen dicek</div></div>
        <div class="card"><div class="num" style="font-size:20px;font-weight:700;color:${tm.length ? 'var(--bad)' : 'inherit'}">${tm.length}</div><div class="xs muted">Temuan</div></div>
        <div class="card"><div class="num" style="font-size:20px;font-weight:700" ><span class="chip ${warna(s.kepatuhan === '' ? null : Number(s.kepatuhan))}" style="font-size:15px;padding:2px 8px">${pct(s.kepatuhan === '' ? null : s.kepatuhan)}</span></div><div class="xs muted" style="margin-top:4px">Kepatuhan</div></div>
      </div>
      ${tm.length ? `<section class="card" style="margin-top:12px"><h2>Temuan yang perlu ditindaklanjuti</h2>${tm.map((d) => `<div style="padding:12px 0;border-top:1px solid var(--border);margin-top:10px">
        <div class="mono no">${esc(d.no_dokumen)}</div><div style="font-weight:600">${esc(d.judul)}</div>
        <div class="xs" style="color:var(--bad);font-weight:600">${esc(k[d.kategori - 1] || '')}</div>
        <div class="small" style="margin-top:4px"><b>Tindak lanjut:</b> ${esc(d.tindak_lanjut)}${d.target_selesai ? ' · target ' + fmtTgl(d.target_selesai) : ''}${d.pic_tindak_lanjut ? ' · ' + esc(d.pic_tindak_lanjut) : ''}</div>
        ${d.keterangan ? `<div class="xs muted">${esc(d.keterangan)}</div>` : ''}
        ${d.foto.length ? `<div class="photos" style="margin-top:8px">${d.foto.map((f) => `<div class="ph" data-foto="${esc(f)}"><span class="spin" style="margin:auto;position:absolute;inset:0"></span></div>`).join('')}</div>` : ''}</div>`).join('')}</section>` : ''}
      ${lain.length ? `<details class="card" style="margin-top:12px"><summary style="cursor:pointer;font-weight:600;min-height:28px">Lihat ${lain.length} dokumen lainnya</summary>${lain.map((d) => `<div class="row" style="padding:8px 0;border-top:1px solid var(--border)"><div class="grow"><div class="mono no">${esc(d.no_dokumen)}</div><div class="small">${esc(d.judul)}</div></div><span class="chip ${d.kategori === 1 ? 'hijau' : 'abu'}">${esc(k[d.kategori - 1] || '')}</span></div>`).join('')}</details>` : ''}
      <section class="card" style="margin-top:12px">
        <label class="lb" for="pn" style="margin-top:0">Nama lengkap</label><input class="in" id="pn" value="${esc(s.pic_nama || '')}" autocomplete="name">
        <label class="lb" for="pj">Jabatan</label><input class="in" id="pj" value="${esc(s.pic_jabatan || '')}">
        <div class="lb">Tanda tangan</div><button class="sigbox" id="sg">${sigUrl ? `<img src="${sigUrl}" alt="Tanda tangan">` : IC.sign() + '&nbsp; Ketuk untuk tanda tangan'}</button>
        <label class="row small" style="margin-top:12px;align-items:flex-start;gap:10px"><input type="checkbox" id="ok" style="width:22px;height:22px;margin:0;accent-color:var(--primary);flex:none">Saya menyetujui hasil pengecekan dan rencana tindak lanjut di atas.</label>
        <div id="pmsg" role="alert" class="small" style="margin-top:8px"></div>
      </section>
      <div class="stack" style="margin:12px 0 24px"><button class="btn primary big" id="ap">Setujui &amp; Tanda Tangan</button><button class="btn" id="ob">Ajukan keberatan ke DC</button>
      <div class="xs muted" style="text-align:center">Link sekali pakai · berlaku s/d ${fmtTgl(s.link_kedaluwarsa)}</div></div>`);
    el.querySelectorAll('[data-foto]').forEach(async (ph) => {
      try { const t = await call('pic.thumb', { token, foto_id: ph.dataset.foto }); ph.innerHTML = `<img src="data:${t.mime};base64,${t.data}" alt="Foto bukti">`; }
      catch (e) { ph.innerHTML = '<span class="xs muted" style="margin:auto;padding:6px;text-align:center">Foto tidak termuat</span>'; ph.style.display = 'flex'; }
    });
    el.querySelector('#sg').onclick = async () => {
      const b = await openSignature({ title: 'Tanda tangan ' + (el.querySelector('#pn').value || 'PIC'), subtitle: 'Hasil Gemba ' + s.dept_nama });
      if (b) { sig = b; if (sigUrl) URL.revokeObjectURL(sigUrl); sigUrl = URL.createObjectURL(b); el.querySelector('#sg').innerHTML = `<img src="${sigUrl}" alt="Tanda tangan">`; }
    };
    const pm = el.querySelector('#pmsg');
    el.querySelector('#ap').onclick = async (e) => {
      const nama = el.querySelector('#pn').value.trim(), jab = el.querySelector('#pj').value.trim();
      if (!nama) return (pm.innerHTML = '<div class="note">Nama lengkap wajib diisi.</div>');
      if (!sig) return (pm.innerHTML = '<div class="note">Tanda tangan belum dibuat.</div>');
      if (!el.querySelector('#ok').checked) return (pm.innerHTML = '<div class="note">Centang pernyataan persetujuan terlebih dahulu.</div>');
      e.target.disabled = true; e.target.textContent = 'Mengirim…'; pm.innerHTML = '';
      try {
        await call('pic.approve', { token, pic_nama: nama, pic_jabatan: jab, setuju: true, mime: 'image/png', data: await blobToB64(sig) });
        msg('Terima kasih, ' + nama, 'Persetujuan hasil Gemba ' + s.dept_nama + ' sudah tercatat. Halaman ini boleh ditutup.', true);
      } catch (er) {
        e.target.disabled = false; e.target.textContent = 'Setujui & Tanda Tangan';
        pm.innerHTML = `<div class="note">${esc(er.message)}${er.code === 'NET' ? ' — pastikan ada sinyal, lalu ketuk lagi.' : ''}</div>`;
      }
    };
    el.querySelector('#ob').onclick = () => {
      const b = sheet(`<h2 class="h2" style="font-size:18px">Ajukan keberatan</h2><p class="small muted">Jelaskan bagian yang tidak sesuai. Tim DC akan menindaklanjuti.</p>
        <textarea class="in" id="cat" rows="4" autofocus></textarea><div id="cm" class="small" style="margin-top:8px"></div><button class="btn primary big" style="margin-top:12px">Kirim keberatan</button>`, { label: 'Ajukan keberatan' });
      b.querySelector('button.primary').onclick = async (ev) => {
        const v = b.querySelector('#cat').value.trim();
        if (!v) return (b.querySelector('#cm').innerHTML = '<div class="note">Tuliskan alasan keberatan.</div>');
        ev.target.disabled = true;
        try { await call('pic.object', { token, catatan: v }); b.close(); toast('Keberatan terkirim ke DC'); load(); }
        catch (er) { ev.target.disabled = false; b.querySelector('#cm').innerHTML = `<div class="note">${esc(er.message)}</div>`; }
      };
    };
  }
  await load();
  return () => { if (sigUrl) URL.revokeObjectURL(sigUrl); };
}
