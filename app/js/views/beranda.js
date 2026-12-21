/* Beranda: indeks kepatuhan putaran berjalan, progres putaran, draf, link PIC, departemen belum dikunjungi. */
import * as db from '../db.js';
import { S, on, deptMap, putaranAktif, putaranSebelum, aktifDept, aktifDoc } from '../store.js';
import { hitung, latestPerDoc, temuanTerbuka, warna, warnaLabel } from '../calc.js';
import { IC, logo, skeleton } from '../ui.js';
import { esc, ymd, fmtHari, fmtTgl, pct, daysBetween, isIOS, isStandalone } from '../util.js';

const sapa = () => { const h = new Date().getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; };

export async function render(el, { app }) {
  const draw = async () => {
    const [deps, mons, sesis, drafts, links, docs] = await Promise.all([deptMap(), db.all('monitoring'), db.all('sesi'), db.all('draft'), db.kvGet('picLinks'), db.all('dokumen')]);
    const P = await putaranAktif();
    const nama = (S.user && S.user.nama) || '';
    const head = `<div class="topbar m-only"><div class="brand grow">${logo(32)}<div><b>GEMBA DOCS</b><small>Document Control · PT. ASI</small></div></div><span data-sync-slot></span></div>
      <div style="margin:10px 2px 0"><div class="small muted">${fmtHari()} <span class="chip biru demo-tag" style="margin-left:6px">Mode demo</span></div><h1 style="margin:2px 0 0;font-size:24px;letter-spacing:-.01em">${sapa()}, ${esc(nama.split(' ')[0] || 'Tim DC')}</h1></div>`;
    if (!Object.keys(deps).length || !P) {
      el.innerHTML = `<div class="page">${head}<div class="stack" style="margin-top:14px"><div class="card row"><span class="spin"></span><div><b>Mengambil data dari server…</b><div class="small muted">Butuh sinyal untuk pertama kali. Setelah itu aplikasi bisa dipakai offline.</div></div></div>${skeleton(2)}</div></div>`;
      return;
    }
    const Pp = await putaranSebelum(P);
    const inP = (id) => mons.filter((m) => m.putaran_id === id && !m.dihapus_pada);
    const cur = hitung(Object.values(latestPerDoc(inP(P.putaran_id))), S.cfg);
    const prev = Pp ? hitung(Object.values(latestPerDoc(inP(Pp.putaran_id))), S.cfg) : null;
    const delta = cur.kepatuhan != null && prev && prev.kepatuhan != null ? cur.kepatuhan - prev.kepatuhan : null;
    const act = Object.values(deps).filter(aktifDept).sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
    const visited = new Set(sesis.filter((s) => s.putaran_id === P.putaran_id && !s.dihapus_pada && Number(s.jumlah_dicek) > 0).map((s) => s.dept_id));
    const last = {};
    sesis.forEach((s) => { if (!s.dihapus_pada && (!last[s.dept_id] || s.tanggal > last[s.dept_id])) last[s.dept_id] = s.tanggal; });
    const nDoc = {}; docs.filter(aktifDoc).forEach((d) => { nDoc[d.dept_id] = (nDoc[d.dept_id] || 0) + 1; });
    const belum = act.filter((d) => !visited.has(d.dept_id)).sort((a, b) => (last[a.dept_id] || '0').localeCompare(last[b.dept_id] || '0'));
    const open = temuanTerbuka(mons), lama = open.filter((m) => daysBetween(m.tanggal, ymd()) > 30).length;
    const hari = daysBetween(P.mulai, ymd()) + 1, dur = Pp && Pp.selesai ? daysBetween(Pp.mulai, Pp.selesai) + 1 : null;
    const w = warna(cur.kepatuhan, S.cfg), dn = drafts.filter((d) => Object.keys(d.items || {}).length);
    const toShare = (links || []).filter((l) => !l.dibagikan);
    const vis = act.length ? Math.round((visited.size / act.length) * 100) : 0;
    const install = app.installPrompt || (isIOS() && !isStandalone());
    const fac = (d) => (/^[A-Z]$/.test(d.factory) ? d.factory : d.nama.slice(0, 1));
    el.innerHTML = `<div class="page">${head}
      <div class="stack" style="margin-top:12px">
        <section class="card" aria-label="Indeks kepatuhan">
          <div class="row" style="align-items:flex-start"><div class="grow kpi"><div class="t">Indeks Kepatuhan · Putaran ${P.nomor}</div><div class="v">${pct(cur.kepatuhan)}</div></div>
            <span class="chip ${w}">${warnaLabel[w]} · target ${esc(S.cfg.TARGET_HIJAU)}%</span></div>
          <div class="xs" style="font-weight:600;color:${delta == null ? 'var(--muted)' : delta >= 0 ? 'var(--ok)' : 'var(--bad)'}">${delta == null ? (cur.n ? cur.n + ' dokumen dicek di putaran ini' : 'Belum ada pengecekan di putaran ini') : (delta >= 0 ? '▲ ' : '▼ ') + pct(Math.abs(delta)).replace('%', ' pp') + ' dari Putaran ' + Pp.nomor}</div>
          <div style="height:1px;background:var(--border);margin:12px 0"></div>
          <div class="grid2">
            <div><div class="xs muted">Putaran ${P.nomor} · hari ke-${hari}</div><div class="num" style="font-size:18px;font-weight:700">${visited.size} / ${act.length} dept.</div>
              <div class="bar" style="height:6px;margin-top:6px"><i style="width:${vis}%;background:var(--primary)"></i></div>
              <div class="xs muted" style="margin-top:4px">${dur ? 'Putaran ' + Pp.nomor + ' selesai dalam ' + dur + ' hari' : 'Mulai ' + fmtTgl(P.mulai)}</div></div>
            <a href="#/data" style="text-decoration:none;color:inherit"><div class="xs muted">Temuan terbuka</div><div class="num" style="font-size:18px;font-weight:700;color:${open.length ? 'var(--bad)' : 'inherit'}">${open.length}</div>
              <div class="bar" style="height:6px;margin-top:6px;background:var(--bad-soft)"><i style="width:${open.length ? Math.max(8, Math.round((lama / open.length) * 100)) : 0}%;background:var(--bad)"></i></div>
              <div class="xs muted" style="margin-top:4px">${lama} lewat 30 hari</div></a>
          </div>
        </section>
        <a class="btn primary big" href="#/gemba">${IC.plus(20)} Mulai Sesi Gemba</a>
        ${dn.map((d) => `<div class="card row" style="background:var(--primary-soft);border-color:var(--primary-line)"><div class="grow"><div class="xs" style="color:var(--primary);font-weight:600">Draf tersimpan di HP ini · ${fmtTgl(d.tanggal)}</div><div style="font-weight:600">${esc((deps[d.dept_id] || {}).nama || d.dept_id)} · ${Object.keys(d.items).length} dari ${nDoc[d.dept_id] || '?'} dokumen</div></div><a class="btn sm" href="#/gemba/${d.dept_id}">Lanjutkan</a></div>`).join('')}
        ${toShare.map((l, i) => `<div class="card row"><div class="grow"><div class="xs muted">Link persetujuan PIC siap</div><div style="font-weight:600">${esc(l.dept)} → ${esc(l.pic)}</div></div><button class="btn sm ok" data-share="${i}">${IC.share(16)} Bagikan</button></div>`).join('')}
        ${install ? `<div class="card row"><div class="grow"><div style="font-weight:600">Pasang GEMBA DOCS di HP</div><div class="xs muted">Buka layar penuh & bisa dipakai tanpa sinyal.</div></div><button class="btn sm" data-install>Pasang</button></div>` : ''}
      </div>
      <div class="sec-h"><h2>Belum dikunjungi di Putaran ${P.nomor}</h2><span class="small muted">${belum.length} dept.</span></div>
      ${belum.length ? `<div class="card tight list">${belum.slice(0, 6).map((d) => {
        const lv = last[d.dept_id], dd = lv ? daysBetween(lv, ymd()) : null;
        const chip = dd == null ? '<span class="chip abu">Belum pernah</span>' : dd > 30 ? '<span class="chip merah">' + dd + ' hari</span>' : dd > 21 ? '<span class="chip kuning">' + dd + ' hari</span>' : '<span class="chip abu">' + dd + ' hari</span>';
        return `<a class="li" href="#/gemba/${d.dept_id}"><span class="av">${esc(fac(d))}</span><div class="grow"><div style="font-weight:600">${esc(d.nama)}</div><div class="xs muted">${lv ? 'Terakhir ' + fmtTgl(lv) : 'Belum pernah dicek'} · ${nDoc[d.dept_id] || 0} dokumen</div></div>${chip}</a>`;
      }).join('')}${belum.length > 6 ? `<a class="li" href="#/gemba" style="justify-content:center;color:var(--primary);font-weight:600">Lihat semua (${belum.length})</a>` : ''}</div>`
        : `<div class="card empty"><b>Semua departemen sudah dikunjungi</b>Putaran ${P.nomor} siap ditutup oleh DC di menu Approval.</div>`}
    </div>`;
    el.querySelectorAll('[data-share]').forEach((b) => { b.onclick = async () => { await app.shareLink(toShare[+b.dataset.share]); draw(); }; });
    const ib = el.querySelector('[data-install]');
    if (ib) ib.onclick = async () => {
      if (app.installPrompt) { app.installPrompt.prompt(); try { await app.installPrompt.userChoice; } catch (e) { /* */ } app.installPrompt = null; draw(); }
      else (await import('./lainnya.js')).showInstallGuide();
    };
    app.paint && app.paint();
  };
  await draw();
  return on((w) => { if (w === 'data') draw(); });
}
