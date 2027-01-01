  // ================= THÙNG RÁC 30 NGÀY (3.0.6) =================
  // Mọi chỗ xoá bài đều gọi boRac() trước: bài (kèm đáp án của đợt) cất ở IndexedDB 'kv', khoá 'rac_…', 30 ngày sau mới xoá hẳn.
  // 'rid_' + id bài (hoặc 'rid_d:' + id đợt): dấu "đã xoá có chủ ý". Đồng bộ thấy bài mất mà KHÔNG có dấu này thì coi là mất ngoài ý muốn:
  // không xoá trên máy chủ, lấy bài về lại (xem giuBaiMat, gọi trong sync.js). Thùng rác để riêng từng máy, không đồng bộ.
  const RAC_NGAY = 30;
  const kvKeys = () => idb('kv', 'readonly', st => st.getAllKeys()).then(a => (a || []).map(String));
  const racAll = () => idb('kv', 'readonly', st => st.getAll(IDBKeyRange.bound('rac_', 'rac_\uffff'))).then(a => (a || []).filter(x => x && Array.isArray(x.R)).sort((x, y) => y.t - x.t));
  const racDaXoa = () => kvKeys().then(a => new Set(a.filter(k => k.startsWith('rid_')).map(k => k.slice(4))));
  const lopCua = (cs, recs) => { const o = {}; recs.forEach(r => { if (r.cls && cs && cs[r.cls]) o[r.cls] = cs[r.cls]; }); return o; };
  // recs: các bài sắp xoá; d: đợt chứa bài (mặc định đợt đang mở); o.ca: xoá cả đợt; o.anh === false: không giữ ảnh (bài được thay bằng bài chấm lại); o.dau: chỉ ghi dấu đã xoá
  async function boRac(recs, vi, o) {
    o = o || {}; const d = o.d || snapCur(), now = Date.now(), coDa = Object.values(d.keysBy || {}).some(k => k && Object.keys(k).length);
    if (!recs.length && !(o.ca && (coDa || d.ten))) return;
    const id = 'rac_' + now.toString(36) + Math.random().toString(36).slice(2, 6), dot = { id: d.id, nam: d.nam, ten: d.ten, tpl: d.tpl, keysBy: d.keysBy, ptsBy: d.ptsBy, vang: d.vang, lops: d.lops, created: d.created, done: d.done === true, saved: d.saved };
    if (o.ca || recs.length > 4) dot.classes = o.ca ? Object.assign(lopCua(d.classes, (d.lops || []).map(c => ({ cls: c }))), lopCua(d.classes, recs)) : lopCua(d.classes, recs);
    const e = JSON.parse(JSON.stringify({ id, t: now, vi, ca: !!o.ca, dot, R: recs }));
    await idb('kv', 'readwrite', st => { recs.forEach(r => st.put(now, 'rid_' + r.id)); if (o.ca) st.put(now, 'rid_d:' + d.id); if (!o.dau) st.put(e, id); });
    if (o.anh === false || o.dau) await imgDel(recs.map(r => r.id));
  }
  const baiSong = async () => { const s = new Set(R.map(r => r.id)); (await histAll()).forEach(d => (d.R || []).forEach(r => s.add(r.id))); return s; };
  async function racXoaHan(ids) {
    const all = await racAll(), bo = all.filter(e => ids.includes(e.id)), giu = await baiSong(); all.forEach(e => { if (!ids.includes(e.id)) e.R.forEach(r => giu.add(r.id)); });
    await idb('kv', 'readwrite', st => { ids.forEach(i => st.delete(i)); });
    await imgDel(bo.flatMap(e => e.R.map(r => r.id)).filter(i => !giu.has(i)));
  }
  async function racDon() { // mở app: bỏ hẳn bài đã nằm đủ 30 ngày; dấu đã xoá giữ 1 năm cho máy lâu ngày mới đồng bộ
    const cu = (await racAll()).filter(e => Date.now() - e.t > RAC_NGAY * 864e5); if (cu.length) await racXoaHan(cu.map(e => e.id));
    await idb('kv', 'readwrite', st => { const q = st.openCursor(IDBKeyRange.bound('rid_', 'rid_\uffff')); q.onsuccess = () => { const c = q.result; if (!c) return; if (Date.now() - c.value > 365 * 864e5) c.delete(); c.continue(); }; });
  }
  async function racLayLai(ids) {
    const es = (await racAll()).filter(e => ids.includes(e.id)); if (!es.length) return;
    await loadDots(); let n = 0, noi = '';
    for (const e of es) {
      const song = await baiSong(), recs = e.R.filter(r => !song.has(r.id)), dc = e.dot, mo = dc.id === S.dotId && !blankCur(); let d = mo ? null : histCache.find(x => x.id === dc.id), moi = null;
      const khacMau = t => recs.some(r => r.tpl && r.tpl !== t); // đợt đã đổi sang mẫu phiếu khác: lấy lại thành đợt riêng
      if (mo ? khacMau(S.tpl) : d && khacMau(d.tpl)) { d = null; moi = Object.assign({}, dc, { id: newId(), ten: dc.ten + ' (lấy lại)', tpl: recs[0].tpl }); }
      else if (!mo && !d) moi = Object.assign({}, dc);
      const L = S.lopBy[dc.nam] = S.lopBy[dc.nam] || {}; for (const c in dc.classes || {}) if (!L[c]) L[c] = dc.classes[c]; if (dc.nam === S.nam) S.classes = L;
      const cl = [...new Set(recs.map(r => r.cls).filter(Boolean))];
      if (moi) { await histPut(Object.assign(moi, { R: recs, lops: [...new Set([...(dc.lops || []), ...cl])], classes: dc.classes || lopCua(L, recs), saved: Date.now(), done: !!dc.done })); noi = `đợt "${moi.ten}"` + (moi.done ? ' trong Lịch sử' : ' ở Thiết lập › Đợt chấm'); }
      else if (mo) { R.push(...recs); cl.forEach(c => { if (!S.lops.includes(c)) S.lops.push(c); }); noi = `đợt "${S.ten}"`; }
      else { d.R = (d.R || []).concat(recs); d.lops = [...new Set([...lopsOf(d), ...cl])]; await histPut(d); noi = `đợt "${d.ten}"`; }
      await idb('kv', 'readwrite', st => { e.R.forEach(r => st.delete('rid_' + r.id)); st.delete('rid_d:' + dc.id); });
      saveRes(); saveCfg(); if (saveLoi) { await loadDots(); renderAll(); return; } // bộ nhớ đầy: còn nguyên trong Thùng rác
      await idb('kv', 'readwrite', st => st.delete(e.id)); await loadDots(); n += recs.length;
    }
    await ensureActive(); renderAll(); toast(n ? `Đã lấy lại ${n} bài vào ${noi}` : `Đã lấy lại ${noi}`);
  }
  // các lần xoá lẻ cùng đợt, cùng lý do, cùng ngày gom thành một dòng
  async function racNhom() {
    const song = await baiSong(), dots = new Set([S.dotId, ...(await histAll()).map(d => d.id)]), m = new Map();
    for (const e of await racAll()) {
      const recs = e.R.filter(r => !song.has(r.id)); if (!recs.length && !(e.ca && !e.R.length && !dots.has(e.dot.id))) continue;
      const k = e.R.length > 4 || e.ca ? e.id : [e.dot.id, e.vi, dayVN(e.t)].join('|'), g = m.get(k) || { ids: [], R: [], dot: e.dot, vi: e.vi, t: e.t, cu: e.t, ca: e.ca }; g.ids.push(e.id); g.R.push(...recs); g.cu = Math.min(g.cu, e.t); m.set(k, g);
    }
    return [...m.values()].sort((a, b) => b.t - a.t);
  }
  async function racHtml() {
    const G = await racNhom(), sz = await imgSizes(), gio = t => new Date(t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + dayVN(t);
    let mb = 0; const dem = g => g.R.filter(r => sz.has(r.id)).length; G.forEach(g => g.R.forEach(r => mb += sz.get(r.id) || 0));
    return `<div class="card" id="racBox"><h3>🗑 Thùng rác${G.length ? ` (${G.reduce((a, g) => a + g.R.length, 0)} bài)` : ''}</h3><p class="help">Bài bị xoá trên máy này, kể cả do máy khác xoá rồi đồng bộ sang, được giữ ${RAC_NGAY} ngày.${G.length ? (mb ? ` Ảnh trong Thùng rác: ${MB(mb)}.` : '') : ' Hiện không có bài nào.'}</p>` +
      G.map(g => { const a = dem(g), lop = [...new Set(g.R.map(r => r.cls).filter(Boolean))], con = Math.max(1, Math.ceil(RAC_NGAY - (Date.now() - g.cu) / 864e5));
        return `<div class="rac"><b>${g.R.length ? g.R.length + ' bài' : 'Đợt chưa có bài'} · ${esc(g.dot.ten || 'Đợt chưa đặt tên')}</b><small>${lop.length ? 'Lớp ' + esc(lop.slice(0, 4).join(', ')) + (lop.length > 4 ? '…' : '') + ' · ' : ''}${esc(g.vi)} · ${gio(g.t)}${g.R.length ? ` · ${a === g.R.length ? 'còn đủ ảnh' : a ? 'còn ' + a + ' ảnh' : 'chỉ còn điểm, không còn ảnh'}` : ''} · còn ${con} ngày</small><div class="acts"><button class="go" data-rac="lai" data-ids="${g.ids.join()}">↩ Lấy lại</button><button class="del" data-rac="han" data-ids="${g.ids.join()}">Xoá hẳn</button></div></div>`; }).join('') +
      (G.length > 1 ? `<button class="big sec" data-rac="sach">Dọn sạch Thùng rác</button>` : '') + '</div>';
  }
  $('#lsOut').addEventListener('click', async e => {
    const b = e.target.closest('[data-rac]'); if (!b) return; const a = b.dataset.rac, ids = (b.dataset.ids || '').split(',').filter(Boolean);
    b.disabled = true;
    if (a === 'lai') await racLayLai(ids);
    else if (await ask(`<h3>${a === 'sach' ? 'Dọn sạch Thùng rác' : 'Xoá hẳn'}?</h3><p class="help bad">Xoá hẳn thì không lấy lại được nữa.</p>`, ['Xoá hẳn', 'Giữ lại']) === 0) { await racXoaHan(a === 'sach' ? (await racAll()).map(x => x.id) : ids); toast('Đã xoá hẳn'); }
    renderHistory();
  });
  // ---- dùng trong đồng bộ ----
  // bài có ở lần đồng bộ trước, nay máy này không còn, mà không có dấu đã xoá và cũng không chuyển sang đợt khác → bỏ khỏi bản gốc, để phép gộp lấy lại từ máy chủ
  async function giuBaiMat(baseDots, localDots) {
    const da = await racDaXoa(), co = new Set(), out = Object.assign({}, baseDots); let n = 0;
    for (const id in localDots) (localDots[id].R || []).forEach(r => co.add(r.id));
    for (const id in baseDots) {
      const b = baseDots[id], l = localDots[id], mat = (b.R || []).filter(r => !co.has(r.id) && !da.has(r.id)); if (!mat.length) continue;
      if (!l) { if (!da.has('d:' + id)) { delete out[id]; n += mat.length; } }
      else { const s = new Set(mat.map(r => r.id)); out[id] = Object.assign({}, b, { R: b.R.filter(r => !s.has(r.id)) }); n += mat.length; }
    }
    return { dots: out, n };
  }
  // máy khác xoá bài, đồng bộ sắp xoá theo ở máy này → cất vào Thùng rác trước
  async function racDongBo(localDots, dots) {
    // bài đang có (kể cả vừa được máy khác lấy lại) thì bỏ dấu đã xoá, lần sau tự mất vẫn được cứu
    const da = await racDaXoa(), song = Object.keys(dots).flatMap(id => ['d:' + id, ...(dots[id].R || []).map(r => r.id)]).filter(k => da.has(k));
    if (song.length) await idb('kv', 'readwrite', st => { song.forEach(k => st.delete('rid_' + k)); });
    const con = new Set(); let n = 0, ten = ''; for (const id in dots) (dots[id].R || []).forEach(r => con.add(r.id));
    for (const id in localDots) { const l = localDots[id], mat = (l.R || []).filter(r => !con.has(r.id)), ca = !dots[id]; if (!mat.length && !ca) continue;
      await boRac(mat, 'máy khác xoá', { d: Object.assign({ classes: S.lopBy[l.nam] }, l), ca }); if (mat.length) { n += mat.length; ten = l.ten; } }
    if (n) setTimeout(() => toast(`Máy khác đã xoá ${n} bài (đợt "${ten}"). Lấy lại được ở Lịch sử › Thùng rác`, 1), 400);
  }
  setTimeout(racDon, 5000);
