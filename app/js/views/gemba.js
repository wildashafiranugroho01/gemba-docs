/* INPUT MONITORING – Sesi Gemba.
 *  #/gemba            pilih departemen
 *  #/gemba/D02        sesi: kartu per dokumen, input cepat 1–6, foto, tindak lanjut (draf otomatis di HP)
 *  #/gemba/D02/selesai ringkasan, tanda tangan DC & PIC (di HP / link), kirim ke antrean
 * Draf disimpan di IndexedDB setiap ada perubahan, jadi aman bila HP terkunci, aplikasi tertutup, atau update. */
import * as db from '../db.js';
import { S, on, deptMap, putaranAktif, aktifDept, aktifDoc } from '../store.js';
import { enqueue } from '../sync.js';
import { KAT_PENDEK, katNames, isTemuanKat, isExcluded, statusFor, kepatuhan, warna, latestPerDoc } from '../calc.js';
import { IC, toast, sheet, confirmBox, skeleton } from '../ui.js';
import { openSignature } from '../sign.js';
import { compressImage } from '../image.js';
import { $, esc, uid, ymd, nowIso, fmtTgl, pct, debounce } from '../util.js';

export async function render(el, ctx) {
  const id = ctx.parts[1], step = ctx.parts[2];
  if (!id) return pilih(el, ctx);
  if (step === 'selesai') return selesai(el, ctx, id);
  return sesi(el, ctx, id);
}

const newDraft = (deptId) => ({ dept_id: deptId, sesi_id: uid(), tanggal: ymd(), items: {}, pic: { mode: 'DI_HP', nama: '', jabatan: '', wa: '' }, ttdDc: null, ttdPic: null, dibuat: nowIso() });
const saveDraft = (d) => { d.diubah = nowIso(); return db.put('draft', d); };
const hasContent = (d) => d && (Object.keys(d.items).length || d.ttdDc || d.ttdPic);
const katLabel = (k) => k + ' · ' + KAT_PENDEK[k - 1];
const katSub = (k) => (isTemuanKat(k, S.cfg) ? 'Temuan' : isExcluded(k, S.cfg) ? 'Dikecualikan' : '');

/* ================= PILIH DEPARTEMEN ================= */
async function pilih(el, { app }) {
  let q = '', f = 'belum';
  const draw = async () => {
    const [deps, docs, sesis, drafts] = await Promise.all([deptMap(), db.all('dokumen'), db.all('sesi'), db.all('draft')]);
    const P = await putaranAktif();
    const act = Object.values(deps).filter(aktifDept).sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
    if (!act.length) { el.querySelector('#pl-list').innerHTML = '<div class="card row" style="margin-top:14px"><span class="spin"></span>Mengambil daftar departemen…</div>' + skeleton(2); app.paint(); return; }
    const nDoc = {}; docs.filter(aktifDoc).forEach((d) => { nDoc[d.dept_id] = (nDoc[d.dept_id] || 0) + 1; });
    const visited = new Set(sesis.filter((s) => P && s.putaran_id === P.putaran_id && !s.dihapus_pada && Number(s.jumlah_dicek) > 0).map((s) => s.dept_id));
    const last = {}; sesis.forEach((s) => { if (!s.dihapus_pada && (!last[s.dept_id] || s.tanggal > last[s.dept_id])) last[s.dept_id] = s.tanggal; });
    const dr = {}; drafts.forEach((d) => { if (hasContent(d)) dr[d.dept_id] = d; });
    const list = act.filter((d) => (!q || d.nama.toLowerCase().includes(q)) && (f === 'semua' || (f === 'belum' ? !visited.has(d.dept_id) : visited.has(d.dept_id))));
    const groups = [['A', 'Factory A'], ['F', 'Factory F'], ['K', 'Factory K'], ['-', 'Umum / lintas factory']];
    const cnt = { belum: act.filter((d) => !visited.has(d.dept_id)).length, sudah: visited.size, semua: act.length };
    el.querySelector('#pl-list').innerHTML = list.length ? groups.map(([g, t]) => {
      const rows = list.filter((d) => (/^[AFK]$/.test(d.factory) ? d.factory : '-') === g);
      if (!rows.length) return '';
      return `<div class="sec-h"><h2>${t}</h2><span class="small muted">${rows.length}</span></div><div class="card tight list">${rows.map((d) => {
        const chip = dr[d.dept_id] ? `<span class="chip biru">Draf ${Object.keys(dr[d.dept_id].items).length}</span>` : visited.has(d.dept_id) ? `<span class="chip hijau">Sudah P${P.nomor}</span>` : '';
        return `<a class="li" href="#/gemba/${d.dept_id}"><div class="grow"><div style="font-weight:600">${esc(d.nama)}</div><div class="xs muted">${nDoc[d.dept_id] || 0} dokumen aktif · ${last[d.dept_id] ? 'terakhir ' + fmtTgl(last[d.dept_id]) : 'belum pernah dicek'}</div></div>${chip}<span class="muted">${IC.chev(18)}</span></a>`;
      }).join('')}</div>`;
    }).join('') : `<div class="card empty" style="margin-top:14px"><b>Tidak ada departemen</b>${q ? 'Tidak ada yang cocok dengan pencarian.' : f === 'belum' ? 'Semua departemen sudah dikunjungi di putaran ini.' : 'Belum ada.'}</div>`;
    el.querySelectorAll('[data-f]').forEach((b) => { b.classList.toggle('on', b.dataset.f === f); b.textContent = { belum: 'Belum', sudah: 'Sudah', semua: 'Semua' }[b.dataset.f] + ' (' + cnt[b.dataset.f] + ')'; });
    app.paint();
  };
  el.innerHTML = `<div class="page">
    <div class="topbar"><div class="grow"><h1>Input Monitoring</h1><div class="sub">Pilih departemen untuk memulai Sesi Gemba</div></div><span data-sync-slot></span></div>
    <label class="in row" style="margin-top:8px;color:var(--muted)">${IC.search(18)}<input id="pl-q" placeholder="Cari departemen" style="border:0;outline:0;background:transparent;flex:1;font-size:16px;min-width:0" aria-label="Cari departemen"></label>
    <div class="seg" role="tablist" style="margin-top:10px"><button data-f="belum"></button><button data-f="sudah"></button><button data-f="semua"></button></div>
    <div id="pl-list">${skeleton(2)}</div></div>`;
  el.querySelector('#pl-q').oninput = debounce((e) => { q = e.target.value.trim().toLowerCase(); draw(); }, 150);
  el.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { f = b.dataset.f; draw(); }; });
  await draw();
  return on((w) => { if (w === 'data') draw(); });
}

