  // ================= GIAO DIỆN: kiểu màu, nút trên thanh tiêu đề, thông báo, tải lại và cập nhật =================
  // Dùng chung nguyên văn cho chamtracnghiem và chamnhanh. Mọi bảng báo nằm ĐÈ lên trang, không làm xê dịch nút (thầy dặn 01/01/2027).
  const LUU = typeof KHO === 'object' ? KHO : { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => localStorage.setItem(k, v) };
  const ghi = (k, v) => { try { LUU.set(k, v); } catch (e) { } };
  const moRong = (id, b) => { const el = $(id); if (el) el.hidden = !b; };
  const dongBang = () => { moRong('#bangMau', false); moRong('#bangTin', false); moRong('#bangThem', false); moRong('#goiCai', false); };

  // ---- kiểu màu (màu đúng / sai / cảnh báo cố định, không đổi theo) ----
  const KIEU_MAU = [['ngoc', 'Xanh ngọc', 'Màu quen thuộc của app', '#0f766e'], ['xanh', 'Xanh kỹ thuật', 'Rõ ràng, hợp dạy học', '#0b63ce'], ['tim', 'Tím oải hương', 'Dịu, nhẹ nhàng', '#7c4dbd'], ['hong', 'Hồng sen', 'Tươi, nổi bật', '#b03a8c'], ['chi', 'Than chì', 'Gọn, ít màu', '#334155']];
  function doiMau(k, nho) {
    const m = KIEU_MAU.find(x => x[0] === k) || KIEU_MAU[0];
    if (m[0] === 'ngoc') delete document.documentElement.dataset.mau; else document.documentElement.dataset.mau = m[0];
    const t = $('meta[name=theme-color]'); if (t) t.content = m[3];
    $$('#bangMau [data-mau]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mau === m[0]));
    if (nho) ghi('ctn_mau', m[0]);
  }
  $('#bangMau').innerHTML = '<p>Kiểu màu</p>' + KIEU_MAU.map(m => `<button data-mau="${m[0]}"><i style="background:${m[3]}"></i><b>${m[1]}<small>${m[2]}</small></b></button>`).join('');
  doiMau(LUU.get('ctn_mau'));

  // ---- cài app ----
  const caiDuoc = () => !standalone() && !LUU.get('inst_xong') && !(+LUU.get('inst_later') > Date.now()) && !!(deferredPrompt || isIOS || inApp);
  function showInstBanner() { const b = caiDuoc(); moRong('#btnCai', b); moRong('#menuCai', b); if (!b) moRong('#goiCai', false); }
  // chú thích trỏ vào nút Cài app: đúng một lần, khi đã chấm được vài bài
  function goiYCai() {
    if (!caiDuoc() || LUU.get('inst_goi') || R.length < 5 || cam.on || document.querySelector('#rv.show, #askModal.show, #instModal.show, #acctModal.show, #helpModal.show')) return;
    dongBang(); moRong('#goiCai', true); ghi('inst_goi', '1');
    const n = $('#btnCai').offsetWidth ? $('#btnCai') : $('#btnThem'), a = n.getBoundingClientRect(), g = $('#goiCai').getBoundingClientRect();
    $('#goiCai').style.setProperty('--mui', g.right - a.left - a.width / 2 - 7 + 'px');
  }

  // ---- thông báo (chuông) ----
  // version.json: số phiên bản + notes (bản mới) và "tin": [{ "id": "…", "ngay": "dd/mm/yyyy", "tieuDe": "…", "noiDung": "…", "link": "https://…" }] (tin riêng, không cần ra bản mới)
  const VER = window.APP_VER || { version: '0' };
  const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  let banMoi = null, tinRieng = Array.isArray(VER.tin) ? VER.tin : [], dangTai = false, coTrang = 0;
  const daDoc = () => { const d = LUU.get('ctn_da_doc'); return d === null ? null : d.split('|'); };
  const idTin = () => (banMoi ? ['v' + banMoi.version] : []).concat(tinRieng.map(t => 't' + t.id));
  const ghiDoc = () => ghi('ctn_da_doc', [...new Set((daDoc() || []).concat(idTin()))].slice(-60).join('|'));
  function demTin() {
    if (daDoc() === null) ghi('ctn_da_doc', tinRieng.map(t => 't' + t.id).join('|')); // lần đầu dùng app: tin cũ coi như đã đọc
    const d = daDoc() || [], n = $('#bangTin').hidden ? idTin().filter(i => !d.includes(i)).length : 0;
    $('#soTin').hidden = !n; $('#soTin').textContent = n > 9 ? '9+' : n; $('#btnTin').setAttribute('aria-label', n ? 'Thông báo, ' + n + ' tin chưa đọc' : 'Thông báo');
  }
  const dsNote = (a, n) => { const li = x => '<li>' + esc(x) + '</li>'; a = a || []; return a.length ? '<ul>' + a.slice(0, n).map(li).join('') + '</ul>' + (a.length > n ? `<details><summary>Xem thêm ${a.length - n} điểm mới</summary><ul>${a.slice(n).map(li).join('')}</ul></details>` : '') : ''; };
  const NUT_CN = t => `<button id="updGo">⟳ ${t}</button><button id="updLater">Để sau</button>`;
  function veTin() {
    if (dangTai) return; // đang chạy %: không vẽ lại
    $('#dsTin').innerHTML = (banMoi ? `<article class="moi" id="upd" data-v="${esc(banMoi.version)}"><b id="updTitle">Có bản mới v${esc(banMoi.version)}</b><small>${esc(banMoi.date || '')}</small><div id="updNotes">${dsNote(banMoi.notes, 3)}</div><div class="row">${NUT_CN('Cập nhật ngay')}</div></article>` : '') +
      tinRieng.slice().reverse().map(t => `<article><b>${esc(t.tieuDe || '')}</b><small>${esc(t.ngay || '')}</small><p>${esc(t.noiDung || '')}</p>${/^https:\/\//.test(t.link || '') ? `<p><a href="${esc(t.link)}" target="_blank" rel="noopener">Mở xem ›</a></p>` : ''}</article>`).join('') +
      `<article><b>Đang dùng v${esc(VER.version)}</b><small>${esc(VER.date || '')}</small>${dsNote(VER.notes, 2)}</article>`;
  }
  function moTin() { dongBang(); veTin(); moRong('#bangTin', true); $('#bangTin').scrollTop = 0; ghiDoc(); demTin(); }
  async function checkUpdate(manual) {
    if (location.protocol !== 'https:' && location.protocol !== 'http:') { if (manual) toast('Chỉ kiểm tra được khi mở app qua địa chỉ web', 1); return; }
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0;
      const v = await r.json();
      if (dangTai) return; coTrang = +v.size || 0;
      banMoi = newer(v.version, VER.version) ? v : null; if (Array.isArray(v.tin)) tinRieng = v.tin;
      if (!$('#bangTin').hidden) { veTin(); ghiDoc(); } demTin();
      if (manual) { if (banMoi) moTin(); else toast('Đang dùng bản mới nhất (' + VER.version + ')'); }
    } catch (e) { if (manual) toast('Không kiểm tra được – máy đang không có mạng?', 1); }
  }

  // ---- tải trang có % ----
  // Tải đủ trang về rồi mới mở lại: mất mạng giữa chừng thì app đang chạy vẫn nguyên.
  // % tính theo cỡ file chưa nén ("size" trong version.json, ghi lúc dựng); không có thì ước theo trang đang chạy.
  const loiTai = (ly, pc) => Object.assign(new Error(ly), { ly, pc });
  async function taiTrang(o, chu, ver) {
    o.innerHTML = '<div class="tienDo"><span></span><div class="thanh"><i></i></div></div>'; $('#vachTai').classList.add('show'); $('#btnTai').classList.add('quay');
    const t0 = Date.now(); let that = 0, hien = 0, xong = null;
    const ve = () => { const p = Math.floor(hien); o.querySelector('span').textContent = chu + ' ' + p + '%'; o.querySelector('i').style.width = $('#vachTai i').style.width = p + '%'; };
    ve();
    // số hiện ra đuổi theo số thật, ít nhất ~0,8 giây để thầy cô kịp thấy
    const nhip = setInterval(() => { hien = Math.min(that, hien + Math.max(2, (that - hien) / 6), (Date.now() - t0) / 8); ve(); if (that >= 100 && hien >= 100 && xong) xong(); }, 40);
    const ngat = new AbortController(); let dog; const canh = () => { clearTimeout(dog); dog = setTimeout(() => ngat.abort(), 20000); }; // 20 giây không thêm được byte nào thì coi như mất mạng
    try {
      canh(); const r = await fetch(location.pathname + '?tai=' + Date.now(), { cache: 'no-store', signal: ngat.signal });
      if (r.redirected || r.status === 401 || r.status === 403) throw loiTai('dang-nhap');
      if (!r.ok || !r.body) throw loiTai('mang');
      const co = coTrang || new Blob([document.documentElement.outerHTML]).size, rd = r.body.getReader(), gom = []; let n = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; canh(); gom.push(value); n += value.length; that = Math.min(99, n / co * 100); }
      const html = await new Blob(gom).text(), m = html.match(/window\.APP_VER = \{"version": ?"([^"]+)"/);
      const quaTrang = !m && /accounts\.google\.com/.test(html); if (quaTrang) throw loiTai('dang-nhap'); // hết phiên: máy chủ trả trang đăng nhập
      if (!m || !/<\/html>\s*$/.test(html)) throw loiTai('mang');
      // mất mạng hẳn thì sw.js trả về trang đã lưu: hỏi version.json để biết có mạng thật không
      if (!ver || newer(ver, m[1])) { const coMang = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(q => q.json()).then(() => true, () => false); if (!coMang) throw loiTai('mang'); if (ver) throw loiTai('chua-len'); }
      // bỏ vào bộ nhớ đệm: lỡ mất mạng đúng lúc mở lại thì vẫn mở được bản vừa tải
      if (window.caches && navigator.serviceWorker && navigator.serviceWorker.controller) try { await (await caches.open('cham-tn-v1')).put('index.html', new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })); } catch (e) { }
      that = 100; await new Promise(ok => xong = ok);
      return m[1];
    } catch (e) { throw e.ly ? Object.assign(e, { pc: Math.floor(hien) }) : loiTai('mang', Math.floor(hien)); }
    finally { clearTimeout(dog); clearInterval(nhip); $('#vachTai').classList.remove('show'); $('#btnTai').classList.remove('quay'); }
  }
  // việc đang dở mà tải lại thì mất
  function dangDo() {
    if ($('#upMsg .prog')) return 'App đang chấm ảnh. Tải lại thì các ảnh chưa chấm xong phải chọn lại, bài đã chấm vẫn còn.';
    if (cam.on || $('#rv').classList.contains('show')) return 'Đang chấm hoặc xem bài. Bài chưa bấm Lưu sẽ mất.';
    if (EDD) return 'Đợt đang tạo hoặc sửa chưa bấm Lưu đợt. Phần vừa nhập sẽ mất.';
    if (ED || $('#newCls').value.trim() || $('#newList').value.trim()) return 'Danh sách lớp đang nhập chưa bấm Lưu. Phần vừa nhập sẽ mất.';
    return '';
  }
  async function hoiDangDo() { const d = dangDo(); return !d || (await ask(`<h3>Tải lại app bây giờ?</h3><p class="help">${d}</p>`, ['Tải lại', 'Khoan, để tôi làm xong'])) === 0; }
  const moLai = (loi, ver) => { try { sessionStorage.setItem('ctn_vua_tai', loi); } catch (e) { } if (cam.on) cam.stop(); location.replace(location.pathname + '?v=' + encodeURIComponent(ver || Date.now())); };
  async function capNhat() {
    if (dangTai || !banMoi || !(await hoiDangDo())) return;
    const a = $('#upd'), o = a && a.querySelector('.row'); if (!o) return;
    a.style.height = a.getBoundingClientRect().height + 'px'; dangTai = true; // giữ nguyên cỡ bảng trong lúc chạy %
    try { const v = await taiTrang(o, 'Đang tải bản mới…', banMoi.version); moLai('v' + v, v); }
    catch (e) {
      if (e.ly === 'dang-nhap') return moLai('', banMoi.version);
      a.querySelector('#updTitle').textContent = e.ly === 'chua-len' ? 'Bản mới đang được đưa lên máy chủ' : `Mất mạng khi đang tải (${e.pc}%)`;
      a.querySelector('#updNotes').innerHTML = `<p>${e.ly === 'chua-len' ? 'Thầy cô thử lại sau ít phút. ' : ''}App vẫn dùng bản v${esc(VER.version)}, bài đã chấm còn nguyên.</p>`; o.innerHTML = NUT_CN('Thử lại');
    } finally { dangTai = false; }
  }
  async function taiLai() {
    if (dangTai || !(await hoiDangDo())) return;
    dongBang(); dangTai = true; const o = $('#bangTai'); o.classList.add('show');
    try { const v = await taiTrang(o, 'Đang tải lại app…'); moLai(v !== VER.version ? 'v' + v : 'lai', v !== VER.version ? v : ''); }
    catch (e) { if (e.ly === 'dang-nhap') return moLai(''); o.classList.remove('show'); toast('Không tải lại được vì mất mạng. App vẫn dùng tiếp bình thường.', 1); }
    finally { dangTai = false; }
  }
  try { const t = sessionStorage.getItem('ctn_vua_tai'); sessionStorage.removeItem('ctn_vua_tai'); if (t) setTimeout(() => toast(t === 'lai' ? '✓ Đã tải lại app' : '✓ Đã cập nhật lên ' + t), 500); } catch (e) { }

  // ---- bấm nút ----
  document.addEventListener('click', e => {
    const x = e.target.closest ? e.target : document.body, tren = s => x.closest(s), doi = id => { const b = $(id).hidden; dongBang(); return b; };
    if (tren('#updGo')) return capNhat();
    if (tren('#updLater')) { dongBang(); demTin(); return toast('Bấm chuông để xem lại bất cứ lúc nào'); }
    if (tren('#btnTai')) return taiLai();
    if (tren('#btnTin')) { if ($('#bangTin').hidden) moTin(); else { dongBang(); demTin(); } return; }
    if (tren('#btnMau')) return moRong('#bangMau', doi('#bangMau'));
    if (tren('#btnThem')) return moRong('#bangThem', doi('#bangThem'));
    if (tren('#menuMau')) { dongBang(); return moRong('#bangMau', true); }
    const m = tren('#bangMau [data-mau]'); if (m) { doiMau(m.dataset.mau, true); return dongBang(); }
    if (tren('[data-dong]') || x.isConnected && !tren('#bangMau, #bangTin, #bangThem, #goiCai')) { dongBang(); demTin(); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { dongBang(); demTin(); } });
  $$('nav button').forEach(b => b.addEventListener('click', () => setTimeout(goiYCai, 600)));
  $('#btnCheckUpd').onclick = () => checkUpdate(true);
  $('#verTag').textContent = 'v' + VER.version;
  $('#verInfo').textContent = 'Phiên bản đang dùng: ' + VER.version + (VER.date ? ' (' + VER.date + ')' : '');
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  demTin(); showInstBanner(); setTimeout(() => checkUpdate(), 1500); setTimeout(goiYCai, 4000);
