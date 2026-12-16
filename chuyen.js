  // ================= CHUYỂN NHÀ DỮ LIỆU (địa chỉ cũ → địa chỉ mới của Lớp Vui) =================
  // Trình duyệt giữ dữ liệu riêng cho từng địa chỉ, nên mở app ở địa chỉ mới sẽ thấy trống. Bản ở địa chỉ cũ hiện nút
  // "Chuyển dữ liệu sang địa chỉ mới": mở trang mới rồi gửi thẳng toàn bộ dữ liệu (đợt, lớp, điểm, ảnh) qua postMessage,
  // ngay trên máy, không qua máy chủ nào. Bản cũ giữ nguyên dữ liệu của mình.
  const NHA = Object.assign({ bat: false, cu: ['https://dulichphuquy.github.io'], moi: 'https://cham.lopvui.ap.vn/' }, window.NHA_TEST || {});
  const NHA_MOI = new URL(NHA.moi).origin, laNhaCu = NHA.cu.includes(location.origin), laNhaMoi = location.origin === NHA_MOI;
  const GOI = 25; // số ảnh mỗi gói

  async function goiDuLieu() { // đọc hết dữ liệu trên máy thành các gói gửi đi
    const goi = [{ t: 'ls', d: KHO.lsAll() }, { t: 'hist', d: await KHO.dump('hist') }];
    const img = await KHO.dump('img'); for (let i = 0; i < img.length; i += GOI) goi.push({ t: 'img', d: img.slice(i, i + GOI) });
    goi.push({ t: 'kv', d: await KHO.dump('kv') });
    return { goi, dem: { dot: goi[1].d.length + (KHO.get('omr_res') ? 1 : 0), anh: img.length } };
  }
  function nhaBanner() {
    const el = $('#nhaBanner'); if (!el) return;
    if (!NHA.bat || !laNhaCu) { el.style.display = 'none'; return; }
    const da = KHO.get('omr_da_chuyen');
    el.innerHTML = da
      ? `<b>✓ Đã chuyển dữ liệu sang địa chỉ mới</b> (${esc(new Date(+da).toLocaleString('vi-VN'))}). Từ nay thầy cô dùng app ở <a href="${esc(NHA.moi)}" target="_blank" rel="noopener">${esc(NHA.moi.replace(/^https:\/\/|\/$/g, ''))}</a>. Dữ liệu ở đây vẫn giữ nguyên.<div class="row"><button data-nha="mo">Mở địa chỉ mới</button><button class="sec" data-nha="go">Chuyển lại lần nữa</button></div>`
      : `<b>📦 App đã chuyển sang địa chỉ mới</b> <a href="${esc(NHA.moi)}" target="_blank" rel="noopener">${esc(NHA.moi.replace(/^https:\/\/|\/$/g, ''))}</a> (thuộc Lớp Vui). Bấm nút dưới để mang toàn bộ đợt chấm, lớp, điểm và ảnh bài sang. Dữ liệu chỉ chuyển trong máy này, không gửi lên mạng.<div class="row"><button data-nha="go">Chuyển dữ liệu sang địa chỉ mới</button></div>`;
    el.style.display = '';
  }
  // ---- bên địa chỉ cũ: gửi ----
  async function chuyenDi() {
    const w = window.open(NHA.moi + '#nhan-du-lieu', '_blank'); if (!w) return toast('Trình duyệt chặn mở cửa sổ mới – cho phép cửa sổ bật lên rồi bấm lại', 1);
    toast('Đang mở địa chỉ mới…');
    let goi = null, dem = null, sanSang = false, i = 0, boKv = false;
    const gui = () => { const g = goi[i]; if (g.t === 'kv' && boKv) { i++; return gui(); }
      try { w.postMessage({ lv: 'nha', t: 'goi', i, n: goi.length, g }, NHA_MOI); } catch (e) { if (g.t === 'kv') { boKv = true; i++; return gui(); } toast('Không gửi được dữ liệu: ' + e.message, 1); } };
    const nghe = e => {
      if (e.origin !== NHA_MOI || e.source !== w || !e.data || e.data.lv !== 'nha') return;
      const m = e.data;
      if (m.t === 'san-sang') { sanSang = true; i = 0; if (goi) gui(); }
      else if (m.t === 'nhan') { i = m.i + 1; if (i < goi.length) gui(); else w.postMessage({ lv: 'nha', t: 'het', dem }, NHA_MOI); }
      else if (m.t === 'xong') { window.removeEventListener('message', nghe); KHO.set('omr_da_chuyen', String(Date.now())); nhaBanner(); toast('Đã chuyển xong ' + m.dem.dot + ' đợt, ' + m.dem.anh + ' ảnh sang địa chỉ mới'); }
      else if (m.t === 'huy') { window.removeEventListener('message', nghe); toast('Đã huỷ chuyển dữ liệu', 1); }
      else if (m.t === 'loi') { window.removeEventListener('message', nghe); toast('Chuyển dữ liệu bị lỗi: ' + m.msg + '. Dữ liệu ở đây vẫn còn nguyên, thầy cô thử lại.', 1); }
    };
    window.addEventListener('message', nghe);
    ({ goi, dem } = await goiDuLieu()); if (sanSang) gui();
  }
  // ---- bên địa chỉ mới: nhận ----
  async function nhanVe() {
    const op = window.opener; if (!op) return;
    history.replaceState(null, '', location.pathname + location.search);
    const coSan = R.length || (await KHO.dump('hist')).length;
    if (coSan && (await ask('<h3>Nhận dữ liệu từ địa chỉ cũ?</h3><p class="help bad">App ở địa chỉ mới trên máy này <b>đã có dữ liệu</b>. Nhận dữ liệu từ địa chỉ cũ sẽ <b>thay toàn bộ</b> dữ liệu đang có ở đây.</p>', ['Thay bằng dữ liệu từ địa chỉ cũ', 'Huỷ'])) !== 0) {
      NHA.cu.forEach(o => { try { op.postMessage({ lv: 'nha', t: 'huy' }, o); } catch (e) { } }); return;
    }
    let tu = null, xoa = false; const m0 = $('#nhaMsg');
    KHO.khoa(true); // từ đây app đang mở không ghi đè lên dữ liệu đang nhận
    if (m0) { m0.textContent = 'Đang nhận dữ liệu từ địa chỉ cũ… Đừng đóng trang.'; m0.style.display = ''; }
    const tra = (o, x) => { try { op.postMessage(Object.assign({ lv: 'nha' }, x), o); } catch (e) { } };
    window.addEventListener('message', async e => {
      if (!NHA.cu.includes(e.origin) || e.source !== op || !e.data || e.data.lv !== 'nha') return;
      tu = e.origin; const m = e.data;
      try {
        if (m.t === 'goi') {
          if (!xoa) { for (const s of KHO.STORES) await KHO.clearStore(s); xoa = true; }
          const g = m.g;
          if (g.t === 'ls') KHO.lsNhap(g.d); else await KHO.putAll(g.t, g.d);
          if (m0) m0.textContent = `Đang nhận dữ liệu… ${m.i + 1}/${m.n}`;
          tra(tu, { t: 'nhan', i: m.i });
        } else if (m.t === 'het') {
          tra(tu, { t: 'xong', dem: m.dem });
          if (m0) m0.textContent = 'Đã nhận xong, đang mở lại app…';
          setTimeout(() => location.reload(), 300);
        }
      } catch (er) { KHO.khoa(false); tra(tu, { t: 'loi', msg: er.message || String(er) }); if (m0) m0.textContent = 'Nhận dữ liệu bị lỗi, thầy cô bấm chuyển lại ở địa chỉ cũ.'; }
    });
    NHA.cu.forEach(o => tra(o, { t: 'san-sang' }));
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-nha]'); if (!b) return; if (b.dataset.nha === 'go') chuyenDi(); else window.open(NHA.moi, '_blank'); });
  nhaBanner();
  if (laNhaMoi && location.hash === '#nhan-du-lieu') nhanVe();