/* ================= SESI ================= */
async function sesi(el, { app }, deptId) {
  const deps = await deptMap(), dept = deps[deptId];
  if (!dept) { el.innerHTML = `<div class="page"><div class="card empty"><b>Departemen tidak ditemukan</b><a class="btn" href="#/gemba" style="margin-top:10px">Kembali</a></div></div>`; return; }
  const docs = (await db.byIdx('dokumen', 'dept_id', deptId)).filter(aktifDoc).sort((a, b) => a.no_dokumen.localeCompare(b.no_dokumen));
  const lastCheck = latestPerDoc(await db.byIdx('monitoring', 'dept_id', deptId));
  let d = (await db.get('draft', deptId)) || newDraft(deptId);
  const urls = new Map(), PER = 25;
  let filter = Object.keys(d.items).length ? 'semua' : 'belum', q = '', page = 1, open = null, busyPhoto = null;
  const names = katNames(S.cfg), maxFoto = Number(S.cfg.MAKS_FOTO_PER_DOKUMEN || 20);
  const save = () => saveDraft(d);
  const saveSoon = debounce(save, 400);
  const thumb = async (bid) => { if (urls.has(bid)) return urls.get(bid); const b = await db.get('blob', bid); const u = b ? URL.createObjectURL(b.blob) : ''; urls.set(bid, u); return u; };

  el.innerHTML = `<div class="page">
    <div class="sticky">
      <div class="topbar"><a class="iconbtn" href="#/gemba" aria-label="Kembali ke daftar departemen">${IC.back()}</a>
        <div class="grow"><h1>${esc(dept.nama)}</h1><button class="sub" data-date style="border:0;background:none;padding:0;cursor:pointer;color:var(--muted);font-size:12px">Sesi Gemba · <u>${fmtTgl(d.tanggal)}</u></button></div><span data-sync-slot></span></div>
      <div class="prog" id="sg-prog"></div>
    </div>
    ${docs.length ? '' : '<div class="card empty" style="margin-top:12px"><b>Belum ada dokumen aktif</b>Master dokumen departemen ini kosong. Periksa tab SUMBER / file sumber, lalu sinkronkan.</div>'}
    <label class="in row" style="margin-top:10px;color:var(--muted)">${IC.search(18)}<input id="sg-q" placeholder="Cari No. Dokumen atau judul" style="border:0;outline:0;background:transparent;flex:1;font-size:16px;min-width:0" aria-label="Cari dokumen"></label>
    <div class="seg" style="margin-top:10px" id="sg-seg"><button data-f="belum"></button><button data-f="temuan"></button><button data-f="semua"></button></div>
    <div class="row xs muted" style="margin:10px 2px 0"><span class="grow">Ketuk angka 1–6 untuk mencatat cepat. 4 & 5 membuka form temuan.</span><button class="btn ghost sm" data-legend>Arti angka</button></div>
    <div id="sg-cards" class="stack" style="margin-top:10px"></div>
    <div id="sg-pager" style="margin-top:12px"></div>
  </div>
  <div class="actionbar"><div class="in-wrap"><button class="btn" data-jeda>Jeda</button><button class="btn primary grow" data-finish></button></div></div>`;
  const cardsEl = $('#sg-cards', el);

  const counts = () => {
    const it = Object.values(d.items).filter((x) => x.kategori);
    return { n: it.length, ok: it.filter((x) => x.kategori === 1).length, tm: it.filter((x) => isTemuanKat(x.kategori, S.cfg)).length };
  };
  const visible = () => {
    const ql = q.toLowerCase();
    return docs.filter((x) => {
      const it = d.items[x.no_dokumen];
      if (ql && !(x.no_dokumen + ' ' + x.judul).toLowerCase().includes(ql)) return false;
      if (x.no_dokumen === open) return true;
      if (filter === 'belum') return !it;
      if (filter === 'temuan') return it && isTemuanKat(it.kategori, S.cfg);
      return true;
    });
  };
  function paintHead() {
    const c = counts(), T = docs.length || 1, lain = c.n - c.ok - c.tm;
    $('#sg-prog', el).innerHTML = `<div class="row"><div class="grow" style="font-weight:600"><span class="num" style="font-size:20px;font-weight:700">${c.n}</span> / ${docs.length} dicek</div><span class="xs muted">Draf tersimpan otomatis</span></div>
      <div class="bar" style="margin-top:8px" aria-hidden="true"><i style="width:${(c.ok / T) * 100}%;background:var(--ok)"></i><i style="width:${(c.tm / T) * 100}%;background:var(--bad)"></i><i style="width:${(lain / T) * 100}%;background:var(--warn)"></i></div>
      <div class="row xs" style="margin-top:6px;gap:14px;color:var(--text-2)"><span><span class="q1">●</span> Format DC ${c.ok}</span><span><span class="q4">●</span> Temuan ${c.tm}</span><span><span class="q3">●</span> Lainnya ${lain}</span></div>`;
    const nb = docs.filter((x) => !d.items[x.no_dokumen]).length;
    el.querySelectorAll('#sg-seg [data-f]').forEach((b) => { b.classList.toggle('on', b.dataset.f === filter); b.textContent = { belum: 'Belum', temuan: 'Temuan', semua: 'Semua' }[b.dataset.f] + ' (' + { belum: nb, temuan: c.tm, semua: docs.length }[b.dataset.f] + ')'; });
    const fb = $('[data-finish]', el); fb.textContent = 'Selesaikan Sesi (' + c.n + ' dicek)'; fb.disabled = !c.n;
  }
  async function cardHtml(x) {
    const it = d.items[x.no_dokumen], no = esc(x.no_dokumen), lc = lastCheck[d.dept_id + '|' + x.no_dokumen];
    const lcTxt = lc && lc.sesi_id !== d.sesi_id ? 'Terakhir ' + fmtTgl(lc.tanggal) + ': ' + KAT_PENDEK[lc.kategori - 1] : 'Belum pernah dicek';
    const head = `<div class="mono no">${no} · Rev ${esc(x.revisi || '0')}</div><div class="tt">${esc(x.judul)}</div>`;
    const headLink = `<div class="mono no">${no} · Rev ${esc(x.revisi || '0')}</div><div class="tt">${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.judul)}</a>` : esc(x.judul)}</div>`;
    if (open === x.no_dokumen) {
      const k = it && it.kategori, tm = k && isTemuanKat(k, S.cfg);
      const fotos = it ? await Promise.all(it.fotos.map(async (f) => `<div class="ph"><img src="${await thumb(f)}" alt="Foto bukti"><button class="x" data-delfoto="${f}" aria-label="Hapus foto">${IC.x(14)}</button></div>`)) : [];
      return `<div class="doc open" data-no="${no}">
        <div class="row" style="align-items:flex-start">${'<div class="grow">' + headLink + `<div class="xs muted" style="margin-top:2px">${esc(x.jenis || '')} · ${lcTxt}</div></div>`}${k ? `<span class="chip ${tm ? 'merah' : 'hijau'}">${tm ? 'Temuan' : 'OK'}</span>` : ''}</div>
        <div class="lb">Hasil pengecekan</div>
        <div class="kats">${[1, 2, 3, 4, 5, 6].map((n) => `<button class="kat ${isTemuanKat(n, S.cfg) ? 't' : ''} ${k === n ? 'on' : ''}" data-kat="${n}" aria-pressed="${k === n}">${n} · ${esc(names[n - 1])}${katSub(n) ? `<small>${katSub(n)}</small>` : ''}</button>`).join('')}</div>
        ${tm ? `<label class="lb" for="tl-${no}">Tindak lanjut <span style="color:var(--bad)">*wajib</span></label><textarea class="in ${it.tindak_lanjut ? '' : 'err'}" id="tl-${no}" data-fld="tindak_lanjut" rows="2" placeholder="Contoh: tarik form Rev lama, ganti cetak Rev 1 dari DC">${esc(it.tindak_lanjut)}</textarea>
          <div class="grid2"><div><label class="lb" for="tg-${no}">Target selesai</label><input class="in" type="date" id="tg-${no}" data-fld="target_selesai" value="${esc(it.target_selesai)}" min="${d.tanggal}"></div>
          <div><label class="lb" for="pt-${no}">PIC tindak lanjut</label><input class="in" id="pt-${no}" data-fld="pic_tindak_lanjut" value="${esc(it.pic_tindak_lanjut)}" placeholder="Nama / jabatan"></div></div>` : ''}
        ${k ? `<label class="lb" for="kt-${no}">Keterangan DC</label><input class="in" id="kt-${no}" data-fld="keterangan" value="${esc(it.keterangan)}" placeholder="Opsional">
          <div class="row lb" style="justify-content:space-between"><span>Foto bukti</span><span>${it.fotos.length} / ${maxFoto}</span></div>
          <div class="photos">${fotos.join('')}${busyPhoto === x.no_dokumen ? '<div class="ph add"><span class="spin"></span>Memproses</div>' : ''}
            ${it.fotos.length < maxFoto ? `<label class="ph add">${IC.cam(20)}Kamera<input type="file" accept="image/*" capture="environment" class="sr" data-foto></label><label class="ph add">${IC.plus(20)}Galeri<input type="file" accept="image/*" multiple class="sr" data-foto></label>` : ''}</div>` : '<div class="xs muted" style="margin-top:10px">Pilih hasil pengecekan terlebih dahulu.</div>'}
        <div class="row" style="margin-top:14px">${it ? '<button class="btn sm danger" data-reset>Hapus hasil</button>' : ''}<span class="grow"></span><button class="btn sm" data-close>Tutup</button></div>
      </div>`;
    }
    if (it) {
      const tm = isTemuanKat(it.kategori, S.cfg), miss = tm && !it.tindak_lanjut;
      return `<button class="doc done" data-open="${no}" style="display:flex;gap:12px;align-items:center;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit${miss ? ';border-color:var(--bad)' : ''}">
        <div class="grow" style="min-width:0"><div class="mono no">${no}</div><div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.judul)}</div>${miss ? '<div class="xs" style="color:var(--bad);font-weight:600">Tindak lanjut belum diisi</div>' : ''}</div>
        ${it.fotos.length ? `<span class="xs muted">${IC.cam(14)} ${it.fotos.length}</span>` : ''}<span class="chip ${tm ? 'merah' : it.kategori === 1 ? 'hijau' : isExcluded(it.kategori, S.cfg) ? 'abu' : 'kuning'}">${katLabel(it.kategori)}</span></button>`;
    }
    return `<div class="doc" data-no="${no}"><button data-open="${no}" style="all:unset;display:block;cursor:pointer;width:100%">${head}<div class="xs muted" style="margin-top:2px">${lcTxt}</div></button>
      <div class="quick" role="group" aria-label="Hasil cepat untuk ${no}">${[1, 2, 3, 4, 5, 6].map((n) => `<button class="q${n} ${isTemuanKat(n, S.cfg) ? 't' : ''}" data-q="${n}" aria-label="${n} ${esc(names[n - 1])}">${n}</button>`).join('')}</div></div>`;
  }
  async function paint() {
    paintHead();
    const list = visible(), pages = Math.max(1, Math.ceil(list.length / PER));
    page = Math.min(page, pages);
    const slice = list.slice((page - 1) * PER, page * PER);
    cardsEl.innerHTML = slice.length ? (await Promise.all(slice.map(cardHtml))).join('')
      : `<div class="card empty"><b>${filter === 'belum' && !q ? 'Semua dokumen sudah dicek' : 'Tidak ada dokumen'}</b>${filter === 'belum' && !q ? 'Lanjutkan dengan "Selesaikan Sesi".' : q ? 'Coba kata kunci lain.' : ''}</div>`;
    $('#sg-pager', el).innerHTML = pages > 1 ? `<div class="pager"><button class="btn sm" data-pg="-1" ${page <= 1 ? 'disabled' : ''}>‹ Sebelumnya</button><span class="small muted">Hal ${page} / ${pages} · ${list.length} dokumen</span><button class="btn sm" data-pg="1" ${page >= pages ? 'disabled' : ''}>Berikutnya ›</button></div>` : '';
    app.paint();
  }
  const item = (no) => d.items[no] || (d.items[no] = { mon_id: uid(), kategori: null, keterangan: '', tindak_lanjut: '', target_selesai: '', pic_tindak_lanjut: '', fotos: [] });
  async function setKat(no, k, quick) {
    const prev = d.items[no] ? JSON.parse(JSON.stringify(d.items[no])) : null;
    item(no).kategori = k;
    if (!isTemuanKat(k, S.cfg)) d.items[no].tindak_lanjut = d.items[no].tindak_lanjut || '';
    await save();
    if (isTemuanKat(k, S.cfg)) {
      open = no; await paint();
      const c = cardsEl.querySelector('.doc.open'); if (c) { c.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => c.querySelector('[data-fld=tindak_lanjut]')?.focus({ preventScroll: true }), 250); }
      return;
    }
    if (quick) toast('Dicatat: ' + katLabel(k), { action: 'Batalkan', onAction: async () => { if (prev) d.items[no] = prev; else delete d.items[no]; await save(); paint(); } });
    await paint();
  }
  async function addPhotos(no, files) {
    const it = item(no);
    busyPhoto = no; await paint();
    for (const f of [...files]) {
      if (it.fotos.length >= maxFoto) { toast('Maksimal ' + maxFoto + ' foto per dokumen'); break; }
      try {
        const b = await compressImage(f), bid = uid();
        await db.put('blob', { id: bid, blob: b, kind: 'FOTO', dept_id: deptId, mon_id: it.mon_id, dibuat: nowIso() });
        it.fotos.push(bid);
      } catch (e) { toast(e.message, { bad: true }); }
    }
    busyPhoto = null; await save(); await paint();
  }

  cardsEl.addEventListener('click', async (e) => {
    const t = e.target.closest('button,[data-delfoto]'); if (!t) return;
    const card = t.closest('[data-no],[data-open]'), no = card && (card.dataset.no || card.dataset.open);
    if (t.dataset.q) return setKat(no, +t.dataset.q, true);
    if (t.dataset.kat) return setKat(no, +t.dataset.kat, false);
    if (t.dataset.open !== undefined) { open = t.dataset.open; await paint(); cardsEl.querySelector('.doc.open')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    if (t.dataset.close !== undefined) {
      const it = d.items[no];
      if (it && isTemuanKat(it.kategori, S.cfg) && !it.tindak_lanjut.trim()) toast('Tindak lanjut masih kosong — wajib diisi sebelum sesi dikirim', { bad: true });
      open = null; await save(); return paint();
    }
    if (t.dataset.reset !== undefined) {
      const it = d.items[no];
      if (it && it.fotos.length && !(await confirmBox('Hapus hasil?', 'Hasil pengecekan dan ' + it.fotos.length + ' foto dokumen ini akan dihapus dari draf.', { ok: 'Hapus', danger: true }))) return;
      for (const f of (it ? it.fotos : [])) await db.del('blob', f);
      delete d.items[no]; open = null; await save(); return paint();
    }
    if (t.dataset.delfoto) {
      const it = d.items[no]; it.fotos = it.fotos.filter((f) => f !== t.dataset.delfoto);
      await db.del('blob', t.dataset.delfoto); await save(); return paint();
    }
  });
  cardsEl.addEventListener('input', (e) => {
    const f = e.target.dataset.fld; if (!f) return;
    const no = e.target.closest('[data-no]').dataset.no, it = item(no);
    it[f] = e.target.value;
    if (f === 'tindak_lanjut') e.target.classList.toggle('err', !e.target.value.trim());
    saveSoon();
  });
  cardsEl.addEventListener('change', (e) => {
    if (e.target.dataset.foto === undefined || !e.target.files.length) return;
    addPhotos(e.target.closest('[data-no]').dataset.no, e.target.files);
  });
  $('#sg-q', el).oninput = debounce((e) => { q = e.target.value.trim(); page = 1; paint(); }, 150);
  el.querySelectorAll('#sg-seg [data-f]').forEach((b) => { b.onclick = () => { filter = b.dataset.f; page = 1; open = null; paint(); }; });
  $('#sg-pager', el).addEventListener('click', (e) => { const p = e.target.closest('[data-pg]'); if (p) { page += +p.dataset.pg; paint(); window.scrollTo({ top: 0, behavior: 'smooth' }); } });
  $('[data-legend]', el).onclick = () => sheet(`<h2 class="h2" style="font-size:18px">Arti angka hasil pengecekan</h2><div class="stack" style="margin-top:12px">${[1, 2, 3, 4, 5, 6].map((n) => `<div class="row"><span class="q${n}" style="width:32px;height:32px;border-radius:9px;background:var(--surface-2);display:flex;align-items:center;justify-content:center;font-weight:700">${n}</span><div class="grow"><div style="font-weight:600">${esc(names[n - 1])}</div>${katSub(n) ? `<div class="xs" style="color:${isTemuanKat(n, S.cfg) ? 'var(--bad)' : 'var(--muted)'}">${katSub(n) === 'Temuan' ? 'Menjadi TEMUAN, wajib tindak lanjut' : 'Tidak dihitung dalam kepatuhan'}</div>` : ''}</div></div>`).join('')}<div class="xs muted">Kepatuhan = Format DC ÷ (dicek − Digitalisasi)</div></div>`, { label: 'Arti angka' });
  $('[data-date]', el).onclick = () => {
    const b = sheet(`<h2 class="h2" style="font-size:18px">Tanggal Gemba</h2><label class="lb" for="dt">Tanggal pengecekan</label><input class="in" type="date" id="dt" value="${d.tanggal}" max="${ymd()}"><button class="btn primary big" style="margin-top:14px">Simpan</button>`, { label: 'Tanggal Gemba' });
    b.querySelector('button.primary').onclick = async () => { const v = b.querySelector('#dt').value; if (v && v <= ymd()) { d.tanggal = v; await save(); b.close(); $('[data-date] u', el).textContent = fmtTgl(v); } };
  };
  $('[data-jeda]', el).onclick = async () => { await save(); if (!hasContent(d)) await db.del('draft', deptId); toast(hasContent(d) ? 'Draf disimpan di HP' : 'Tidak ada yang dicatat'); app.go('beranda'); };
  $('[data-finish]', el).onclick = async () => {
    const miss = docs.find((x) => { const it = d.items[x.no_dokumen]; return it && isTemuanKat(it.kategori, S.cfg) && !it.tindak_lanjut.trim(); });
    if (miss) { filter = 'temuan'; open = miss.no_dokumen; q = ''; $('#sg-q', el).value = ''; await paint(); cardsEl.querySelector('.doc.open')?.scrollIntoView({ block: 'center' }); toast('Lengkapi tindak lanjut temuan terlebih dahulu', { bad: true }); return; }
    await save(); app.go('gemba/' + deptId + '/selesai');
  };
  if (d.tanggal !== ymd() && hasContent(d)) toast('Melanjutkan draf tanggal ' + fmtTgl(d.tanggal) + '. Ketuk tanggal untuk mengubah.', { ms: 6000 });
  await paint();
  return () => { if (hasContent(d)) save(); else db.del('draft', deptId); urls.forEach((u) => u && URL.revokeObjectURL(u)); };
}

/* ================= SELESAIKAN SESI ================= */
async function selesai(el, { app }, deptId) {
  const d = await db.get('draft', deptId), dept = (await deptMap())[deptId];
  if (!d || !Object.keys(d.items).length || !dept) { app.go('gemba/' + deptId); return; }
  const docs = {}; (await db.byIdx('dokumen', 'dept_id', deptId)).forEach((x) => { docs[x.no_dokumen] = x; });
  const totalAktif = Object.values(docs).filter(aktifDoc).length;
  const urls = []; const img = async (bid) => { const b = bid && (await db.get('blob', bid)); if (!b) return ''; const u = URL.createObjectURL(b.blob); urls.push(u); return u; };
  const items = Object.entries(d.items).filter(([, it]) => it.kategori);
  const c = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }; items.forEach(([, it]) => { c[it.kategori]++; });
  const kp = kepatuhan(c, S.cfg), temuan = items.filter(([, it]) => isTemuanKat(it.kategori, S.cfg));
  let sent = false; // setelah dikirim, simpan-otomatis yang tertunda tidak boleh menghidupkan draf lagi
  const save = () => (sent ? Promise.resolve() : saveDraft(d));
  async function draw() {
    const dcImg = await img(d.ttdDc), picImg = await img(d.ttdPic), m = d.pic.mode;
    el.innerHTML = `<div class="page">
      <div class="topbar"><a class="iconbtn" href="#/gemba/${deptId}" aria-label="Kembali ke sesi">${IC.back()}</a><div class="grow"><h1>Selesaikan Sesi</h1><div class="sub">${esc(dept.nama)} · ${fmtTgl(d.tanggal)}</div></div><span data-sync-slot></span></div>
      <div class="stack" style="margin-top:8px">
        <section class="card"><div class="row"><h2 class="grow">Ringkasan sesi</h2><span class="chip ${warna(kp, S.cfg)}">Kepatuhan ${pct(kp)}</span></div>
          <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:12px">
            ${[[items.length, 'Dicek', ''], [c[1], 'Format DC', 'var(--ok)'], [temuan.length, 'Temuan', 'var(--bad)'], [items.length - c[1] - temuan.length, 'Lainnya', 'var(--warn)']].map(([v, t, col]) => `<div><div class="num" style="font-size:20px;font-weight:700;color:${col || 'inherit'}">${v}</div><div class="xs muted">${t}</div></div>`).join('')}</div>
          <div class="xs muted" style="margin-top:8px">Kepatuhan = Format DC ÷ (dicek − Digitalisasi)</div>
          ${totalAktif > items.length ? `<div class="note" style="margin-top:10px">${totalAktif - items.length} dokumen belum dicek. Tidak dihitung dalam kepatuhan; bisa dilanjutkan di sesi berikutnya.</div>` : ''}</section>
        ${temuan.length ? `<section class="card"><h2>Temuan (${temuan.length})</h2>${temuan.map(([no, it]) => `<div style="padding:10px 0;border-top:1px solid var(--border);margin-top:8px"><div class="mono no">${esc(no)} · Kat. ${it.kategori}</div><div style="font-weight:600">${esc((docs[no] || {}).judul || '')}</div><div class="xs muted">TL: ${esc(it.tindak_lanjut)}${it.target_selesai ? ' · target ' + fmtTgl(it.target_selesai) : ''} · ${it.fotos.length} foto</div></div>`).join('')}</section>` : ''}
        <section class="card"><h2>Tanda tangan Inspektor DC</h2>
          <button class="sigbox" style="margin-top:10px" data-sign="dc" aria-label="${dcImg ? 'Ulangi tanda tangan DC' : 'Ketuk untuk tanda tangan DC'}">${dcImg ? `<img src="${dcImg}" alt="Tanda tangan DC">` : IC.sign() + '&nbsp; Ketuk untuk tanda tangan'}</button>
          <div class="xs muted" style="margin-top:6px">${esc((S.user || {}).nama || '')} · Inspektor DC${dcImg ? ' · ketuk untuk mengulang' : ''}</div></section>
        <section class="card"><h2>Persetujuan PIC Departemen</h2>
          <div class="seg" style="margin-top:10px"><button data-mode="DI_HP" class="${m === 'DI_HP' ? 'on' : ''}">TTD di HP ini</button><button data-mode="LINK" class="${m === 'LINK' ? 'on' : ''}">Kirim link ke PIC</button></div>
          <label class="lb" for="pn">Nama PIC</label><input class="in" id="pn" data-pic="nama" value="${esc(d.pic.nama || dept.pic_nama || '')}" autocomplete="name">
          ${m === 'DI_HP' ? `<label class="lb" for="pj">Jabatan</label><input class="in" id="pj" data-pic="jabatan" value="${esc(d.pic.jabatan)}" placeholder="Contoh: Supervisor Quality A">
            <div class="lb">Tanda tangan PIC</div><button class="sigbox" data-sign="pic" aria-label="${picImg ? 'Ulangi tanda tangan PIC' : 'Ketuk untuk tanda tangan PIC'}">${picImg ? `<img src="${picImg}" alt="Tanda tangan PIC">` : IC.sign() + '&nbsp; Serahkan HP ke PIC untuk tanda tangan'}</button>`
          : `<label class="lb" for="pw">No. WhatsApp PIC</label><input class="in" id="pw" data-pic="wa" inputmode="tel" value="${esc(d.pic.wa || dept.pic_wa || '')}" placeholder="08xx xxxx xxxx">
            <div class="xs muted" style="margin-top:8px">Link sekali pakai dibuat setelah sesi terkirim, berlaku ${esc(S.cfg.MASA_LINK_PIC_HARI || '7')} hari. Anda akan diberi tombol Bagikan (WhatsApp, email, dll.).</div>`}
        </section>
      </div></div>
      <div class="actionbar"><div class="in-wrap"><button class="btn primary big" data-kirim>Kirim Sesi</button></div></div>`;
    el.querySelectorAll('[data-pic]').forEach((i) => { i.oninput = debounce(() => { d.pic[i.dataset.pic] = i.value.trim(); save(); }, 300); });
    el.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = async () => { collect(); d.pic.mode = b.dataset.mode; await save(); draw(); }; });
    el.querySelectorAll('[data-sign]').forEach((b) => {
      b.onclick = async () => {
        collect();
        const who = b.dataset.sign, blob = await openSignature(who === 'dc' ? { title: 'Tanda tangan Inspektor DC', subtitle: dept.nama + ' · ' + fmtTgl(d.tanggal) } : { title: 'Tanda tangan PIC' + (d.pic.nama ? ' · ' + d.pic.nama : ''), subtitle: dept.nama + ' · ' + fmtTgl(d.tanggal) });
        if (!blob) return;
        const key = who === 'dc' ? 'ttdDc' : 'ttdPic', bid = uid();
        if (d[key]) await db.del('blob', d[key]);
        await db.put('blob', { id: bid, blob, kind: who === 'dc' ? 'TTD_DC' : 'TTD_PIC', dept_id: deptId, dibuat: nowIso() });
        d[key] = bid; await save(); draw();
      };
    });
    el.querySelector('[data-kirim]').onclick = kirim;
    app.paint();
  }
  const collect = () => el.querySelectorAll('[data-pic]').forEach((i) => { d.pic[i.dataset.pic] = i.value.trim(); });
  async function kirim() {
    collect();
    if (!d.ttdDc) return toast('Tanda tangan Inspektor DC wajib diisi', { bad: true });
    if (!d.pic.nama) return toast('Nama PIC wajib diisi', { bad: true });
    if (d.pic.mode === 'DI_HP' && !d.ttdPic) return toast('Tanda tangan PIC belum ada. Atau pilih "Kirim link ke PIC".', { bad: true });
    const btn = el.querySelector('[data-kirim]'); btn.disabled = true; btn.textContent = 'Menyimpan…';
    sent = true;
    const g = d.sesi_id, dn = dept.nama, P = await putaranAktif(), now = nowIso();
    const rows = items.map(([no, it]) => ({ mon_id: it.mon_id, no_dokumen: no, kategori: it.kategori, keterangan: it.keterangan, tindak_lanjut: isTemuanKat(it.kategori, S.cfg) ? it.tindak_lanjut : '', target_selesai: it.target_selesai, pic_tindak_lanjut: it.pic_tindak_lanjut, judul: (docs[no] || {}).judul, revisi: (docs[no] || {}).revisi, jenis: (docs[no] || {}).jenis }));
    const q = [{ kind: 'call', action: 'sesi.save', group: g, label: 'Sesi ' + dn + ' · ' + rows.length + ' dokumen', payload: { sesi: { sesi_id: g, tanggal: d.tanggal, dept_id: deptId, pic_mode: d.pic.mode, pic_nama: d.pic.nama, pic_jabatan: d.pic.jabatan, pic_wa: d.pic.wa }, rows } },
      { kind: 'file', group: g, blobId: d.ttdDc, label: 'Tanda tangan DC · ' + dn, payload: { jenis: 'TTD_DC', sesi_id: g } }];
    items.forEach(([no, it]) => it.fotos.forEach((f, i) => q.push({ kind: 'file', group: g, blobId: f, label: 'Foto ' + (i + 1) + '/' + it.fotos.length + ' · ' + no, payload: { jenis: 'FOTO', sesi_id: g, foto_id: f, mon_id: it.mon_id } })));
    if (d.pic.mode === 'DI_HP') q.push({ kind: 'file', group: g, blobId: d.ttdPic, label: 'Tanda tangan PIC · ' + dn, payload: { jenis: 'TTD_PIC', sesi_id: g, pic_nama: d.pic.nama, pic_jabatan: d.pic.jabatan } });
    else q.push({ kind: 'call', action: 'pic.link', group: g, meta: { dept: dn }, label: 'Link persetujuan PIC · ' + dn, payload: { sesi_id: g, pic_nama: d.pic.nama, pic_wa: d.pic.wa, app_url: location.href.split('#')[0] } });
    // Salinan lokal agar Beranda & Dashboard langsung terisi walau belum terkirim.
    await db.putMany('monitoring', rows.map((r) => ({ ...r, sesi_id: g, doc_key: deptId + '|' + r.no_dokumen, dept_id: deptId, tanggal: d.tanggal, putaran_id: P ? P.putaran_id : '', status: statusFor(r.kategori, S.cfg), ditutup_pada: '', dihapus_pada: '', dibuat_pada: now, _lokal: true })));
    await db.put('sesi', { sesi_id: g, putaran_id: P ? P.putaran_id : '', tanggal: d.tanggal, dept_id: deptId, jumlah_dicek: rows.length, k1: c[1], k2: c[2], k3: c[3], k4: c[4], k5: c[5], k6: c[6], jumlah_temuan: temuan.length, kepatuhan: kp, approval_status: d.pic.mode === 'DI_HP' ? 'DISETUJUI' : 'MENUNGGU', pic_mode: d.pic.mode, pic_nama: d.pic.nama, inspektor_nama: (S.user || {}).nama, dibuat_pada: now, _lokal: true });
    await enqueue(q);
    await db.del('draft', deptId);
    toast('Sesi ' + dn + ' tersimpan di HP dan sedang dikirim');
    app.go('beranda');
  }
  await draw();
  return () => { urls.forEach((u) => URL.revokeObjectURL(u)); };
}
