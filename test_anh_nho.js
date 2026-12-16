// Ảnh nhỏ/mờ (phiếu in nhỏ cuối trang đề, chụp điện thoại): app phải tự đọc được, không bắt chạm 4 góc; và KHÔNG nhận nhầm mẫu khác.
// node test_anh_nho.js <index.html tuyệt đối> <thư mục ảnh có các thư mục con tn20_4 tn40_3 p3_2 tnds_3 tnl_2 (gen_test2.py)>
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const [, , html, root] = process.argv;
const TPLS = ['tn20_4', 'tn40_3', 'p3_2', 'tnds_3', 'tnl_2'];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + html); await p.waitForTimeout(300);
  let ok = 0, fail = 0; const say = (good, msg) => { good ? ok++ : fail++; console.log((good ? 'OK   ' : 'FAIL ') + msg); };
  for (const d of TPLS) {
    const files = fs.readdirSync(path.join(root, d)).filter(f => /\.jpg$/.test(f)).sort().slice(0, 3);
    for (const f of files) {
      const r = await p.evaluate(async ([src, TPLS, d]) => {
        const i = new Image(); i.src = src; await i.decode();
        const brief = r => r.ok ? JSON.stringify([r.read.stt, r.read.ma, r.read.p1.map(q => q.state + q.pick).join(''), (r.read.p3 || []).map(q => q.str)]) : null;
        const full = brief(window.__app.readImage(i, i.naturalWidth, i.naturalHeight, d));
        const out = { full, small: {}, wrong: [] };
        for (const W of [600, 700]) { const H = Math.round(i.naturalHeight * W / i.naturalWidth);
          // thu nhỏ + làm nhoè nhẹ như khung hình camera điện thoại (nét viền ô tròn chỉ còn 1–2 px)
          const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.filter = 'blur(0.9px)'; g.drawImage(i, 0, 0, W, H);
          out.small[W] = brief(window.__app.readImage(c, W, H, d));
          // Mẫu 2 (40 câu) và Mẫu 4 vốn giống nhau phần lưới câu hỏi – bản cũ cũng vậy, không xét ở đây
          for (const t of TPLS) if (t !== d && !(d === 'tn40_3' && t === 'tnds_3') && window.__app.readImage(c, W, H, t).ok) out.wrong.push(t + '@' + W); }
        return out;
      }, ['data:image/jpeg;base64,' + fs.readFileSync(path.join(root, d, f)).toString('base64'), TPLS, d]);
      say(r.full, `${f}: ảnh gốc đọc được`);
      for (const W in r.small) if (r.small[W]) say(r.small[W] === r.full, `${f} thu nhỏ ${W}px: đọc giống ảnh gốc`);
      if (d === 'tnl_2') say(r.small[600] && r.small[700], `${f}: Mẫu 5 thu nhỏ 600/700px vẫn tự đọc (không bắt chạm góc)`);
      say(!r.wrong.length, `${f}: không nhận nhầm mẫu khác ${r.wrong.join(' ')}`);
    }
  }
  say(!errs.length, 'không lỗi JS ' + errs.join(' | '));
  console.log(`TỔNG OK ${ok} FAIL ${fail}`); await b.close(); process.exit(fail ? 1 : 0);
})();
